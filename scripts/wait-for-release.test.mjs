import assert from 'node:assert/strict'
import test from 'node:test'
import { waitForRelease } from './wait-for-release.mjs'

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
