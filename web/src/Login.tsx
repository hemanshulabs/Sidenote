import { useState, type FormEvent } from 'react'
import { Check, Laptop, LoaderCircle } from 'lucide-react'

type Mode = 'login' | 'signup' | 'reset'
type Stage = 'starting' | 'ready' | 'complete' | 'expired' | 'failed'

async function post(path: string, body: object) {
  const response = await fetch('/auth/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error',
  })
  if (!response.ok) throw new Error(String(response.status))
  return response.status === 204 ? {} : await response.json()
}

let google = false

async function begin(): Promise<Stage> {
  const query = new URLSearchParams(location.search)
  const params = new URLSearchParams(location.hash.slice(1))
  history.replaceState(null, '', '/login')
  if (query.has('complete')) return 'complete'
  if (query.has('failed')) return 'failed'
  if (!params.has('challenge')) return 'expired'
  try {
    const methods = await post('start', { port: Number(params.get('port')), state: params.get('state'), challenge: params.get('challenge') })
    google = methods.google === true
    return 'ready'
  } catch {
    return 'failed'
  }
}

// Run once even under React StrictMode. Do not retain the request in browser storage.
let initial: Stage = 'starting'
export async function prepareLogin() {
  initial = await begin()
  document.title = 'Sign in to Sidenote'
  document.getElementById('boot-loader')?.remove()
}

const button = 'surface-btn flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border-strong bg-muted-bg text-sm font-medium hover:brightness-125 disabled:opacity-60'
const input = 'mt-2 h-11 w-full rounded-lg border border-border-strong bg-workspace px-3 text-sm text-foreground outline-none focus:border-blue-500'
const titles = { login: 'Sign in to Sidenote', signup: 'Create your account', reset: 'Reset your password' }

export function Login() {
  const [mode, setMode] = useState<Mode>('login')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [email, setEmail] = useState('')
  function change(next: Mode) {
    setMode(next)
    setNotice('')
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      const form = event && new FormData(event.currentTarget)
      const result = form
        ? await post('email', { mode, email: email.trim(), password: form.get('password') })
        : await post('google/start', {})
      if (result.url) {
        location.replace(result.url)
        return
      }
      setMode('login')
      setNotice(result.status === 'verify'
        ? 'Check your inbox. Verify your email, then sign in here to connect the app.'
        : 'If the account exists, we sent a password reset link. Return here to sign in.')
    } catch (error) {
      const status = error instanceof Error ? error.message : ''
      setNotice(status === '429' ? 'Too many attempts. Wait a minute and try again.'
        : status === '401' ? 'Could not sign in. Check your details or restart login from the desktop app.'
        : 'Sign-in is unavailable. Try again from the desktop app.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="grid min-h-dvh place-items-center bg-workspace px-5 py-10 text-foreground">
    <section className="w-full max-w-[410px] rounded-2xl border border-border-strong bg-elevated p-7 sm:p-9">
      <div className="mb-8 flex items-center gap-2 font-semibold">
        <img src="/sidenote.svg" width="26" height="26" alt="" /> Sidenote
        <span className="ml-auto flex items-center gap-1.5 text-xs font-normal text-muted"><Laptop size={15}/> Desktop</span>
      </div>
      {initial !== 'ready' ? <>
        {initial === 'complete' && <Check className="mb-3 text-green-400" />}
        <h1 className="text-2xl font-semibold">{initial === 'complete' ? 'You’re signed in' : initial === 'failed' ? 'Couldn’t finish sign-in' : 'Start in Sidenote'}</h1>
        <p className="mt-3 text-sm leading-6 text-muted">{initial === 'complete' ? 'Return to the desktop app. You can close this tab.' : 'Open the desktop app, cancel any pending request and choose Log in to start a new session.'}</p>
      </> : <>
        <h1 className="text-2xl font-semibold tracking-tight">{titles[mode]}</h1>
        <p className="mt-2 mb-6 text-sm leading-6 text-muted">Only continue if you opened this page from Sidenote on this computer.</p>
        <fieldset disabled={busy}>
          {google && mode !== 'reset' && <>
            <button type="button" className={button} onClick={() => void submit()}>Continue with Google</button>
            <div className="my-5 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-border"/>or use email<span className="h-px flex-1 bg-border"/></div>
          </>}
          <form className="grid gap-4" onSubmit={submit}>
            <label className="text-sm">Email<input className={input} name="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254}/></label>
            {mode !== 'reset' && <label className="text-sm">Password
              <input key={mode} className={input} name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 12 : 1} maxLength={256}/>
              {mode === 'signup' && <span className="mt-1 block text-xs text-muted">Use at least 12 characters.</span>}
            </label>}
            <button className={button + ' !bg-blue-600 !text-white'} type="submit">
              {busy && <LoaderCircle size={16} className="animate-spin"/>}
              {mode === 'reset' ? 'Send reset link' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>
          <div className="mt-5 flex justify-between gap-3 text-xs text-muted">
            <button type="button" onClick={() => change(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? 'Create account' : 'Back to sign in'}</button>
            {mode === 'login' && <button type="button" onClick={() => change('reset')}>Forgot password?</button>}
          </div>
        </fieldset>
        {notice && <p role="status" className="mt-5 text-sm leading-6">{notice}</p>}
      </>}
    </section>
  </main>
}
