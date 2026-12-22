import assert from 'node:assert/strict'
import test from 'node:test'
import { fillNotes, previousStable, upgradeSection } from './release-notes.mjs'

test('picks the previous stable tag for two synthetic releases', () => {
  const tags = ['v0.4.9', 'v0.5.0', 'v0.5.1', 'v0.6.0-beta.1', 'nightly']
  assert.equal(previousStable(tags, 'v0.5.1'), 'v0.5.0')
  assert.equal(previousStable(tags, 'v0.5.0'), 'v0.4.9')
})

test('handles semver ordering instead of tag creation order', () => {
  assert.equal(previousStable(['v0.9.0', 'v0.10.0', 'v0.10.1'], 'v0.10.1'), 'v0.10.0')
})

test('omits a source version when no previous stable release exists', () => {
  const section = upgradeSection(null)
  assert.match(section, /^\*\*Upgrading\*\*/)
  assert.doesNotMatch(section, /from \d/)
  assert.doesNotMatch(fillNotes('before\n__UPGRADE__\nafter', null), /0\.5\.0/)
})

test('fills the predecessor into the release notes template', () => {
  const notes = fillNotes('# Release\n__UPGRADE__\n## Install', 'v0.5.0')
  assert.match(notes, /\*\*Upgrading from 0\.5\.0\*\*/)
  assert.match(notes, /Existing v0\.5\.0 installs/)
  assert.doesNotMatch(notes, /__UPGRADE__/)
})
