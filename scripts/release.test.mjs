import assert from 'node:assert/strict'
import test from 'node:test'
import { failedRefresh } from '../web/src/data/releaseState.ts'

const release = {
  tag: 'v1.0.0',
  date: 'Jan 1, 2026',
  notes: 'https://github.com/hemanshulabs/Sidenote/releases/tag/v1.0.0',
  assets: { windows: [], macos: [], linux: [] },
}

test('keeps the last release when a refresh fails', () => {
  assert.deepEqual(failedRefresh({ release, failed: false }), { release, failed: false })
})

test('reports a failure when no release is known', () => {
  assert.deepEqual(failedRefresh({ failed: false }), { failed: true })
})
