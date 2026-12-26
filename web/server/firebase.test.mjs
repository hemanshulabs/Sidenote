import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firebase, Denied, VerifyEmail } from './firebase.mjs'

const origin = 'https://example.invalid'
const callback = origin + '/auth/google/callback'
const account = { localId: 'synthetic', email: 'user@example.invalid' }

function provider(t, responses) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const method = url.split(':').pop()
    calls.push(method)
    assert.equal(options.redirect, 'error')
    assert.ok(Object.hasOwn(responses, method))
    return Response.json(responses[method])
  })
  return { api: firebase('<TEST_ONLY>', origin), calls }
}

test('unverified accounts get a verification message and no session', async t => {
  const { api, calls } = provider(t, {
    signUp: { idToken: 'synthetic' }, lookup: { users: [account] }, sendOobCode: {},
  })
  await assert.rejects(api.email('signup', account.email, '<TEST_ONLY>'), VerifyEmail)
  assert.deepEqual(calls, ['signUp', 'lookup', 'sendOobCode'])
})

test('provider tokens never enter the verified profile', async t => {
  const authUri = new URL('https://accounts.google.com/o/oauth2/auth')
  authUri.searchParams.set('redirect_uri', callback)
  authUri.searchParams.set('state', 'example')
  const { api } = provider(t, {
    createAuthUri: { authUri: authUri.href, sessionId: 'synthetic' },
    signInWithIdp: { idToken: 'synthetic', refreshToken: 'synthetic' },
    lookup: { users: [{ ...account, emailVerified: true }] },
  })
  const start = await api.googleStart()
  assert.equal(start.state, 'example')
  const user = await api.googleFinish(start.session, '?state=example&code=synthetic')
  assert.deepEqual(user, { uid: account.localId, email: account.email })
})

test('never follow an unexpected provider redirect or link an ambiguous account', async t => {
  const { api } = provider(t, {
    createAuthUri: { authUri: origin, sessionId: 'synthetic' },
    signInWithIdp: { needConfirmation: true },
  })
  await assert.rejects(api.googleStart(), Denied)
  await assert.rejects(api.googleFinish('synthetic', '?code=example'), Denied)
})
