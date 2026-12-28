import { X509Certificate } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

export async function checkDatabase(pool, wait = delay) {
  const transient = new Set(['EAI_AGAIN', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT',
    'EHOSTUNREACH', 'ENETUNREACH', '57P03', '53300'])
  for (let attempt = 0; ; attempt++) {
    try {
      await pool.query('SELECT 1')
      return
    } catch (error) {
      if (attempt >= 2 || (!transient.has(error.code) &&
          error.message !== 'Connection terminated due to connection timeout')) throw error
      await wait(1000 * (attempt + 1))
    }
  }
}

export function readOrigin(value, production) {
  const url = new URL(value.trim())
  const local = !production && url.protocol === 'http:' && url.hostname === '127.0.0.1'
  if ((!local && url.protocol !== 'https:') || url.pathname !== '/' ||
      url.username || url.password || url.search || url.hash) throw new Error()
  return { origin: url.origin, local }
}

export function certificate(value) {
  if (!value?.trim()) return undefined
  // Hosts may preserve, escape, or flatten pasted line breaks.
  const pem = value.trim().replace(/^"([\s\S]+)"$/, '$1').replace(/\\r\\n|\\n/g, '\n')
  const block = /-----BEGIN CERTIFICATE-----([a-zA-Z0-9+/=\s]+)-----END CERTIFICATE-----/g
  if (pem.replace(block, '').trim()) throw new Error()
  const certs = Array.from(pem.matchAll(block), match => {
    const data = Buffer.from(match[1].replace(/\s/g, ''), 'base64')
    return new X509Certificate(data).toString()
  })
  if (!certs.length) throw new Error()
  return certs.join('\n')
}

export function linked(env) {
  return Boolean(env.PGHOST && env.PGPORT && env.PGUSER && env.PGPASSWORD && env.PGDATABASE)
}

export function databaseOptions(env, local, ca) {
  let config
  if (linked(env)) {
    // Use the fields injected together by Altare. No URI parsing of credentials
    // or implicit replacement of our SSL options by pg-connection-string.
    const port = Number(env.PGPORT)
    const host = env.PGHOST.trim()
    if (!Number.isInteger(port) || port < 1 || port > 65535 || !host || /[\/\s]/.test(host))
      throw new Error()
    config = { host, port, user: env.PGUSER, password: env.PGPASSWORD, database: env.PGDATABASE }
  } else {
    const url = new URL(env.DATABASE_URL)
    if (url.search === '?sslmode=require' || url.search === '?sslmode=verify-full') url.search = ''
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname ||
        url.search || url.hash) throw new Error()
    config = { host: url.hostname, connectionString: url.href }
  }
  const plain = local && config.host === '127.0.0.1'
  return {
    ...config, max: 5, connectionTimeoutMillis: 12000, statement_timeout: 15000,
    ssl: plain ? false : { rejectUnauthorized: true, ca },
  }
}

// Never return exception text, identifiers, or unknown provider error codes.
export function failure(stage, error, hasCA) {
  if (stage !== 'database_connect') return stage
  switch (error?.code) {
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
    case 'UNABLE_TO_GET_ISSUER_CERT':
    case 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY':
      return hasCA ? 'database_ca_untrusted' : 'database_ca_missing'
    case 'ERR_TLS_CERT_ALTNAME_INVALID': return 'database_tls_hostname'
    case 'CERT_HAS_EXPIRED': return 'database_tls_expired'
    case 'ENOTFOUND':
    case 'EAI_AGAIN': return 'database_dns'
    case 'ECONNREFUSED': return 'database_refused'
    case 'ETIMEDOUT': return 'database_timeout'
    case '28P01':
    case '28000': return 'database_credentials'
    case '3D000': return 'database_name'
    case '53300': return 'database_capacity'
    default: return stage
  }
}
