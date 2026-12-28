// The browser never receives Firebase credentials or provider tokens.
export class Denied extends Error {}
const providers = new Map([
  ['google', { id: 'google.com', origin: 'https://accounts.google.com',
    options: { authFlowType: 'CODE_FLOW', oauthScope: 'profile email', customParameter: { prompt: 'select_account' } } }],
  ['github', { id: 'github.com', origin: 'https://github.com',
    options: { oauthScope: 'user:email' } }],
])

function profilePhoto(provider, result, linked, account) {
  let raw
  try {
    if (typeof result.rawUserInfo === 'string') raw = JSON.parse(result.rawUserInfo)
  } catch { /* An optional provider profile must never block login. */ }
  const github = provider === 'github'
  // Check each candidate independently. A linked account can have a different default photo.
  for (const value of [result.photoUrl, github ? raw?.avatar_url : raw?.picture, linked.photoUrl, account.photoUrl]) {
    if (typeof value !== 'string' || value.length > 2048 || !URL.canParse(value)) continue
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.pathname === '/') continue
    if (github ? url.hostname !== 'avatars.githubusercontent.com' : !/^lh[3-6]\.googleusercontent\.com$/.test(url.hostname)) continue
    return url.origin + url.pathname
  }
  const id = linked.rawId || raw?.id
  if (github && /^\d{1,20}$/.test(String(id))) return 'https://avatars.githubusercontent.com/u/' + id
  return null
}

export function firebase(apiKey, origin) {
  if (!apiKey) throw new Error('firebase_configuration_missing')
  function settings(provider) {
    const config = providers.get(provider)
    if (!config) throw new Denied()
    return { ...config, callback: origin + '/auth/' + provider + '/callback' }
  }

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

  return {
    async start(provider) {
      const { id, origin: expected, callback, options } = settings(provider)
      const result = await call('createAuthUri', {
        providerId: id, continueUri: callback, ...options,
      })
      const url = new URL(result.authUri)
      const state = url.searchParams.get('state')
      if (url.origin !== expected || url.username || url.password || !state ||
          !result.sessionId || url.searchParams.get('redirect_uri') !== callback)
        throw new Denied()
      return { url: url.href, session: result.sessionId, state }
    },

    async finish(provider, sessionId, query) {
      const { id, callback } = settings(provider)
      const result = await call('signInWithIdp', {
        sessionId, requestUri: callback + query, returnSecureToken: true,
      })
      if (!result.idToken || result.needConfirmation || result.providerId !== id)
        throw new Denied()
      const { users } = await call('lookup', { idToken: result.idToken })
      const account = users?.[0]
      const linked = account?.providerUserInfo?.find(info => info.providerId === id)
      if (!account?.localId || account.disabled || account.localId !== result.localId || !linked)
        throw new Denied()
      // Firebase UID is the only identity key. The desktop's legacy email field
      // is a display label, including for GitHub profiles hiding their address.
      const label = provider === 'github' && /^[a-zA-Z0-9-]{1,39}$/.test(result.screenName ?? '')
        ? '@' + result.screenName : provider === 'github' ? 'GitHub account' : 'Google account'
      const name = linked.displayName || result.displayName || account.displayName
      return {
        uid: account.localId,
        provider,
        email: account.emailVerified && account.email || label,
        displayName: typeof name === 'string' ? name.trim().slice(0, 100) || null : null,
        photoUrl: profilePhoto(provider, result, linked, account),
      }
    },
  }
}
