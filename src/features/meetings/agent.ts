export const emptyBrief = {
  role: '',
  company: '',
  description: '',
  skills: '',
  experience: '',
  resume: '',
  memory: '',
}

export type Brief = typeof emptyBrief

const stopWords = new Set(
  'i we our you your the a an to for from in it at and but of or as is on be with that have has will are work working job team experience required years skills about tell me how what did do'.split(' '),
)

// Preserve punctuation in skill names such as C++, C# and .NET.
function words(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .match(/\.?[\p{L}\p{N}]+(?:\.[\p{L}\p{N}]+)*(?:\+\+|#)?/gu) ?? []
}

function sentences(text: string) {
  return [...new Set(text.split(/[\n•]+|(?<=[.!?])\s+/u)
    .map(line => line.replace(/^\s*[-*]\s+/, '').trim())
    .filter(Boolean))]
}

export function parseSkills(text: string) {
  const unique = new Map<string, string>()
  for (const item of text.split(/[,;\n]/)) {
    const key = words(item).join(' ')
    if (key && !unique.has(key)) unique.set(key, item.trim())
  }
  return [...unique.values()]
}

function index(source: string) {
  const entries = sentences(source).map(text => {
    const tokens = words(text)
    return { text, terms: new Set(tokens), phrase: ' ' + tokens.join(' ') + ' ' }
  })
  const frequency = new Map<string, number>()
  for (const entry of entries) {
    for (const term of entry.terms) frequency.set(term, (frequency.get(term) ?? 0) + 1)
  }

  function rank(query: string, priorities = new Set<string>()) {
    const terms = new Set(words(query))
    return entries.map(entry => {
      let score = 0
      for (const term of entry.terms) {
        if (terms.has(term) && !stopWords.has(term)) {
          const weight = priorities.has(term) ? 2 : 1
          score += weight * (1 + Math.log((1 + entries.length) / (1 + frequency.get(term)!)))
        }
      }
      return { text: entry.text, score: score / (1 + entry.terms.size / 60) }
    }).filter(row => row.score > 0).sort((a, b) => b.score - a.score)
      .slice(0, 3).map(row => row.text)
  }

  return { entries, rank }
}

export function prepareAgent(brief: Brief) {
  const { entries, rank } = index(brief.resume)
  // Keep opt-in facts out of the resume index, highlights and cloud prompts.
  const notes = index(brief.memory ?? '')
  const skills = parseSkills(brief.skills).map(name => {
    const phrase = ' ' + words(name).join(' ') + ' '
    return { name, mentioned: entries.some(entry => entry.phrase.includes(phrase)) }
  })
  const priorities = new Set(words([brief.role, brief.skills].join(' ')))
  const highlights = rank([brief.role, brief.skills, brief.experience, brief.description].join(' '), priorities)
  function recall(query: string) {
    const subject = query.replace(/\b(?:used|use|using|built|build|worked|working|tell|me|yourself|describe|give|example|would|could|please|can|when|why|where|time|approach)\b/gi, ' ')
    return notes.rank(subject)
  }
  return { skills, highlights, retrieve: (query: string) => rank(query), recall }
}

export type Agent = ReturnType<typeof prepareAgent>
