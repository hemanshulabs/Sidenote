import { CircleUserRound, LogIn, X } from 'lucide-react'
import { useRef } from 'react'
import { accountAction, cancelLogin, useAccount } from '@/lib/account'
import { cn } from '@/lib/utils'
import { Tooltip } from './ui/tooltip'

export function AccountButton({ open }: { open: boolean }) {
  const { email, retry, pending, message } = useAccount()
  const dialog = useRef<HTMLDialogElement>(null)
  const waiting = pending === 'login'
  const label = waiting ? 'Cancel login' : pending === 'logout' ? 'Signing out…'
    : email || (retry ? 'Retry sign-in' : 'Log in')
  const Icon = waiting ? X : email ? CircleUserRound : LogIn
  function click() {
    if (waiting) cancelLogin()
    else if (email || retry) dialog.current?.showModal()
    else void accountAction('login')
  }

  return <>
    {(message || waiting) && <p role="status" className={cn('text-center text-xs text-muted-foreground', !open && 'sr-only')}>
      {message || 'Finish signing in in your browser.'}
    </p>}
    <Tooltip label={message || label} side="right" disabled={open} fullWidth>
      <button type="button" onClick={click} aria-label={label}
        disabled={pending !== null && !waiting}
        className={cn(
          'surface-btn flex h-8 items-center justify-center gap-1.5 overflow-hidden rounded-[6px] text-[12px] font-medium text-foreground hover:bg-[var(--bg-secondary-hover)]',
          open ? 'w-full px-3' : 'w-8',
        )}>
        <Icon size={14} aria-hidden="true" className="shrink-0" />
        {open && <span className="truncate whitespace-nowrap">{label}</span>}
      </button>
    </Tooltip>
    <dialog ref={dialog} aria-label="Sidenote account"
      className="m-auto w-80 rounded-xl border border-border bg-[var(--bg-workspace)] p-5 text-sm text-foreground backdrop:bg-black/50">
      <form method="dialog" className="grid gap-3">
        <div className="flex items-center justify-between font-semibold">Sidenote account<button aria-label="Close"><X size={16}/></button></div>
        <p className="break-all">{email || 'Session unavailable'}</p>
        <p className="text-xs text-muted-foreground">Signing out leaves this computer’s local workspace in place.</p>
        {retry && <button className="surface-btn rounded-md p-2" onClick={() => void accountAction('restore')}>Retry connection</button>}
        <button className="surface-btn rounded-md p-2" onClick={() => void accountAction('logout')}>Sign out</button>
        <button className="surface-btn rounded-md p-2" onClick={() => void accountAction('logout', true)}>Sign out on all devices</button>
      </form>
    </dialog>
  </>
}
