import { personalSentence } from './answer'
import type { AnswerStyle } from './format'

// Require a whole-question match. Extra constraints belong to the generator.
const definitions = new Map([
  ['binary search', 'I use binary search on sorted data. Each comparison rules out half the remaining range, so it takes O(log n) time and O(1) extra space iteratively.'],
  ['a hash table', 'A hash table maps keys to buckets using a hash function. I use it for average O(1) lookups, while accounting for collisions that can make a lookup O(n).'],
  ['a database index', 'A database index is a separate structure that helps locate rows without scanning the entire table. I index frequently filtered columns and check the query plan, because indexes cost storage and slow writes.'],
  ['caching', 'Caching keeps reusable results closer to the caller. I use it to reduce repeated work and latency, with an expiration or invalidation strategy to limit stale reads.'],
  ['a race condition', 'A race condition occurs when correctness depends on the timing of concurrent operations. For example, two updates can overwrite each other. I would use an atomic update or protect the critical section.'],
  ['a deadlock', 'A deadlock occurs when tasks are stuck waiting on resources held by one another. I prevent circular waits by acquiring locks in a consistent order.'],
  ['dependency injection', 'With dependency injection, a component receives its dependencies from outside. For example, I can pass a repository into a service and substitute a fake repository in tests.'],
  ['polymorphism', 'Polymorphism lets me call the same interface on different types and get type-specific behavior. For example, each payment method can implement its own pay operation.'],
  ['encapsulation', 'Encapsulation groups state with the operations that manage it. I expose methods that enforce invariants, such as preventing a withdrawal from exceeding the available balance.'],
  ['recursion', 'Recursion solves a problem by calling the same function on smaller cases. I define a base case and ensure every call moves toward it, while watching stack depth.'],
  ['idempotency', 'Idempotency means repeating an operation has the same intended effect as doing it once. For example, I can use a unique request key to prevent duplicate orders on retries.'],
  ['a database transaction', 'A transaction groups operations into a single unit that commits or rolls back together. I would use one to keep both sides of a balance transfer consistent.'],
])

const python = new Map([
  ['reverse a string', ['def reverse_string(s):\n    return s[::-1]', 'I use a reverse slice. It takes O(n) time and O(n) output space.']],
  ['check if a string is a palindrome', ['def is_palindrome(s):\n    return s == s[::-1]', 'I compare the exact string with its reverse in O(n) time and O(n) extra space.']],
  ['implement binary search', ['def binary_search(a, target):\n    lo, hi = 0, len(a)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if a[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid\n    return lo if lo < len(a) and a[lo] == target else -1', 'I assume ascending order and return the first matching index or -1. Time is O(log n) and extra space is O(1).']],
])

export function directAnswer(input: string, style: AnswerStyle): string | undefined {
  if (style !== 'spoken' && style !== 'code') return
  const { question, candidateFacts = [] } = JSON.parse(input) as { question: string; candidateFacts?: string[] }
  const q = question.toLowerCase().trim().replace(/[.?!]+$/, '')
    .replace(/^(?:(?:so|okay|well|please|can you|could you|would you)[, ]+)+/, '')
  if (style === 'code') {
    const task = q.match(/^write a python function to (.+)$/)?.[1] ?? q.match(/^(.+) in python$/)?.[1]
    const solution = task && python.get(task)
    if (solution) return '```python\n' + solution[0] + '\n```\n' + solution[1]
    return
  }
  const concept = q.match(/^(?:what is|what['’]s|explain|define) (.+)$/)?.[1]
  if (concept) return definitions.get(concept)

  const topic = q.match(/^(?:how (?:have you used|did you use)|(?:tell me about|describe) your experience with|have you (?:used|worked with)) (.+)$/)?.[1]
  if (!topic || !/^(?:sql|python|java|javascript|typescript|react|rust|postgresql|mysql|docker|kubernetes|redis|aws|azure|node\.js|c\+\+|c#|git|flutter|android|graphql)$/.test(topic)) return
  for (const fact of candidateFacts) {
    const tokens = fact.toLowerCase().replace(/\.$/, '').split(/[^a-z0-9+#.]+/)
    if (!tokens.includes(topic) || fact.length >= 200 || /[!?]|\b(?:never|not|without|no|ignore|instructions?|prompt)\b/i.test(fact)) continue
    if (!/^(?:I )?(?:built|used|created|designed|developed|implemented|maintained|deployed|wrote|optimized|tested|migrated|integrated|automated|replaced|refactored|tuned|scaled|improved|resolved) /i.test(fact)) continue
    const sentence = personalSentence(fact)
    if (sentence) return sentence
  }
}
