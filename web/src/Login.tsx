import { useEffect, useState } from 'react'
import { Check, CircleAlert, Laptop, LoaderCircle, Moon, ShieldCheck, Sun } from 'lucide-react'
import { GitHubIcon, GoogleIcon } from './components/ProviderIcons'
import '@fontsource-variable/inter'
import './login.css'

type Provider = 'google' | 'github'
type Stage = 'ready' | 'complete' | 'desktop' | 'failed'

async function post(path: string, body: object) {
  const response = await fetch('/auth/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error',
  })
  if (!response.ok) throw new Error(String(response.status))
  return response.status === 204 ? {} : await response.json()
}

const signup = location.pathname === '/signup'
let initial: Stage = 'desktop'
let initialLight = false

// Consume the incoming desktop request once, even in React StrictMode.
export async function prepareLogin() {
  const query = new URLSearchParams(location.search)
  const params = new URLSearchParams(location.hash.slice(1))
  initialLight = (params.get('theme') ?? query.get('theme')) === 'light'
  const complete = query.has('complete')
  const failed = query.has('failed')
  history.replaceState(null, '', location.pathname + (initialLight ? '?theme=light' : ''))
  try {
    if (complete || failed) {
      initial = complete ? 'complete' : 'failed'
    } else if (params.has('challenge')) {
      await post('start', { port: Number(params.get('port')), state: params.get('state'), challenge: params.get('challenge') })
      initial = 'ready'
    } else {
      const status = await fetch('/auth/request', { cache: 'no-store', redirect: 'error' })
      if (status.ok && status.headers.get('content-type')?.includes('application/json') &&
          (await status.json()).active === true) initial = 'ready'
    }
  } catch {
    initial = 'failed'
  }
  document.documentElement.dataset.theme = initialLight ? 'light' : 'dark'
  document.title = (complete ? 'Signed in' : failed ? 'Sign-in failed' : signup ? 'Sign up' : 'Log in') + ' · Sidenote'
  document.getElementById('boot-loader')?.remove()
}

export function Login() {
  const [light, setLight] = useState(initialLight)
  const [busy, setBusy] = useState<Provider | null>(null)
  const [notice, setNotice] = useState('')
  const complete = initial === 'complete'
  const failed = initial === 'failed'
  const desktop = initial === 'desktop'
  const ready = initial === 'ready'

  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark'
    const metaTheme = document.querySelector('meta[name="theme-color"]')
    if (metaTheme) {
      metaTheme.setAttribute('content', light ? '#f5f5f5' : '#1c1c1c')
    }
  }, [light])

  const title = complete ? 'You’re signed in' : failed ? 'Couldn’t finish signing in'
    : signup ? 'Create your Sidenote account' : 'Log in to Sidenote'
  const description = complete ? 'Return to Sidenote on this computer. You can close this tab.'
    : failed ? 'Cancel the pending request in Sidenote and choose Log in to try again.'
    : signup ? 'Choose a provider to create your account and connect the desktop app.'
    : 'Choose the provider you used to create your account.'

  async function submit(provider: Provider) {
    if (busy || initial !== 'ready') return
    setBusy(provider)
    setNotice('')
    try {
      const result = await post(provider + '/start', {})
      if (!result.url) throw new Error()
      location.replace(result.url)
    } catch (error) {
      const status = error instanceof Error ? error.message : ''
      setNotice(status === '429' ? 'Too many attempts. Wait a minute and try again.'
        : 'Could not start sign-in. Try the other provider or restart from the desktop app.')
      setBusy(null)
    }
  }

  return (
    <main className="account-page" data-theme={light ? 'light' : 'dark'}>
      <header className="account-topbar">
        <div className="account-topbar-inner">
          <div className="account-topbar-left">
            <a href="/" className="account-brand">
              <img src="/sidenote.svg" width="24" height="24" alt="" />
              <span>Sidenote</span>
            </a>
            <span className="account-topbar-divider" aria-hidden="true" />
            <span className="account-topbar-label">{signup ? 'Sign up' : 'Log in'}</span>
          </div>
          <div className="account-topbar-right">
            <button
              type="button"
              className="account-theme"
              onClick={() => setLight(!light)}
              aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'}
            >
              {light ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </header>

      <div className="account-shell">
        <section className="account-card" aria-labelledby="account-title">
          {complete || failed ? (
            <div className="account-result-state">
              <div className="account-state-icon" data-state={complete ? 'complete' : 'failed'} aria-hidden="true">
                {complete ? <Check size={18} strokeWidth={2.25} /> : <CircleAlert size={18} strokeWidth={2} />}
              </div>
              <h1 id="account-title">{title}</h1>
              <p className="account-subtitle">{description}</p>
              <div className="account-result-pill" data-state={complete ? 'complete' : 'failed'} role="status">
                <span className="account-dot" aria-hidden="true" />
                {complete ? 'Desktop connected' : 'Desktop connection incomplete'}
              </div>
            </div>
          ) : (
            <>
              <div className="account-head">
                <img src="/sidenote.svg" width="36" height="36" alt="" className="account-mark" />
                <h1 id="account-title">{title}</h1>
                <p className="account-subtitle">{description}</p>
                {ready && (
                  <p className="account-ready-pill" role="status">
                    <span className="account-dot" aria-hidden="true" />
                    Desktop request active
                  </p>
                )}
              </div>

              <fieldset className="account-providers" disabled={busy !== null || desktop} aria-label="Sign-in providers">
                {(['google', 'github'] as const).map(provider => {
                  const name = provider === 'google' ? 'Google' : 'GitHub'
                  const active = busy === provider
                  return (
                    <button
                      type="button"
                      key={provider}
                      className={`provider-btn provider-btn-${provider}`}
                      aria-busy={active || undefined}
                      onClick={() => void submit(provider)}
                    >
                      <span className="provider-icon" aria-hidden="true">
                        {active
                          ? <LoaderCircle size={17} className="motion-safe:animate-spin" />
                          : provider === 'google' ? <GoogleIcon /> : <GitHubIcon size={18} />}
                      </span>
                      <span>{signup ? 'Sign up with ' : 'Continue with '}{name}</span>
                    </button>
                  )
                })}
              </fieldset>

              <div
                className="account-hint"
                data-tone={notice ? 'error' : desktop ? 'muted' : 'safe'}
                role="status"
              >
                {notice ? <CircleAlert size={14} /> : desktop ? <Laptop size={14} /> : <ShieldCheck size={14} />}
                <span>
                  {notice || (desktop
                    ? 'Open Sidenote on this computer and select Log in to enable these options.'
                    : 'Only continue if you started this request in Sidenote on this computer.')}
                </span>
              </div>

              <footer className="account-switch">
                <span>{signup ? 'Already have an account?' : 'New to Sidenote?'}</span>
                <a
                  href={(signup ? '/login' : '/signup') + (light ? '?theme=light' : '')}
                  className="account-switch-link"
                >
                  {signup ? 'Log in' : 'Sign up'}
                </a>
              </footer>
            </>
          )}
        </section>

        <p className="account-footnote">
          Optional account · Your local workspace stays on this device.
        </p>
      </div>
    </main>
  )
}
