import { expect, test } from 'vitest'
import { prepareAgent, emptyBrief } from './agent'
import { buildInput } from './localAnswer'
import { directAnswer } from './directAnswer'
import { answerStyle } from './format'

const brief = { ...emptyBrief, role: 'Data engineer', skills: 'SQL, Java', resume: 'Built SQL pipelines for billing reports. Used JavaScript for charts.' }
const context = { brief, agent: prepareAgent(brief) }
function draft(question: string) {
  return directAnswer(buildInput(context, question), answerStyle(question))
}

test('uses only matching first-person evidence', () => {
  const example = { ...brief, resume: 'Replaced manual billing reports with automated SQL pipelines.' }
  expect(directAnswer(buildInput({ brief: example, agent: prepareAgent(example) }, 'How have you used SQL?'), 'spoken'))
    .toBe('I replaced manual billing reports with automated SQL pipelines.')
  expect(draft('So, how have you used SQL?')).toBe('I built SQL pipelines for billing reports.')
  expect(draft('Have you used Java?')).toBeUndefined()
  expect(draft('How did you use SQL to reduce costs?')).toBeUndefined()
  for (const fact of ['Used SQL without permission.', 'Used SQL at example@example.invalid.', 'Used no SQL.']) {
    expect(directAnswer(JSON.stringify({ question: 'Have you used SQL?', candidateFacts: [fact] }), 'spoken')).toBeUndefined()
  }
})

test('answers narrow prompts and defers constraints and alternate formats', () => {
  expect(draft('Could you explain caching?')).toContain('invalidation')
  expect(draft('Explain caching in Redis.')).toBeUndefined()
  expect(draft('Write a Python function to reverse a string.')).toContain('s[::-1]')
  expect(draft('Implement binary search in Python.')).toContain('lo < hi')
  expect(draft('Write a Python function to reverse a string without slicing.')).toBeUndefined()
  expect(directAnswer('{"question":"Explain caching"}', 'table')).toBeUndefined()
})

test('measures local draft preparation including retrieval', () => {
  const timings: number[] = []
  for (let i = 0; i < 500; i++) {
    const start = performance.now()
    const result = draft('How have you used SQL?')
    timings.push(performance.now() - start)
    expect(result).toBe('I built SQL pipelines for billing reports.')
  }
  timings.sort((a, b) => a - b)
  console.info('Synthetic draft preparation ms p50/p95', timings[249], timings[474])
})
