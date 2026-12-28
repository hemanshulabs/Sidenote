import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { viewRelease, waitForRelease } from './wait-for-release.mjs'

test('waits through a delayed release and returns when it appears', async () => {
  let polls = 0
  const sleeps = []
  await waitForRelease({
    view: async () => ++polls === 3,
    timeoutMs: 75 * 60_000,
    now: () => 0,
    sleep: async ms => void sleeps.push(ms),
  })
  assert.equal(polls, 3)
  assert.deepEqual(sleeps, [20_000, 20_000])
})

test('fails explicitly when the release never appears', async () => {
  let time = 0
  await assert.rejects(
    waitForRelease({
      view: async () => false,
      timeoutMs: 75 * 60_000,
      now: () => time,
      sleep: async ms => void (time += ms),
    }),
    /within 75 minutes/,
  )
})

test('rejects a release when the deadline expires during sleep', async () => {
  let time = 0
  let polls = 0
  await assert.rejects(
    waitForRelease({
      view: async () => {
        polls += 1
        return polls >= 2
      },
      timeoutMs: 60_000,
      intervalMs: 20_000,
      now: () => time,
      sleep: async () => void (time += 60_000),
    }),
    /within 1 minutes/,
  )
  assert.equal(polls, 1)
})

test('rejects a release when the deadline expires while view is in flight', async () => {
  let time = 0
  await assert.rejects(
    waitForRelease({
      view: async () => {
        time = 60_000
        return true
      },
      timeoutMs: 60_000,
      intervalMs: 20_000,
      now: () => time,
      sleep: async () => {},
    }),
    /within 1 minutes/,
  )
})

test('passes the current deadline budget to each poll and caps sleep', async () => {
  let time = 0
  const budgets = []
  const sleeps = []
  await assert.rejects(waitForRelease({
    view: async remaining => {
      budgets.push(remaining)
      time += 3
      return false
    },
    timeoutMs: 25,
    intervalMs: 10,
    now: () => time,
    sleep: async ms => { sleeps.push(ms); time += ms },
  }), /Release was not published/)
  assert.deepEqual(budgets, [25, 12])
  assert.deepEqual(sleeps, [10, 9])
  assert.equal(time, 25)
})

test('does not sleep again after an unsuccessful view exhausts the deadline', async () => {
  let time = 0
  let sleeps = 0
  await assert.rejects(waitForRelease({
    view: async () => { time = 10; return false },
    timeoutMs: 10,
    now: () => time,
    sleep: async () => { sleeps += 1; time += 20 },
  }), /Release was not published/)
  assert.equal(sleeps, 0)
})

test('checks only a published release with a bounded subprocess timeout', () => {
  const calls = []
  const run = (...args) => { calls.push(args); return 'false\n' }
  assert.equal(viewRelease({ tag: 'v1.0.0', repo: 'example/repo', timeoutMs: 25, run }), true)
  assert.equal(calls[0][0], 'gh')
  assert.deepEqual(calls[0][1], ['release', 'view', 'v1.0.0', '--repo', 'example/repo', '--json', 'isDraft', '--jq', '.isDraft'])
  assert.equal(calls[0][2].timeout, 25)
  assert.equal(calls[0][2].killSignal, 'SIGKILL')
  assert.equal(viewRelease({ tag: 'v1.0.0', repo: 'example/repo', timeoutMs: 25, run: () => 'true\n' }), false)
})

test('a hanging subprocess is terminated and the wait fails at its deadline', async () => {
  let timedOut = false
  let time = 0
  // Substitute a local Node process, never invoke gh or make an external request.
  const run = (_command, _args, options) => {
    try {
      return execFileSync(process.execPath, ['-e', 'setTimeout(() => {}, 10000)'], options)
    } catch (error) {
      timedOut = error.code === 'ETIMEDOUT'
      time += options.timeout
      throw error
    }
  }
  await assert.rejects(waitForRelease({
    view: timeoutMs => viewRelease({ tag: 'v1.0.0', repo: 'example/repo', timeoutMs, run }),
    timeoutMs: 100,
    now: () => time,
    sleep: async ms => { time += ms },
  }), /Release was not published/)
  assert.equal(timedOut, true)
})
