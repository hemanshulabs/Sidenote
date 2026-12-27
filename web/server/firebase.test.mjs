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
    assert.equal(options.redirect, 'error')
    assert.ok(Object.hasOwn(responses, method))
    return Response.json(responses[method])
  })
  return { api: firebase('<TEST_ONLY>', origin), calls }
}

for (const name of ['google', 'github']) {
  test(name + ' uses a provider-specific code flow and returns only a profile', async t => {
    const authUri = new URL(name === 'google' ? 'https://accounts.google.com/o/oauth2/auth' : 'https://github.com/login/oauth/authorize')
    authUri.searchParams.set('redirect_uri', origin + '/auth/' + name + '/callback')
    authUri.searchParams.set('state', 'example')
    const providerId = name + '.com'
    const { api } = provider(t, {
      createAuthUri: { authUri: authUri.href, sessionId: 'synthetic' },
      signInWithIdp: { localId: account.localId, providerId, idToken: 'synthetic', screenName: 'demo' },
      lookup: { users: [{ ...account, emailVerified: name === 'google', providerUserInfo: [{ providerId }] }] },
    })
    const start = await api.start(name)
    assert.equal(start.state, 'example')
    const user = await api.finish(name, start.session, '?state=example&code=synthetic')
    assert.deepEqual(user, { uid: account.localId, email: name === 'google' ? account.email : '@demo' })
  })
}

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
