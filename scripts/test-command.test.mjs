import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

test('the standard check includes all Node script test suites', () => {
  assert.match(scripts.check, /(?:^| && )npm test(?: && |$)/)
  assert.match(scripts.test, /(?:^| && )npm run test:scripts(?: && |$)/)
  assert.equal(scripts['test:scripts'], 'node --test "scripts/*.test.mjs"')
})
