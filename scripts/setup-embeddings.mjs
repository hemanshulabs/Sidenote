import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'

const base = new URL('../public/embeddings/', import.meta.url)
const revision = '751bff37182d3f1213fa05d7196b954e230abad9'
const assets = [
  ['vocab.txt', 231508, '07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3'],
  ['onnx/model_quantized.onnx', 22972370, 'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1'],
  ['onnxruntime-web.txt', 1073, '2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c'],
]
await mkdir(base, { recursive: true })
for (const [name, size, digest] of assets) {
  const file = new URL(name.split('/').at(-1), base)
  const valid = bytes => bytes?.length === size && createHash('sha256').update(bytes).digest('hex') === digest
  if (valid(await readFile(file).catch(() => undefined))) continue
  const url = name === 'onnxruntime-web.txt' ? 'https://raw.githubusercontent.com/microsoft/onnxruntime/v1.24.3/LICENSE'
    : 'https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/' + revision + '/' + name
  const response = await fetch(url, { signal: AbortSignal.timeout(120000) }).catch(() => { throw Error('embedding_asset_unavailable') })
  if (!response.ok) throw Error('embedding_asset_unavailable')
  const bytes = Buffer.from(await response.arrayBuffer())
  if (!valid(bytes)) throw Error('embedding_asset_mismatch')
  await writeFile(file, bytes)
}
await copyFile(new URL('../node_modules/typescript/LICENSE.txt', import.meta.url), new URL('Apache-2.0.txt', base))
await writeFile(new URL('NOTICE.txt', base), 'sentence-transformers/all-MiniLM-L6-v2, quantized ONNX by Xenova. Apache-2.0. https://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/' + revision)
