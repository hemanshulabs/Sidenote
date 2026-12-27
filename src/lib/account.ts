import { invoke, isTauri } from '@tauri-apps/api/core'
import { create } from 'zustand'

type Account = {
  email: string | null
  pending: 'login' | 'logout' | 'restore' | null
  retry: boolean
  message: string
}

const empty = { email: null, pending: null, retry: false, message: '' }
export const useAccount = create<Account>(() => empty)

const messages: Record<string, string> = {
  auth_not_configured: 'Sign-in is not configured in this build.',
  auth_timeout: 'Sign-in timed out. Try again.',
  auth_cancelled: '',
  auth_expired: 'The request expired. Try again.',
  browser_failed: 'Could not open your browser.',
  credential_unavailable: 'Unlock your system credential store and retry.',
  auth_local_only: 'Signed out locally. The server could not be reached.',
}

export async function accountAction(action: 'restore' | 'login' | 'logout', all = false) {
  if (useAccount.getState().pending) return
  if (!isTauri()) {
    if (action === 'login') useAccount.setState({ message: 'Open Sidenote Desktop to sign in.' })
    return
  }
  useAccount.setState({ pending: action, message: '' })
  try {
    const args = action === 'logout' ? { all }
      : action === 'login' ? { light: document.documentElement.dataset.theme === 'light' } : {}
    const email = await invoke<string | null>('auth_' + action, args)
    useAccount.setState({ ...empty, email: email || null })
  } catch (error) {
    const code = String(error)
    if (action === 'restore' && code === 'auth_not_configured') {
      useAccount.setState(empty)
      return
    }
    if (code === 'auth_local_only') useAccount.setState(empty)
    useAccount.setState({
      pending: null,
      retry: action === 'restore' || code === 'auth_busy',
      message: messages[code] ?? 'Could not reach sign-in. Please try again.',
    })
  }
}

export function cancelLogin() {
  void invoke('auth_cancel').catch(() => useAccount.setState({ message: 'Could not cancel sign-in.' }))
}

export function observeAccount() {
  if (!isTauri()) return
  void accountAction('restore')
  function renew() {
    const { email, retry } = useAccount.getState()
    if (email || retry) void accountAction('restore')
  }
  const timer = window.setInterval(renew, 60000)
  window.addEventListener('online', renew)
  window.addEventListener('focus', renew)
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('online', renew)
    window.removeEventListener('focus', renew)
  }
}
