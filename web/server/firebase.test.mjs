import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firebase, Denied } from './firebase.mjs'

const origin = 'https://example.invalid'
const account = { localId: 'synthetic', email: 'user@example.invalid' }

function provider(t, responses) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const method = url.split(':').pop()
    calls.push(method)
    const request = JSON.parse(options.body)
    if (method === 'createAuthUri') {
      const providerName = request.providerId.split('.')[0]
      assert.equal(request.continueUri, origin + '/auth/' + providerName + '/callback')
    }
    assert.equal(options.redirect, 'error')
    assert.ok(Object.hasOwn(responses, method))
    return Response.json(responses[method])
  })
  return { api: firebase('<TEST_ONLY>', origin), calls }
}

test('Google redirects must match the configured web callback exactly', async t => {
  const authUri = new URL('https://accounts.google.com/o/oauth2/auth')
  authUri.searchParams.set('state', 'example')
  const createAuthUri = { sessionId: 'synthetic' }
  const { api } = provider(t, { createAuthUri })
  for (const path of ['/auth/google/callback/', '/login', '/__/auth/handler']) {
    authUri.searchParams.set('redirect_uri', origin + path)
    createAuthUri.authUri = authUri.href
    await assert.rejects(api.start('google'), Denied)
  }
})

for (const name of ['google', 'github']) {
  test(name + ' uses a provider-specific code flow and returns only a profile', async t => {
    const authUri = new URL(name === 'google' ? 'https://accounts.google.com/o/oauth2/auth' : 'https://github.com/login/oauth/authorize')
    authUri.searchParams.set('redirect_uri', origin + '/auth/' + name + '/callback')
    authUri.searchParams.set('state', 'example')
    const providerId = name + '.com'
    const photoUrl = name === 'google' ? 'https://lh3.googleusercontent.com/a/example' : 'https://avatars.githubusercontent.com/u/0'
    const { api } = provider(t, {
      createAuthUri: { authUri: authUri.href, sessionId: 'synthetic' },
      signInWithIdp: { localId: account.localId, providerId, idToken: 'synthetic', screenName: 'demo' },
      lookup: { users: [{ ...account, emailVerified: name === 'google',
        providerUserInfo: [{ providerId, displayName: 'Demo User', photoUrl: photoUrl + '?v=4' }] }] },
    })
    const start = await api.start(name)
    assert.equal(start.state, 'example')
    const user = await api.finish(name, start.session, '?state=example&code=synthetic')
    assert.deepEqual(user, { uid: account.localId, provider: name, email: name === 'google' ? account.email : '@demo',
      displayName: 'Demo User', photoUrl })
  })
}

for (const name of ['google', 'github']) {
  test(name + ' uses its own provider image when the account has a different default', async t => {
    const google = 'https://lh4.googleusercontent.com/a/example=s96-c'
    const github = 'https://avatars.githubusercontent.com/u/0'
    const providerId = name + '.com'
    const photoUrl = name === 'google' ? github : google
    const raw = name === 'google' ? { picture: google } : { avatar_url: github }
    const { api } = provider(t, {
      signInWithIdp: { localId: account.localId, providerId, idToken: 'synthetic',
        photoUrl, rawUserInfo: JSON.stringify(raw) },
      lookup: { users: [{ ...account, photoUrl, providerUserInfo: [{ providerId, photoUrl }] }] },
    })
    const user = await api.finish(name, 'synthetic', '?code=example')
    assert.equal(user.photoUrl, name === 'google' ? google : github)
  })
}

test('missing GitHub image can use the linked public user ID', async t => {
  const providerId = 'github.com'
  const { api } = provider(t, {
    signInWithIdp: { localId: account.localId, providerId, idToken: 'synthetic', rawUserInfo: 'invalid' },
    lookup: { users: [{ ...account, providerUserInfo: [{ providerId, rawId: '0' }] }] },
  })
  const user = await api.finish('github', 'synthetic', '?code=example')
  assert.equal(user.photoUrl, 'https://avatars.githubusercontent.com/u/0')
})

test('ignore a profile image outside the selected provider', async t => {
  const providerId = 'github.com'
  const { api } = provider(t, {
    signInWithIdp: { localId: account.localId, providerId, idToken: 'synthetic' },
    lookup: { users: [{ ...account, photoUrl: 'https://avatars.githubusercontent.com.example.invalid/a',
      providerUserInfo: [{ providerId }] }] },
  })
  const user = await api.finish('github', 'synthetic', '?code=example')
  assert.equal(user.photoUrl, null)
  assert.equal(user.displayName, null)
})

test('reject unexpected providers, redirects and ambiguous identities', async t => {
  const { api } = provider(t, {
    createAuthUri: { authUri: origin, sessionId: 'synthetic' },
    signInWithIdp: { needConfirmation: true },
  })
  await assert.rejects(api.start('password'), Denied)
  await assert.rejects(api.start('google'), Denied)
  await assert.rejects(api.finish('google', 'synthetic', '?code=example'), Denied)
})

test('reject a Firebase response for a different provider', async t => {
  const { api } = provider(t, { signInWithIdp: { idToken: 'synthetic', providerId: 'password' } })
  await assert.rejects(api.finish('github', 'synthetic', '?code=example'), Denied)
})
