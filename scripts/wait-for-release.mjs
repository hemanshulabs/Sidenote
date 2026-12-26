import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const DEFAULT_TIMEOUT_MINUTES = 75

export async function waitForRelease({
  view,
  timeoutMs,
  intervalMs = 20_000,
  now = Date.now,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
}) {
  const deadline = now() + timeoutMs
  const ensureBeforeDeadline = () => {
    if (now() >= deadline) {
      throw Error(`Release was not published within ${timeoutMs / 60_000} minutes`)
    }
  }
  while (true) {
    ensureBeforeDeadline()
    if (await view()) {
      ensureBeforeDeadline()
      return
    }
    await sleep(intervalMs)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tag = process.argv[2]
  const repo = process.env.GITHUB_REPOSITORY
  if (!tag || !repo) throw Error('Usage: GITHUB_REPOSITORY=owner/repo node scripts/wait-for-release.mjs <tag>')
  const view = async () => {
    try {
      const draft = execFileSync(
        'gh', ['release', 'view', tag, '--repo', repo, '--json', 'isDraft', '--jq', '.isDraft'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
      )
      return draft.trim() === 'false'
    } catch {
      return false
    }
  }
  await waitForRelease({ view, timeoutMs: DEFAULT_TIMEOUT_MINUTES * 60_000 })
  console.log(`Release ${tag} is available`)
}
