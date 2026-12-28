import type { AnswerStyle } from './format'

type Turn = { topic: string; question: string; draft: string; facts: string[]; time: number }
const repeat = /^(?:(?:can|could|would) you )?(?:please )?(?:repeat (?:that|it|your (?:last )?answer)|say that again)[.?!]*$/i
const followUp = /^(?:why|why not|how|how so|what else|what happened next|what was the (?:outcome|result|impact)|can you elaborate|tell me more|give me an example|what about (?:performance|latency|complexity|memory|security|edge cases|scalability)|what (?:is|was|are|were) the (?:time |space )?(?:complexity|tradeoffs|alternatives|drawbacks))[.?!]*$/i

function dependent(q: string) {
  return followUp.test(q) || /\b(?:it|its|this|those|them|your previous answer|your last answer|the same (?:code|example|approach))\b/i.test(q)
    || /\bthat(?:[.?!]*$| (?:approach|solution|project|code|example|decision|work|help|scale)\b)/i.test(q)
}

export function encodePrompt(data: object) {
  return JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('>', '\\u003e')
}

// Only a finished local answer can anchor a follow-up. No persistence, logging
// or cloud serialization. The original topic survives chains of short questions.
export class ConversationMemory {
  private turns: Turn[] = []

  constructor(private readonly clock = () => performance.now()) {}

  clear() {
    this.turns = []
  }

  prepare(input: string, style: AnswerStyle) {
    const data = JSON.parse(input) as { question: string; candidateFacts?: string[] }
    const question = data.question
    const q = question.replace(/^(?:(?:and|so|well|okay)[, ]+)+/i, '')
    this.turns = this.turns.filter(turn => this.clock() - turn.time < 180_000)
    const last = this.turns.at(-1)
    const replay = repeat.test(q) ? last?.draft : undefined
    const earlier = /^(?:going back to|back to|returning to) ([^,?.]+)/i.exec(q)
    const reference = earlier?.[1].toLowerCase().trim()
    const previous = reference
      ? [...this.turns].reverse().find(turn => (' ' + turn.topic.toLowerCase().replace(/[,?!]|\.$/g, '') + ' ').includes(' ' + reference + ' '))
      : dependent(q) ? last : undefined
    const topic = previous?.topic ?? question.slice(0, 200)
    const facts = [...new Set([...(data.candidateFacts ?? []), ...(previous?.facts ?? [])])].slice(0, 3)
    let prompt = input
    if (previous) {
      if (style === 'spoken' || style === 'steps' || style === 'bullets') data.candidateFacts = facts
      const recent = {
        topic, question: previous.question === topic ? undefined : previous.question,
        draft: previous.draft.slice(0, 420),
      }
      const enriched = encodePrompt({ ...data, recent })
      if (new TextEncoder().encode(enriched).length <= 9000) prompt = enriched
    }
    return {
      prompt, replay, contextual: !!previous || repeat.test(q) || dependent(q) || !!earlier,
      remember: (draft: string) => {
        if (!draft.trim() || replay || draft.length >= 8000) return
        this.turns.push({ topic, question: question.slice(0, 200), draft, facts, time: this.clock() })
        if (this.turns.length > 4) this.turns.shift()
      },
    }
  }
}
