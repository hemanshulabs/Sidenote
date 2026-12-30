import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'

const folder = new URL('../.github/workflows/', import.meta.url)

/** `uses:` entries that can change without a commit here: no full SHA, or no version comment. */
function unpinned(workflow) {
  return workflow.split(/\r?\n/).flatMap((line, index) => {
    const value = line.match(/^\s*(?:-\s+)?["']?uses["']?\s*:\s*(.*?)\s*$/)?.[1]
    if (value === undefined || /^["']?\.\//.test(value)) return []
    const pinned = /^["']?(?:docker:\/\/[^\s@]+@sha256:[0-9a-f]{64}|[^\s@]+@[0-9a-f]{40})["']?\s+#\s*\S+/.test(value)
    return pinned ? [] : [`${index + 1}: ${value}`]
  })
}

test('workflows pin every third-party action to a commit with a version comment', () => {
  const files = readdirSync(folder).filter(name => /\.ya?ml$/.test(name))
  assert.ok(files.length)
  const found = files.flatMap(name =>
    unpinned(readFileSync(new URL(name, folder), 'utf8')).map(entry => `${name}:${entry}`))
  assert.deepEqual(found, [], 'Use owner/action@<40-character commit SHA> # <version>')
})

test('finds mutable references and accepts pinned and local ones', () => {
  const sha = 'a'.repeat(40)
  assert.deepEqual(unpinned([
    'steps:',
    '  - uses: actions/checkout@v4',
    '  - name: Build',
    '    uses: "owner/action@main" # v1',
    `  - uses: owner/action@${sha}`,
    `  - uses: owner/action@${sha.slice(0, 7)} # v1`,
    '  - uses: docker://alpine:3',
    `  - uses: owner/action/path@${sha} # v1.2.3`,
    `  - uses: docker://alpine@sha256:${'b'.repeat(64)} # 3.20`,
    '  - uses: ./.github/actions/setup',
    '  # - uses: actions/checkout@v4',
  ].join('\r\n')), [
    '2: actions/checkout@v4',
    '4: "owner/action@main" # v1',
    `5: owner/action@${sha}`,
    `6: owner/action@${'a'.repeat(7)} # v1`,
    '7: docker://alpine:3',
  ])
})
