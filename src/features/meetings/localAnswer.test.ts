import { expect, test } from 'vitest'
import { emptyBrief, prepareAgent } from './agent'
import { buildInput, cloudPrompt } from './localAnswer'
import { answerStyle, formatted } from './format'

test('cloud separates job context from matching non-contact evidence', () => {
  const brief = { ...emptyBrief, role: 'Private role', description: 'Private description', skills: 'SQL',
    resume: 'Built SQL reports.\nSQL contact person@example.invalid\nLed onboarding.' }
  const context = { brief, agent: prepareAgent(brief) }
  expect(cloudPrompt(context, 'SQL?')).toEqual({ question: 'SQL?', role: 'Private role', jobRequirements: 'SQL / Private description', candidateFacts: ['Built SQL reports.'] })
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

test('introductions use resume highlights even with an unrelated job description', () => {
  const brief = { ...emptyBrief, role: 'Writer', resume: 'Developed a map viewer.\nProfile: contact@example.invalid' }
  const context = { brief, agent: prepareAgent(brief) }
  expect(cloudPrompt(context, 'Please introduce yourself.').candidateFacts).toEqual(['Developed a map viewer.'])
})

test('an unrelated question still gets a prompt and never picks up contact details', () => {
  const brief = { ...emptyBrief, role: 'Analyst', description: 'Contact example@example.invalid\nMaintain reports.',
    resume: 'Managed onboarding.', skills: 'Reporting' }
  const context = { brief, agent: prepareAgent(brief) }
  const question = 'How do compilers work?'
  const payload = cloudPrompt(context, question)
  expect(payload).toMatchObject({ question, candidateFacts: [], jobRequirements: 'Reporting / Maintain reports.' })
  expect(JSON.parse(buildInput(context, question))).toEqual(payload)
})
