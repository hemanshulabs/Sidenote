import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const stableTag = /^v\d+\.\d+\.\d+$/
const placeholder = '__UPGRADE__'

function compareTags(a, b) {
  const left = a.slice(1).split('.').map(Number)
  const right = b.slice(1).split('.').map(Number)
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2]
}

export function previousStable(tags, current) {
  return tags
    .filter(tag => stableTag.test(tag) && compareTags(tag, current) < 0)
    .sort(compareTags)
    .at(-1) ?? null
}

export function upgradeSection(previous) {
  if (!previous) {
    return [
      '**Upgrading**',
      '',
      'Existing installs can update in-app from About or Notifications after confirmation, or download and run the Windows setup file below.',
    ].join('\n')
  }
  const version = previous.replace(/^v/, '')
  return [
    `**Upgrading from ${version}**`,
    '',
    `Existing v${version} installs can update in-app from About or Notifications after confirmation, or download and run the Windows setup file below.`,
  ].join('\n')
}

export function fillNotes(template, previous) {
  if (!template.includes(placeholder)) throw Error(`Release notes template is missing ${placeholder}`)
  return template.replace(placeholder, upgradeSection(previous))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2]
  if (!file) throw Error('Usage: node scripts/release-notes.mjs <notes-file>')
  const current = process.env.GITHUB_REF_NAME
  if (!current) throw Error('GITHUB_REF_NAME is required')
  // A tagged build may never have reached users. Only published releases are upgrade sources.
  const tags = execFileSync('gh', [
    'api', 'repos/{owner}/{repo}/releases', '--paginate', '--jq',
    '.[] | select(.draft == false and .prerelease == false and .published_at != null) | .tag_name',
  ], { encoding: 'utf8', timeout: 60_000 }).split(/\r?\n/)
  const previous = previousStable(tags, current)
  writeFileSync(file, fillNotes(readFileSync(file, 'utf8'), previous))
  console.log(previous ? `Release notes: upgrading from ${previous}` : 'Release notes: no previous stable tag')
}
