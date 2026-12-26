import type { AnswerStyle } from './format'

const capacity = 32
const lifetime = 5 * 60_000

// A small English intent grammar keeps lookup local and predictable. Match the
// entire request and preserve the subject, including order, numbers and signs.
const spokenFrames: [string, RegExp][] = [
  ['purpose', /^(?:what is the purpose of|what['’]s the purpose of|what is the goal of) (.+)$/i],
  ['mechanism', /^(?:explain how|describe how|walk me through how) (.+) works?$/i],
  ['mechanism', /^how (?:does|do) (.+) work$/i],
  ['experience', /^(?:how have you used|describe how you have used|tell me how you have used|how have you worked with) (.+)$/i],
  ['background', /^(?:describe your experience (?:with|using)|tell me about your experience (?:with|using)|what is your experience with) (.+)$/i],
  ['approach', /^(?:how would you|explain how you would|walk me through how you would|describe how you would) (.+)$/i],
  ['behavior', /^(?:tell me about a time (?:when )?you|describe a time (?:when )?you|give me an example of when you) (.+)$/i],
  ['definition', /^(?:what is|what['’]s|define|give me a definition of|what do you mean by) (.+)$/i],
]

// Expand only whole, known concepts. General stemming would merge identifiers
// or drop meaningful modifiers such as "non-blocking" and "without indexes".
const concepts = new Map([
  ['oop', 'object oriented programming'], ['object-oriented programming', 'object oriented programming'],
  ['bfs', 'breadth first search'], ['breadth-first search', 'breadth first search'],
  ['dfs', 'depth first search'], ['depth-first search', 'depth first search'],
  ['fifo', 'first in first out'], ['lifo', 'last in first out'],
  ['tcp', 'transmission control protocol'], ['udp', 'user datagram protocol'],
  ['http', 'hypertext transfer protocol'], ['dns', 'domain name system'],
  ['garbage collection', 'garbage collection'], ['load balancing', 'load balancing'],
  ['binary search', 'binary search'], ['dependency injection', 'dependency injection'],
])

function subject(text: string) {
  const normalized = text.toLowerCase()
  return concepts.get(normalized) ?? (knownNames.has(normalized) ? normalized : text)
}

const knownNames = new Set(concepts.values())

function intent(question: string, style: AnswerStyle) {
  const exact = ['exact', question]
  if (style !== 'spoken' && style !== 'code' && style !== 'table') return exact
  // Never normalize literals, code snippets or multi-part instructions.
  if (/[`"“”{}()[\]<>;:=]|[?!]\s|\.\s/.test(question)) return exact
  const q = question.replace(/[?.]$/, '').replace(/^(?:so|well|okay),? /i, '')
    .replace(/^(?:(?:can|could|would) you )?(?:please )?(?=(?:explain|define|describe|tell|walk|give|write|implement|compare) )/i, '')
  if (style === 'spoken') {
    if (/^(?:introduce yourself|tell me about yourself|give me a brief introduction to yourself)$/i.test(q)) return ['intro']
    const explanation = /^(?:explain|describe|tell me about) (.+)$/i.exec(q)
    if (explanation) {
      const topic = subject(explanation[1])
      if (knownNames.has(topic)) return ['definition', topic]
    }
    for (const [name, frame] of spokenFrames) {
      const match = frame.exec(q)
      if (match) return [name, subject(match[1])]
    }
  }
  if (style === 'table') {
    const pair = /^(?:compare|what is the difference between|what are the differences between) (.+) and (.+)$/i.exec(q)
    if (pair) return ['compare', subject(pair[1]), subject(pair[2])]
  }
  if (style === 'code') {
    const fn = /^write a (python|java|javascript|typescript|rust|go) function (?:to|that will) (.+)$/i.exec(q)
    if (fn) return ['function', fn[1].toLowerCase(), fn[2]]
    const algorithm = /^implement (binary search|merge sort|quicksort|quick sort|breadth first search|depth first search) in (python|java|javascript|typescript|rust|go)$/i.exec(q)
    if (algorithm) return ['algorithm', algorithm[1].toLowerCase().replace('quick sort', 'quicksort'), algorithm[2].toLowerCase()]
  }
  return exact
}

// Use the effective prompt, including ordered evidence. Never match on the
// question alone. Long inputs may have been truncated by the prompt builder.
export function answerKey(input: string, style: AnswerStyle): string | undefined {
  const { question, ...evidence } = JSON.parse(input) as { question: string }
  if (!question || question.length >= 800 || question.split(' ').length < 2 ||
      /\b(?:today|current|currently|latest|now|again|previous|earlier|instead|another|different|that answer|last question|follow[- ]?up|you said|try again|rephrase|correct yourself)\b/i.test(question) ||
      /\b(?:it|this|that(?! will )|these|those|them|above|below)\b/i.test(question)) return
  const meaning = intent(question, style)
  if (meaning[0] === 'exact' && question.split(' ').length < 3) return
  return JSON.stringify([style, meaning, evidence])
}

type Entry = { text: string; expires: number }

// Owned by one overlay. Entries expire from creation even on frequent hits.
export class AnswerCache {
  private readonly entries = new Map<string, Entry>()

  constructor(private readonly clock = () => performance.now()) {}

  get(key: string | undefined) {
    if (!key) return
    const entry = this.entries.get(key)
    if (!entry) return
    this.entries.delete(key)
    if (entry.expires <= this.clock()) return
    this.entries.set(key, entry)
    return entry.text
  }

  store(key: string | undefined, text: string, style: AnswerStyle) {
    if (!key || !text.trim() || text.length >= 8000 || text.includes('\0') || /^(?:answer_unavailable|error:)/i.test(text)) return
    const fences = text.match(/```/g)?.length ?? 0
    if (fences % 2 || (style === 'code' && !fences)) return
    this.entries.delete(key)
    if (this.entries.size >= capacity) {
      const oldest = this.entries.keys().next().value
      if (oldest !== undefined) this.entries.delete(oldest)
    }
    this.entries.set(key, { text, expires: this.clock() + lifetime })
  }

  clear() {
    this.entries.clear()
  }
}
