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
    const published = await view(Math.max(1, deadline - now()))
    ensureBeforeDeadline()
    if (published) return
    await sleep(Math.max(0, Math.min(intervalMs, deadline - now())))
  }
}

// Use the caller's remaining budget, including a hard stop for a hung gh.
export function viewRelease({ tag, repo, timeoutMs, run = execFileSync }) {
  try {
    const draft = run(
      'gh', ['release', 'view', tag, '--repo', repo, '--json', 'isDraft', '--jq', '.isDraft'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: timeoutMs, killSignal: 'SIGKILL' },
    )
    return draft.trim() === 'false'
  } catch {
    return false
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tag = process.argv[2]
  const repo = process.env.GITHUB_REPOSITORY
  if (!tag || !repo) throw Error('Usage: GITHUB_REPOSITORY=owner/repo node scripts/wait-for-release.mjs <tag>')
  const view = remaining => viewRelease({ tag, repo, timeoutMs: remaining })
  await waitForRelease({ view, timeoutMs: DEFAULT_TIMEOUT_MINUTES * 60_000 })
  console.log(`Release ${tag} is available`)
}
