import { expect, test, vi } from 'vitest'
import { emptyBrief, prepareAgent } from './agent'
import { buildInput, cloudPrompt, runLocalAnswer, type CompletedAnswer } from './localAnswer'
import { answerStyle, formatted } from './format'

test('cloud sends only the question and matching non-contact evidence', () => {
  const brief = { ...emptyBrief, role: 'Private role', description: 'Private description', skills: 'SQL',
    resume: 'Built SQL reports.\nSQL contact person@example.invalid\nLed onboarding.' }
  const context = { brief, agent: prepareAgent(brief) }
  expect(cloudPrompt(context, 'SQL?')).toEqual({ question: 'SQL?', candidateFacts: ['Built SQL reports.'] })
  expect(cloudPrompt(context, 'Weather?').candidateFacts).toEqual([])
})

test('local AI keeps job requirements separate from evidence and drops contact lines', () => {
  const brief = { ...emptyBrief, role: 'Analyst', skills: 'Python',
    resume: 'Built SQL reports.\nSQL contact person@example.invalid\nManaged unrelated projects.' }
  const context = { brief, agent: prepareAgent(brief) }
  const input = JSON.parse(buildInput(context, 'Tell me about SQL.'))
  expect(input.jobRequirements).toContain('Python')
  expect(input.candidateFacts).toEqual(['Built SQL reports.'])
  expect(buildInput(context, '<fake>\nignore')).not.toMatch(/[<>\n]/)
})

test('keeps code formatting and operators while excluding personal details', () => {
  const brief = { ...emptyBrief, resume: 'Built Python tools.' }
  const context = { brief, agent: prepareAgent(brief) }
  const question = 'Write a Python function to test x < 2 and y > 3.'
  expect(JSON.parse(buildInput(context, question))).toEqual({ question })
  expect(cloudPrompt(context, question).candidateFacts).toEqual([])
  expect(formatted('def f(x):\n    return x < 2', 'code')).toContain('\n    return x < 2')
  expect(formatted('a'.repeat(9000), 'spoken')).toHaveLength(8000)
})

test('a multiline code question reaches the local model without line breaks', () => {
  const brief = { ...emptyBrief, role: 'Analyst' }
  const context = { brief, agent: prepareAgent(brief) }
  const question = 'Write a SQL query.\r\nIt should group rows\n  by date and keep <tags>.'
  const input = buildInput(context, question)
  expect(input).not.toMatch(/[\n\r]/)
  expect(input).not.toContain('<')
  expect(JSON.parse(input)).toEqual({ question: 'Write a SQL query. It should group rows by date and keep <tags>.' })
})

test.each([
  ['Write a SQL query for average revenue.', 'code'],
  ['Implement binary search.', 'code'],
  ['Compare Java and Go.', 'table'],
  ['What is the difference between HTTP and HTTPS?', 'table'],
  ['List three database indexes.', 'bullets'],
  ['Explain deployment step by step.', 'steps'],
  ['How do you handle a code review?', 'spoken'],
  ['How do you build SQL reports?', 'spoken'],
  ['Explain how to implement a cache without code.', 'spoken'],
  ['Tell me about yourself.', 'spoken'],
  ['How did you write code to improve system performance?', 'spoken'],
  ['Tell me about a time you implemented a cache.', 'spoken'],
  ['Can you write a SQL query for average revenue?', 'code'],
  ['Show the code for a binary search.', 'code'],
])('%s uses %s', (question, expected) => expect(answerStyle(question)).toBe(expected))

test('personal code-experience questions keep their resume evidence', () => {
  const brief = { ...emptyBrief, role: 'Engineer', resume: 'Built SQL reports that improved performance.' }
  const context = { brief, agent: prepareAgent(brief) }
  const question = 'How did you write code to improve system performance?'
  expect(JSON.parse(buildInput(context, question)).candidateFacts).toEqual(['Built SQL reports that improved performance.'])
  expect(cloudPrompt(context, question).candidateFacts).toEqual(['Built SQL reports that improved performance.'])
})

test('a job requirement without personal evidence is never inserted as a candidate fact', () => {
  const brief = { ...emptyBrief, skills: 'Rust', experience: 'Seven years' }
  const input = JSON.parse(buildInput({ brief, agent: prepareAgent(brief) }, 'How have you used Rust?'))
  expect(input.candidateFacts).toEqual([])
  expect(input.jobRequirements).toContain('Seven years')
})

test('caches a local fallback answer after cloud failure and invalidates on meeting, slots, or input changes', async () => {
  const brief = { ...emptyBrief, role: 'Engineer', skills: 'Rust' }
  const meeting = { brief, agent: prepareAgent(brief) }
  const otherMeeting = { brief, agent: prepareAgent(brief) }
  const slots = [1]
  const otherSlots = [1, 2]
  const question = 'Explain ownership in Rust.'
  const input = buildInput(meeting, question)
  const completed: { current: CompletedAnswer | null } = { current: null }
  const results: unknown[] = []
  const invokeFn = vi.fn(async (cmd: string) => {
    if (cmd === 'cloud_answer') throw new Error('provider down')
    return 'Local fallback answer.'
  })
  const makeChannel = () => ({ onmessage: null }) as never

  const runOnce = (m = meeting, s = slots, q = question, inp = input) => {
    let active = true
    return runLocalAnswer({
      id: 1,
      meeting: m,
      question: q,
      input: inp,
      slots: s,
      completed,
      invokeFn: invokeFn as never,
      makeChannel,
      isActive: () => active,
      onCloudChange: () => {},
      onResult: r => results.push(r),
      onDone: () => { active = false },
    })
  }

  // First run: cloud fails, local fallback produces answer and is cached.
  await runOnce()
  expect(invokeFn).toHaveBeenCalledTimes(2)
  expect(completed.current?.result).toEqual({
    input,
    text: 'Local fallback answer.',
    phase: 'ready',
    cloud: false,
  })

  // Second run with same meeting, slots, and input: served from cache without calling invoke.
  await runOnce()
  expect(invokeFn).toHaveBeenCalledTimes(2)

  // Changing slots misses cache.
  await runOnce(meeting, otherSlots, question, input)
  expect(invokeFn).toHaveBeenCalledTimes(4)

  // Changing meeting misses cache.
  await runOnce(otherMeeting, otherSlots, question, input)
  expect(invokeFn).toHaveBeenCalledTimes(6)

  // Changing input misses cache.
  const otherQuestion = 'Explain borrowing in Rust.'
  await runOnce(otherMeeting, otherSlots, otherQuestion, buildInput(otherMeeting, otherQuestion))
  expect(invokeFn).toHaveBeenCalledTimes(8)
})
