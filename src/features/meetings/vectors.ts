import type { Brief } from './agent'

const version = 'minilm-751bff37-wp1:'
const dim = 384
let worker: Worker | undefined
const imports: (() => void)[] = []
const queries: (() => void)[] = []
let running = false
let idle: ReturnType<typeof setTimeout> | undefined

// Finish the current batch, then give live questions priority over imports.
function next() {
  const run = queries.shift() ?? imports.shift()
  running = !!run
  run?.()
}

async function embed(text: string[], current: () => boolean, live = false) {
  await new Promise<void>(resolve => {
    (live ? queries : imports).push(resolve)
    if (!running) next()
  })
  return new Promise<Int8Array>((resolve, reject) => {
    if (!current()) return reject(Error('superseded'))
    clearTimeout(idle)
    const instance = worker ??= new Worker(new URL('./embedding.worker.ts', import.meta.url), { type: 'module' })
    const timeout = setTimeout(fail, 45000)
    function fail() {
      clearTimeout(timeout)
      instance.terminate()
      worker = undefined
      reject(Error('embedding_unavailable'))
    }
    instance.onerror = event => { event.preventDefault(); fail() }
    instance.onmessageerror = fail
    instance.onmessage = ({ data }) => {
      if (!(data instanceof Int8Array) || data.length !== text.length * dim) return fail()
      clearTimeout(timeout)
      instance.onmessage = instance.onerror = instance.onmessageerror = null
      idle = setTimeout(() => { instance.terminate(); worker = undefined }, 180000)
      resolve(data)
    }
    instance.postMessage(text)
  }).finally(next)
}

function passages(source: string) {
  const lines = [...new Set(source.split(/[\n\u2022]+|(?<=[.!?])\s+/).map(s => s.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean))]
  const chunks: string[] = []
  // Compact unusually fragmented documents without dropping their tail.
  for (let line of lines.length > 400 ? [lines.join(' ')] : lines) {
    while (line.length > 200) {
      const space = line.lastIndexOf(' ', 200)
      const end = space >= 140 ? space : 200
      chunks.push(line.slice(0, end))
      line = line.slice(end).trimStart()
    }
    if (line) chunks.push(line)
  }
  return chunks
}

function documents(brief: Brief) {
  const job = passages([brief.role, brief.company, brief.skills, brief.experience, brief.description].join('\n'))
  const resume = passages(brief.resume)
  return { texts: [...job, ...resume], split: job.length }
}

export async function buildVectors(brief: Brief, current: () => boolean) {
  const { texts } = documents(brief)
  let bytes = ''
  for (let i = 0; i < texts.length; i += 6) {
    const rows = await embed(texts.slice(i, i + 6), current)
    bytes += String.fromCharCode(...new Uint8Array(rows.buffer))
  }
  return version + btoa(bytes)
}

function norm(row: Int8Array) {
  let n = 0
  for (const x of row) n += x * x
  return Math.sqrt(n)
}

export type Evidence = { resume: string[]; job: string[] }

export function restoreVectors(brief: Brief, encoded?: string) {
  if (!encoded?.startsWith(version)) return
  const { texts, split } = documents(brief)
  if (!split || encoded.length !== version.length + texts.length * 512) return
  let bytes: Int8Array
  try { bytes = Int8Array.from(atob(encoded.slice(version.length)), c => c.charCodeAt(0)) } catch { return }
  const rows = texts.map((text, i) => {
    const vector = bytes.subarray(i * dim, (i + 1) * dim)
    return { text, vector, length: norm(vector) }
  })
  if (rows.some(row => !row.length)) return
  function rank(query: Int8Array, start: number, end: number, threshold: number) {
    const q = norm(query)
    return rows.slice(start, end).map(({ text, vector, length }) => {
      let dot = 0
      for (let i = 0; i < dim; i++) dot += query[i] * vector[i]
      return { text, score: dot / (q * length) }
    }).filter(row => row.score >= threshold).sort((a, b) => b.score - a.score).slice(0, 3).map(row => row.text)
  }
  return {
    async search(question: string, current: () => boolean): Promise<Evidence> {
      const query = await embed([question.slice(0, 800)], current, true)
      return { resume: rank(query, split, rows.length, 0.34), job: rank(query, 0, split, 0.28) }
    },
  }
}

export type VectorIndex = NonNullable<ReturnType<typeof restoreVectors>>
