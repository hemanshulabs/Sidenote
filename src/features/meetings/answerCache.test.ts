import { expect, test } from 'vitest'
import { AnswerCache, answerKey } from './answerCache'
import { emptyBrief, prepareAgent } from './agent'
import { answerStyle } from './format'
import { buildInput } from './localAnswer'

const brief = { ...emptyBrief, role: 'Engineer', resume: 'Built SQL reports.' }
const context = { brief, agent: prepareAgent(brief) }

function key(question: string) {
  return answerKey(buildInput(context, question), answerStyle(question))
}

test.each([
  ['What is OOP?', 'Could you define object-oriented programming?'],
  ['Explain BFS.', 'What is Breadth-First Search?'],
  ['How does garbage collection work?', 'Walk me through how garbage collection works.'],
  ['How would you scale a queue?', 'Describe how you would scale a queue.'],
  ['Tell me about a time you resolved a conflict.', 'Describe a time when you resolved a conflict.'],
  ['What is your experience with SQL?', 'Tell me about your experience using SQL.'],
  ['Compare TCP and UDP.', 'What is the difference between TCP and UDP?'],
  ['Write a Java function to count vowels.', 'Could you write a Java function that will count vowels?'],
  ['Implement quicksort in Rust.', 'Please implement quick sort in Rust.'],
])('reuses equivalent intent for %s', (a, b) => {
  const cache = new AnswerCache()
  const text = answerStyle(a) === 'code' ? '```rust\n// synthetic\n```' : 'Synthetic draft.'
  cache.store(key(a), text, answerStyle(a))
  expect(cache.get(key(b))).toBe(text)
})

test.each([
  ['How would you scale a queue?', 'How did you scale a queue?'],
  ['How does DNS work?', 'What is DNS?'],
  ['Compare TCP and UDP.', 'Compare UDP and TCP.'],
  ['What is C#?', 'What is C++?'],
  ['Explain how Java works.', 'Explain how JavaScript works.'],
  ['How would you use 2 threads?', 'How would you use 20 threads?'],
  ['Write a Java function to parse CSV.', 'Write a Python function to parse CSV.'],
  ['Write a Rust function to sort with recursion.', 'Write a Rust function to sort without recursion.'],
  ['What is the output of `x < y`?', 'What is the output of `x > y`?'],
  ['What is binary search?', 'What is binary search in one sentence?'],
  ['What is BFS?', 'Explain BFS without a queue.'],
  ['Write a Python function to return A.', 'Write a Python function to return a.'],
])('separates distinct requests for %s', (a, b) => {
  expect(key(a)).toBeDefined()
  expect(key(a)).not.toEqual(key(b))
})

test('preserves format, candidate evidence and role requirements', () => {
  const prompt = { question: 'How have you used SQL?', candidateFacts: ['Built SQL reports.'], role: 'Engineer', jobRequirements: 'SQL' }
  const input = JSON.stringify(prompt)
  const original = answerKey(input, 'spoken')
  expect(original).not.toEqual(answerKey(input, 'bullets'))
  for (const change of [{ role: 'Analyst' }, { candidateFacts: [] }, { jobRequirements: 'Reporting' }]) {
    expect(original).not.toEqual(answerKey(JSON.stringify({ ...prompt, ...change }), 'spoken'))
  }
})

test('avoids stale, dependent, oversized and retry requests', () => {
  for (const q of ['Why?', 'What about that?', 'Explain it in detail.', 'Try again please.', 'Give another example.', 'What is the latest release?', 'What is ' + 'x'.repeat(805)]) {
    expect(key(q)).toBeUndefined()
  }
})

test('empty, oversized, malformed and incomplete answers are never reused', () => {
  const cache = new AnswerCache()
  const k = key('Implement merge sort in Go.')
  for (const text of ['', ' ', 'invalid\0text', '```go\nfunc', 'unfinished', 'x'.repeat(8000)]) {
    cache.store(k, text, 'code')
    expect(cache.get(k)).toBeUndefined()
  }
})

test('bounded LRU with absolute TTL, no cross-session entries and explicit purge', () => {
  let now = 0
  const cache = new AnswerCache(() => now)
  for (let i = 0; i < 32; i++) cache.store(String(i), 'Synthetic draft.', 'spoken')
  now = 299999
  expect(cache.get('0')).toBeDefined()
  cache.store('32', 'New draft.', 'spoken')
  expect(cache.get('1')).toBeUndefined()
  expect(cache.get('0')).toBeDefined()
  now++
  expect(cache.get('0')).toBeUndefined()
  expect(cache.get('32')).toBeDefined()
  expect(new AnswerCache().get('32')).toBeUndefined()
  cache.clear()
  expect(cache.get('32')).toBeUndefined()
})

test('measures synthetic semantic hit including prompt construction', () => {
  const cache = new AnswerCache()
  cache.store(key('How does garbage collection work?'), 'Synthetic draft.', 'spoken')
  const times: number[] = []
  for (let i = 0; i < 500; i++) {
    const start = performance.now()
    const result = cache.get(key('Could you explain how garbage collection works?'))
    times.push(performance.now() - start)
    expect(result).toBe('Synthetic draft.')
  }
  times.sort((a, b) => a - b)
  console.info('Synthetic cache hit ms p50/p95', times[249], times[474])
})
