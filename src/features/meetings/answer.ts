import type { Meeting } from './meetings'
import { answerStyle } from './format'

// The offline answer only quotes personal statements or turns resume
// action sentences into first person. Job requirements are not personal facts.
const action = /^(built|replaced|led|created|designed|developed|implemented|managed|maintained|improved|launched|worked|delivered|automated|reduced|increased|optimized|collaborated|supported|deployed|migrated|wrote|tested|owned|shipped|integrated|scaled|mentored|resolved|tuned|analyzed|trained|contributed|coordinated|refactored|engineered|established|architected|introduced|oversaw|streamlined|partnered|used)\s/i
const heading = /^(skills|technologies|tools|languages|frameworks|education|certifications|summary|contact|experience)\s*:/i
const contact = /@|https?:|www\.|(?:\d[ ().+-]*){9}/i

export function personalSentence(line: string) {
  let text = line.replace(/^\s*(?:\d+[.)]|[-*●▪])\s*/, '').replace(/\s+/g, ' ').trim()
  if (text.length > 220 || contact.test(text) || heading.test(text) || /[•|▪]/.test(text)) return ''
  if (/^responsible for\s+/i.test(text)) {
    text = 'I was ' + text[0].toLowerCase() + text.slice(1)
  } else if (/^experienced (?:in|with)\s+/i.test(text)) {
    text = 'I am ' + text[0].toLowerCase() + text.slice(1)
  } else if (action.test(text)) {
    text = 'I ' + text[0].toLowerCase() + text.slice(1)
  }
  if (!/^I(?:\s|['’](?:m|ve|d|ll)\s)/i.test(text)) return ''
  return text.replace(/[.,;:]+$/, '').replace(/([^!?])$/, '$1.')
}

function formatFromLines(lines: string[], { brief, agent }: Pick<Meeting, 'brief' | 'agent'>, maxCombined = 265) {
  const sentences = [...new Set(lines.map(personalSentence).filter(Boolean))]
  const first = sentences[0]
  if (first) {
    const second = sentences[1]
    return second && first.length + second.length <= maxCombined ? first + ' ' + second : first
  }

  const role = brief.role.trim().replace(/[.?!]+$/, '')
  const focus = agent.skills.find(skill => skill.mentioned && skill.name.length <= 45 && !contact.test(skill.name))
  return focus
    ? 'I’m interested in the ' + role + ' role because it would let me work with ' + focus.name + '.'
    : 'I’m interested in the ' + role + ' role and would like to understand the team’s priorities for the first few months.'
}

export function openingQuestion({ brief }: Pick<Meeting, 'brief'>) {
  const role = brief.role.trim().replace(/[.?!]+$/, '')
  const company = brief.company.trim().replace(/[.?!]+$/, '')
  return company
    ? `Tell me about your background and how it fits the ${role} role at ${company}.`
    : `Tell me about your background and how it fits the ${role} role.`
}

export function openingAnswer({ brief, agent }: Pick<Meeting, 'brief' | 'agent'>) {
  return formatFromLines(agent.highlights, { brief, agent }, 265)
}

export function resumeEvidence(context: Pick<Meeting, 'brief' | 'agent'>, question: string) {
  const query = question.trim()
  if (!query || query === openingQuestion(context) ||
    /^(?:(?:can|could|would) you )?(?:please )?(?:tell (?:me|us) (?:a (?:little|bit) )?about yourself|introduce yourself|(?:tell me about|walk me through|describe) your (?:background|experience|resume))[.?!]*$/i.test(query)) {
    const summary = context.brief.resume.split(/\r?\n|\u2022/).map(line => line.trim())
      .filter(line => !contact.test(line) && (action.test(line) || /\b(?:summary|profile|engineer|developer|analyst|designer|graduate|skills|student|specialist)\b/i.test(line)))
    return [...new Set([...context.agent.highlights, ...summary])].slice(0, 6)
  }
  return context.agent.retrieve(query)
}

export function answerForQuestion({ brief, agent }: Pick<Meeting, 'brief' | 'agent'>, question: string) {
  const query = question.trim()
  if (answerStyle(query) !== 'spoken') {
    return 'A generated answer is unavailable. Check your AI setup or edit the answer manually.'
  }
  const lines = resumeEvidence({ brief, agent }, query)
  if (!lines.length && query && query !== openingQuestion({ brief })) {
    return 'No matching example in your resume. Add a relevant example or try again with AI.'
  }
  return formatFromLines(lines, { brief, agent }, 340)
}
