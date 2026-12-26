import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { PGlite } from '@electric-sql/pglite'
import { createApp } from './app.mjs'
import { random, hash, sessions } from './sessions.mjs'
import { VerifyEmail, Denied } from './firebase.mjs'

const db = new PGlite()
const pool = { query: db.query.bind(db), connect: async () => ({ query: db.query.bind(db), release() {} }) }
const store = sessions(pool)
const user = { uid: 'synthetic', email: 'demo@example.invalid' }
const origin = 'https://example.invalid'
let server, base
const identity = {
  async googleStart() { return { url: origin, state: 'synthetic', session: 'example' } },
  async googleFinish(session) {
    if (session !== 'example') throw new Denied()
    return user
  },
  async email(mode, address) {
    if (mode === 'signup') throw new VerifyEmail()
    if (mode === 'reset') return null
    if (address !== user.email) throw new Denied()
    return user
  },
}

before(async () => {
  await db.exec(await readFile(new URL('schema.sql', import.meta.url), 'utf8'))
  server = createApp({ origin, identity, store, google: true }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  base = 'http://127.0.0.1:' + server.address().port + '/auth/'
})
after(async () => { server?.close(); await db.close() })

function post(path, body, cookie = '', source = origin) {
  return fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: source, cookie },
    body: JSON.stringify(body), redirect: 'manual' })
}
function cookie(response) {
  const header = response.headers.get('set-cookie')
  assert.ok(header?.includes('HttpOnly') && header.includes('Secure') && header.includes('SameSite=Lax'))
  return header.split(';')[0]
}
const me = access => fetch(base + 'me', { headers: { authorization: 'Bearer ' + access } })
const flow = { state: random(), port: 50123, challenge: hash(random()) }

test('cross-origin and arbitrary callback requests fail closed', async () => {
  assert.equal((await post('start', flow, '', 'https://other.invalid')).status, 403)
  assert.equal((await post('start', { ...flow, port: '443/other' })).status, 400)
  assert.equal((await post('google/start', {})).status, 401)
})

test('email verification, reset, PKCE, one-time exchange, rotation and replay revocation', async () => {
  const verifier = random()
  const sid = cookie(await post('start', { ...flow, challenge: hash(verifier) }))
  const email = mode => post('email', { mode, email: user.email, password: random() }, sid)
  assert.equal((await (await email('signup')).json()).status, 'verify')
  assert.equal((await (await email('reset')).json()).status, 'reset')
  const redirect = new URL((await (await email('login')).json()).url)
  assert.equal(redirect.origin, 'http://127.0.0.1:50123')
  assert.ok(redirect.searchParams.get('state') === flow.state)
  const code = redirect.searchParams.get('code')
  assert.equal((await post('exchange', { code, verifier: random() })).status, 401)
  const first = await (await post('exchange', { code, verifier })).json()
  assert.equal((await me(first.access)).status, 200)
  assert.equal((await post('exchange', { code, verifier })).status, 401)
  const next = await (await post('refresh', first)).json()
  assert.equal((await me(first.access)).status, 401)
  assert.equal((await me(next.access)).status, 200)
  assert.equal((await post('refresh', first)).status, 401)
  assert.equal((await me(next.access)).status, 401)
  assert.equal((await post('refresh', next)).status, 401)
})

test('Google redirect is browser-bound and checks provider state', async () => {
  const sid = cookie(await post('start', flow))
  const current = cookie(await post('google/start', {}, sid))
  const finish = state => fetch(base + 'google/callback?code=example&state=' + state,
    { headers: { cookie: current }, redirect: 'manual' })
  assert.ok((await finish('wrong')).headers.get('location') === '/login?failed')
  assert.ok((await finish('synthetic')).headers.get('location').startsWith('http://127.0.0.1:50123/callback?'))
})

test('expiration and single-device versus all-device logout', async () => {
  const verifier = random()
  const code = await store.authorize(user, hash(verifier))
  await db.exec("UPDATE auth_codes SET expires=now()-interval '1 minute'")
  assert.ok(!await store.exchange(code, verifier))
  async function login() { return store.exchange(await store.authorize(user, hash(verifier)), verifier) }
  const a = await login(), b = await login(), c = await login()
  await store.logout(a.refresh, false)
  assert.ok(!await store.profile(a.access))
  assert.ok(await store.profile(b.access))
  await store.logout(b.refresh, true)
  assert.ok(!await store.profile(b.access))
  assert.ok(!await store.profile(c.access))
  await store.clean()
})
