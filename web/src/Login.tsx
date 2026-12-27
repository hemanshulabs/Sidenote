import { useState } from 'react'
import { ArrowRight, Check, ChevronRight, CircleAlert, Laptop, LoaderCircle, Moon, ShieldCheck, Sun } from 'lucide-react'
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
  const title = complete ? 'You’re signed in' : failed ? 'Couldn’t finish signing in'
    : signup ? 'Create your Sidenote account' : 'Log in to Sidenote'
  const description = complete ? 'Return to Sidenote on this computer. You can close this tab.'
    : failed ? 'Cancel the pending request in Sidenote and choose Log in to try again.'
    : signup ? 'Choose a provider to create your account and connect the desktop app.'
    : 'Choose the provider you used to create your account.'
  const step = complete ? 3 : busy ? 1 : 0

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

  return <main className="account-page" data-theme={light ? 'light' : 'dark'}>
    <section className="account-window" aria-labelledby="account-title">
      <header>
        <img src="/sidenote.svg" width="24" height="24" alt="" />
        <span>Sidenote</span><span className="account-divider" />
        <span className="account-muted">Desktop</span>
        <button type="button" className="account-theme" onClick={() => setLight(!light)}
          aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'}>
          {light ? <Moon size={15}/> : <Sun size={15}/>}
        </button>
      </header>

      <ol aria-label="Connection progress" className="account-steps">
        {['Account', 'Authorize', 'Desktop'].map((label, index) =>
          <li key={label} data-done={index < step} aria-current={index === step ? 'step' : undefined}>
            <span>{index < step ? <Check size={12} strokeWidth={2.5}/> : index + 1}</span>{label}
          </li>)}
      </ol>

      <div className="account-content">
        <h1 id="account-title">{title}</h1>
        <p className="account-muted">{description}</p>
        {complete || failed ? <div className="account-panel account-result" role="status">
          {complete ? <Check size={17}/> : <CircleAlert size={17}/>}
          {complete ? 'Desktop connected' : 'Desktop connection incomplete'}
        </div> : <>
          <fieldset className="account-panel" disabled={busy !== null || desktop} aria-label="Sign-in providers">
            {(['google', 'github'] as const).map(provider => {
              const name = provider === 'google' ? 'Google' : 'GitHub'
              return <button type="button" key={provider} onClick={() => void submit(provider)}>
                <span className="provider-mark">{provider === 'google' ? <GoogleIcon/> : <GitHubIcon size={21}/>}</span>
                {signup ? 'Sign up with ' : 'Continue with '}{name}
                {busy === provider ? <LoaderCircle size={15} className="motion-safe:animate-spin"/> : <ChevronRight size={15}/>}
              </button>
            })}
          </fieldset>
          <div className="account-hint" role="status">
            {notice ? <CircleAlert size={15}/> : desktop ? <Laptop size={15}/> : <ShieldCheck size={15}/>}
            <span>{notice || (desktop ? 'Open Sidenote on this computer and select Log in to enable these options.'
              : 'Only continue if you started this request in Sidenote on this computer.')}</span>
          </div>
        </>}
      </div>

      {!complete && !failed && <footer>
        <span className="account-muted">{signup ? 'Already have an account?' : 'New to Sidenote?'}</span>
        <a href={(signup ? '/login' : '/signup') + (light ? '?theme=light' : '')}>
          {signup ? 'Log in' : 'Sign up'}<ArrowRight size={13}/>
        </a>
      </footer>}
    </section>
  </main>
}
