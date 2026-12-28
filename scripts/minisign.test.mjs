import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parsePublicKey, parseSignature, parseTauriSignature } from './minisign.mjs'

const signed = Buffer.alloc(74, 7).toString('base64')
const globalSignature = Buffer.alloc(64, 9).toString('base64')
const signatureText =
  'untrusted comment: signature from minisign secret key\n' +
  signed +
  '\ntrusted comment: timestamp:1700000000\tversion:0.5.1\n' +
  globalSignature +
  '\n'

test('parses the two payload lines and the trusted comment', () => {
  assert.deepEqual(parseSignature(signatureText), {
    signed: Buffer.alloc(74, 7),
    trusted: 'timestamp:1700000000\tversion:0.5.1',
    globalSignature: Buffer.alloc(64, 9),
  })
})

test('unwraps the full Tauri updater signature before parsing Minisign', () => {
  const wrapped = Buffer.from(signatureText).toString('base64')
  assert.deepEqual(parseTauriSignature(wrapped + '\n'), parseSignature(signatureText))
  assert.throws(() => parseTauriSignature(signatureText), /Malformed Tauri/)
  assert.throws(() => parseTauriSignature(wrapped + '!'), /Malformed Tauri/)
  assert.throws(() => parseTauriSignature(Buffer.from('invalid').toString('base64')), /Malformed Minisign/)
})

test('accepts CRLF files and a missing final newline', () => {
  const crlf = signatureText.trim().replace(/\n/g, '\r\n')
  assert.equal(parseSignature(crlf).signed.length, 74)
  assert.equal(parseSignature(signatureText.trim()).globalSignature.length, 64)
})

test('rejects files that are not four lines', () => {
  const lines = signatureText.trim().split('\n')
  for (const candidate of [
    '',
    lines.slice(0, 3).join('\n'),
    [...lines, globalSignature].join('\n'),
    ['not a comment', lines[1], lines[2], lines[3]].join('\n'),
    [lines[0], lines[1], 'not a trusted comment', lines[3]].join('\n'),
  ]) {
    assert.throws(() => parseSignature(candidate), /Malformed Minisign signature/)
  }
})

test('reads the Base64-wrapped public key variable', () => {
  const key = Buffer.alloc(42, 3).toString('base64')
  const variable = Buffer.from(`untrusted comment: minisign public key\n${key}\n`).toString('base64')
  assert.deepEqual(parsePublicKey(variable), Buffer.alloc(42, 3))
  assert.throws(() => parsePublicKey(Buffer.from('only one line').toString('base64')), /Malformed Minisign public key/)
})
