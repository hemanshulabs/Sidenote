// Minisign files are text: comments and Base64 payloads, one per line.
// The public key variable is wrapped in Base64 because a workflow variable
// cannot hold its newlines; only the payload fields themselves are decoded.

const decode = text => Buffer.from(text, 'base64')

/** The key variable holds Base64 text: its first line is a comment, the second the key. */
export function parsePublicKey(value) {
  const [, payload] = decode(value).toString('utf8').trim().split(/\r?\n/)
  if (!payload) throw Error('Malformed Minisign public key')
  return decode(payload)
}

/** A `.sig` file has an untrusted comment, the signature, a trusted comment and the global signature. */
export function parseSignature(text) {
  const lines = text.trim().split(/\r?\n/)
  const [untrusted, signed, trusted, globalSignature] = lines
  if (
    lines.length !== 4 ||
    !untrusted?.startsWith('untrusted comment: ') ||
    !signed ||
    !trusted?.startsWith('trusted comment: ') ||
    !globalSignature
  ) {
    throw Error('Malformed Minisign signature')
  }
  return {
    signed: decode(signed),
    trusted: trusted.slice('trusted comment: '.length),
    globalSignature: decode(globalSignature),
  }
}
