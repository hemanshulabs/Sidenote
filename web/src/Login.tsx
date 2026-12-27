import { useState } from 'react'
import { Check, Laptop, LoaderCircle } from 'lucide-react'

type Provider = 'google' | 'github'
type Stage = 'starting' | 'ready' | 'complete' | 'expired' | 'failed'

async function post(path: string, body: object) {
  const response = await fetch('/auth/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error',
  })
  if (!response.ok) throw new Error(String(response.status))
  return response.status === 204 ? {} : await response.json()
}

async function begin(): Promise<Stage> {
  const query = new URLSearchParams(location.search)
  const params = new URLSearchParams(location.hash.slice(1))
  history.replaceState(null, '', '/login')
  if (query.has('complete')) return 'complete'
  if (query.has('failed')) return 'failed'
  if (!params.has('challenge')) return 'expired'
  try {
    await post('start', { port: Number(params.get('port')), state: params.get('state'), challenge: params.get('challenge') })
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
export function Login() {
  const [busy, setBusy] = useState<Provider | null>(null)
  const [notice, setNotice] = useState('')

  async function submit(provider: Provider) {
    if (busy) return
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
        <h1 className="text-2xl font-semibold tracking-tight">Sign in to Sidenote</h1>
        <p className="mt-2 mb-6 text-sm leading-6 text-muted">Your first sign-in creates your Sidenote account. Use the same provider each time you return.</p>
        <fieldset disabled={busy !== null} className="grid gap-3">
          <button type="button" className={button + ' !bg-white !text-black'} onClick={() => void submit('google')}>
            {busy === 'google' && <LoaderCircle size={18} className="animate-spin"/>}
            Continue with Google
          </button>
          <button type="button" className={button} onClick={() => void submit('github')}>
            {busy === 'github' && <LoaderCircle size={18} className="animate-spin"/>}
            Continue with GitHub
          </button>
        </fieldset>
        <p className="mt-6 text-xs leading-5 text-muted">Only continue if you opened this page from Sidenote on this computer.</p>
        {notice && <p role="status" className="mt-5 text-sm leading-6">{notice}</p>}
      </>}
    </section>
  </main>
}
