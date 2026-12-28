import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

env.wasm.numThreads = 1
env.wasm.proxy = false
env.wasm.wasmPaths = { wasm: new URL(wasm, self.location.href).href }
env.logLevel = 'fatal'

async function init() {
  const [vocabulary, model] = await Promise.all([
    fetch('/embeddings/vocab.txt').then(r => r.text()),
    fetch('/embeddings/model_quantized.onnx').then(r => r.arrayBuffer()),
  ])
  const vocab = new Map(vocabulary.trimEnd().split(/\r?\n/).map((token, i) => [token, i]))
  if (vocab.get('[CLS]') !== 101 || vocab.get('[SEP]') !== 102) throw Error('invalid_vocabulary')
  const session = await InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] })
  return { vocab, session }
}

// BERT uncased basic tokenization followed by longest-match WordPiece.
function tokenize(text: string, vocab: Map<string, number>) {
  const ids = [101]
  const normalized = text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '').replace(/\p{Script=Han}/gu, ' $& ')
  for (const word of normalized.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}\p{C}]/gu) ?? []) {
    const parts: number[] = []
    let start = 0
    while (start < word.length && word.length <= 100) {
      let end = word.length
      while (end > start) {
        const id = vocab.get((start ? '##' : '') + word.slice(start, end))
        if (id !== undefined) { parts.push(id); break }
        end--
      }
      if (end === start) break
      start = end
    }
    if (start === word.length) ids.push(...parts)
    else ids.push(100)
    if (ids.length >= 255) break
  }
  return [...ids.slice(0, 255), 102]
}

let runtime: ReturnType<typeof init> | undefined
async function embed(texts: string[]) {
  const { vocab, session } = await (runtime ??= init())
  const rows = texts.map(t => tokenize(t, vocab))
  const width = Math.max(...rows.map(row => row.length))
  const ids = new BigInt64Array(rows.length * width)
  const mask = new BigInt64Array(ids.length)
  rows.forEach((row, i) => {
    ids.set(row.map(BigInt), i * width)
    mask.fill(1n, i * width, i * width + row.length)
  })
  const tensor = (data: BigInt64Array) => new Tensor('int64', data, [rows.length, width])
  const result = await session.run({
    input_ids: tensor(ids), attention_mask: tensor(mask), token_type_ids: tensor(new BigInt64Array(ids.length)),
  })
  const hidden = result.last_hidden_state
  if (hidden?.type !== 'float32' || hidden.dims[2] !== 384) throw Error('invalid_embedding')
  const values = hidden.data as Float32Array
  // Mean pool non-padding tokens. Per-row int8 scaling preserves direction
  // for cosine similarity, which cancels the mean divisor and scale.
  const output = new Int8Array(384 * rows.length)
  rows.forEach((row, i) => {
    const sum = new Float32Array(384)
    for (let j = 0; j < row.length; j++) {
      const offset = (i * width + j) * 384
      for (let k = 0; k < 384; k++) sum[k] += values[offset + k]
    }
    const peak = Math.max(...sum.map(Math.abs))
    if (!Number.isFinite(peak) || !peak) throw Error('empty_embedding')
    for (let k = 0; k < 384; k++) output[i * 384 + k] = Math.round(sum[k] * 127 / peak)
  })
  return output
}

self.onmessage = async ({ data }: MessageEvent<string[]>) => {
  try {
    const vectors = await embed(data)
    self.postMessage(vectors, { transfer: [vectors.buffer] })
  } catch {
    self.postMessage(null)
  }
}
