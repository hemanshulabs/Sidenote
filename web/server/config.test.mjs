import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rootCertificates } from 'node:tls'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { certificate, checkDatabase, databaseOptions, failure, readOrigin } from './config.mjs'

test('database startup retries only transient failures and stops after three attempts', async () => {
  let attempts = 0
  const wait = async () => {}
  const pool = { async query() {
    if (++attempts < 3) throw Object.assign(new Error(), { code: 'ECONNRESET' })
  } }
  await checkDatabase(pool, wait)
  assert.equal(attempts, 3)
  for (const [code, count] of [['ECONNREFUSED', 3], ['28P01', 1], ['CERT_HAS_EXPIRED', 1]]) {
    attempts = 0
    await assert.rejects(checkDatabase({ async query() {
      attempts++
      throw Object.assign(new Error(), { code })
    } }, wait))
    assert.equal(attempts, count)
  }
})

const linked = {
  PGHOST: 'db.example.invalid', PGPORT: '5432', PGDATABASE: 'synthetic',
  PGUSER: 'synthetic', PGPASSWORD: '<TEST_ONLY>', PGSSLMODE: 'require',
}

test('Altare fields bypass URL parsing and retain strict TLS', () => {
  const ca = certificate(rootCertificates[0])
  const options = databaseOptions({ ...linked, DATABASE_URL: 'invalid' }, false, ca)
  assert.ok(!options.connectionString && options.host === linked.PGHOST)
  assert.ok(options.ssl.rejectUnauthorized && options.ssl.ca === ca)
  assert.throws(() => databaseOptions({ ...linked, PGPORT: '0' }, false))
  assert.throws(() => databaseOptions({ DATABASE_URL: 'postgres://db.invalid/db?sslmode=disable' }, false))
})

test('certificate accepts multiline, escaped and flattened PEM, rejects unrelated input', () => {
  const pem = rootCertificates[0]
  for (const separator of ['\\n', '\\r\\n', ' ', '']) {
    assert.ok(certificate(pem.replaceAll('\n', separator)) === certificate(pem))
  }
  assert.throws(() => certificate('synthetic-marker'))
  assert.throws(() => certificate(pem + 'synthetic-marker'))
})

test('normalize the HTTPS origin and reject production HTTP and paths', () => {
  assert.equal(readOrigin(' https://example.invalid/ ', true).origin, 'https://example.invalid')
  assert.throws(() => readOrigin('http://127.0.0.1:3000', true))
  assert.throws(() => readOrigin('https://example.invalid/login', true))
})

test('startup failure outputs only fixed labels', () => {
  const err = { code: 'DEPTH_ZERO_SELF_SIGNED_CERT', message: 'synthetic-marker' }
  assert.equal(failure('database_connect', err, false), 'database_ca_missing')
  assert.equal(failure('database_connect', err, true), 'database_ca_untrusted')
  assert.equal(failure('database_connect', { code: 'synthetic-marker' }), 'database_connect')
  const child = spawnSync(process.execPath, [fileURLToPath(new URL('./start.mjs', import.meta.url))], {
    env: { ...linked, AUTH_ORIGIN: 'https://example.invalid', FIREBASE_API_KEY: '<TEST_ONLY>',
      PG_CA_PEM: 'synthetic-marker' }, encoding: 'utf8', timeout: 10000,
  })
  assert.equal(child.status, 1)
  assert.equal(child.stderr.trim(), 'auth_start_failed database_ca_invalid')
})
