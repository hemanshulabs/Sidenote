// The browser never receives Firebase credentials or provider tokens.
export class Denied extends Error {}
export class VerifyEmail extends Error {}

export function firebase(apiKey, origin) {
  if (!apiKey) throw new Error('firebase_configuration_missing')
  const callback = origin + '/auth/google/callback'

  async function call(method, body) {
    const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:' + method, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey },
      body: JSON.stringify(body),
    })
    if (response.status === 400) throw new Denied()
    if (!response.ok) throw new Error('identity_unavailable')
    return response.json()
  }

  async function identify(result) {
    if (!result.idToken || result.needConfirmation) throw new Denied()
    const { users } = await call('lookup', { idToken: result.idToken })
    const account = users?.[0]
    if (!account?.localId || !account.email || account.disabled) throw new Denied()
    if (!account.emailVerified) {
      await call('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: result.idToken })
      throw new VerifyEmail()
    }
    return { uid: account.localId, email: account.email }
  }

  return {
    async googleStart() {
      const result = await call('createAuthUri', {
        providerId: 'google.com', continueUri: callback, authFlowType: 'CODE_FLOW',
        customParameter: { prompt: 'select_account' },
      })
      const url = new URL(result.authUri)
      if (url.origin !== 'https://accounts.google.com' || !result.sessionId ||
          !url.searchParams.get('state') || url.searchParams.get('redirect_uri') !== callback)
        throw new Denied()
      return { url: url.href, session: result.sessionId, state: url.searchParams.get('state') }
    },
    async googleFinish(sessionId, query) {
      return identify(await call('signInWithIdp', {
        sessionId, requestUri: callback + query, returnSecureToken: true,
      }))
    },
    async email(mode, email, password) {
      if (mode === 'reset') {
        try {
          await call('sendOobCode', { requestType: 'PASSWORD_RESET', email })
        } catch (e) {
          if (!(e instanceof Denied)) throw e
        }
        return null
      }
      const result = await call(mode === 'signup' ? 'signUp' : 'signInWithPassword',
        { email, password, returnSecureToken: true })
      return identify(result)
    },
  }
}
