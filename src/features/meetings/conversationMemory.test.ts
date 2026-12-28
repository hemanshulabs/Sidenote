import { expect, test } from 'vitest'
import { emptyBrief, prepareAgent } from './agent'
import { ConversationMemory } from './conversationMemory'
import { buildInput, cloudPrompt } from './localAnswer'
import { directAnswer } from './directAnswer'

const brief = { ...emptyBrief, role: 'Developer', resume: 'Built SQL reports.', memory: 'Used Redis for checkout caching.\nUsed Python to prepare reports.' }
const context = { brief, agent: prepareAgent(brief) }
const input = (q: string) => buildInput(context, q)

test('saved candidate facts are local-only, relevant and available to direct answers', () => {
  const q = 'How have you used Redis?'
  expect(JSON.parse(input(q)).candidateFacts).toEqual(['Used Redis for checkout caching.'])
  expect(directAnswer(input(q), 'spoken')).toBe('I used Redis for checkout caching.')
  expect(JSON.stringify(cloudPrompt(context, q))).not.toContain('checkout')
  expect(context.agent.retrieve('Redis')).toEqual([])
  expect(JSON.parse(input('Have you used Rust?')).candidateFacts).toEqual([])
  expect(input('What is Redis?')).not.toContain('checkout')
  expect(input('Can you write a Python function to access Redis?')).not.toContain('checkout')
  const changed = { ...brief, memory: '' }
  expect(buildInput({ brief: changed, agent: prepareAgent(changed) }, q)).not.toContain('checkout')
})

test('follow-ups use bounded prior drafts as context only and keep the original topic', () => {
  const memory = new ConversationMemory()
  const first = memory.prepare(input('How have you used Redis?'), 'spoken')
  first.remember('Synthetic unsupported claim <tag>\n' + 'x'.repeat(900))
  const next = memory.prepare(input('Why?'), 'spoken')
  const data = JSON.parse(next.prompt)
  expect(next.contextual).toBe(true)
  expect(data.recent.draft.length).toBe(420)
  expect(data.candidateFacts).toEqual(['Used Redis for checkout caching.'])
  expect(next.prompt).not.toMatch(/[<>\n]/)
  next.remember('Synthetic explanation.')
  const follow = memory.prepare(input('How so?'), 'spoken')
  expect(JSON.parse(follow.prompt).recent).toEqual({
    topic: 'How have you used Redis?', question: 'Why?', draft: 'Synthetic explanation.',
  })
  expect(memory.prepare(input('Explain HTTP.'), 'spoken').prompt).toEqual(input('Explain HTTP.'))
  expect(memory.prepare(input('Can you repeat that?'), 'spoken').replay).toBe('Synthetic explanation.')
  memory.clear()
  expect(memory.prepare(input('Why?'), 'spoken').prompt).toBe(input('Why?'))
})

test('retains only four completed turns, supports topic return and expires after three minutes', () => {
  let now = 0
  const memory = new ConversationMemory(() => now)
  for (const subject of ['JavaScript', 'Java', 'SQL', 'Python', 'Rust']) {
    memory.prepare(input('Explain ' + subject + '.'), 'spoken').remember('Synthetic ' + subject)
  }
  const earlier = (topic: string) => JSON.parse(memory.prepare(input('Back to ' + topic + ', why?'), 'spoken').prompt).recent
  expect(earlier('JavaScript')).toBeUndefined()
  expect(earlier('Java').draft).toBe('Synthetic Java')
  memory.prepare(input('Explain something else.'), 'spoken').remember('')
  expect(memory.prepare(input('Say that again.'), 'spoken').replay).toBe('Synthetic Rust')
  now = 180000
  expect(memory.prepare(input('Say that again.'), 'spoken').replay).toBeUndefined()
  expect(earlier('Java')).toBeUndefined()
})
