import { mkdir, readFile, rename, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'

// Only public catalog terms are submitted. Never accept meeting or CLI text.
async function search({ search, source }) {
  const url = new URL('https://developer.mozilla.org/api/v1/search')
  url.searchParams.set('locale', 'en-US')
  url.searchParams.set('q', search)
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(6000) })
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return
  let bytes = 0
  const chunks = []
  for await (const chunk of response.body) {
    bytes += chunk.length
    if (bytes > 512000) return
    chunks.push(chunk)
  }
  const result = JSON.parse(Buffer.concat(chunks).toString()).documents
    .find(doc => doc.mdn_url === new URL(source).pathname)
  const text = result?.summary?.replace(/\s+/g, ' ').trim()
  if (!text || /[<>]|ignore previous|system prompt/i.test(text)) return
  return text.slice(0, 400)
}

async function refresh() {
  const catalog = JSON.parse(await readFile(new URL('../src-tauri/src/answers/topics.json', import.meta.url), 'utf8'))
  const topics = catalog.filter(t => t.search && new URL(t.source).origin === 'https://developer.mozilla.org')
  const directory = join(process.env.LOCALAPPDATA, 'app.sidenote.desktop')
  await mkdir(directory, { recursive: true })
  const path = join(directory, 'public-topics-v1.json')
  const tmp = join(directory, randomUUID() + '.tmp')
  const entries = {}
  let refreshed = 0
  let previous = {}
  try { previous = JSON.parse(await readFile(path, 'utf8')) ?? {} } catch { /* first refresh */ }
  for (const topic of topics) {
    const text = await search(topic).catch(() => undefined)
    if (text) {
      entries[topic.source] = { text, fetched: Math.floor(Date.now() / 1000) }
      refreshed++
    } else if (previous[topic.source]) entries[topic.source] = previous[topic.source]
    await wait(250)
  }
  console.info('Public MDN topics refreshed: %d/%d', refreshed, topics.length)
  if (!refreshed) throw Error()
  try {
    await writeFile(tmp, JSON.stringify(entries), { flag: 'wx' })
    await rename(tmp, path)
  } finally {
    await rm(tmp, { force: true })
  }
}

refresh().catch(() => {
  console.error('knowledge_refresh_failed')
  process.exitCode = 1
})
