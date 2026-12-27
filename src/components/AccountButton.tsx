import { CircleUserRound, LoaderCircle, LogIn, X } from 'lucide-react'
import { useRef } from 'react'
import { accountAction, cancelLogin, useAccount } from '@/lib/account'
import { cn } from '@/lib/utils'
import { Tooltip } from './ui/tooltip'

export function AccountButton({ open }: { open: boolean }) {
  const { email, retry, pending, message } = useAccount()
  const dialog = useRef<HTMLDialogElement>(null)
  const waiting = pending === 'login'
  const loggingOut = pending === 'logout'
  const restoring = pending === 'restore'
  const label = waiting ? 'Cancel login'
    : email || (retry ? 'Retry sign-in' : 'Log in')
  const busy = loggingOut || restoring || waiting
  const Icon = busy ? LoaderCircle : email ? CircleUserRound : LogIn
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
      <button type="button" onClick={click} aria-label={waiting ? 'Cancel login' : loggingOut ? 'Signing out' : restoring ? 'Restoring session' : label}
        aria-busy={busy}
        disabled={pending !== null && !waiting}
        className={cn(
          'surface-btn flex h-8 items-center justify-center gap-1.5 overflow-hidden rounded-[7px] text-[12px] font-medium text-foreground',
          open ? 'w-full px-3' : 'w-8',
        )}>
        <Icon size={14} aria-hidden="true" className={cn('shrink-0', busy && 'motion-safe:animate-spin')} />
        {open && <span className="truncate whitespace-nowrap">{label}</span>}
      </button>
    </Tooltip>
    <dialog ref={dialog} aria-label="Sidenote account"
      className="modal-surface m-auto w-80 overflow-hidden rounded-[12px] p-0 text-sm text-foreground backdrop:bg-black/55">
      <form method="dialog" className="flex flex-col">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3 text-[13px] font-medium">
          <span>Sidenote account</span>
          <button aria-label="Close" className="grid size-6 place-items-center rounded-[6px] text-muted-foreground hover:bg-[var(--bg-hover)] hover:text-foreground"><X size={14}/></button>
        </div>
        <div className="space-y-1.5 px-4 py-3.5">
          <p className="break-all text-[12.5px] font-medium text-foreground">{email || 'Session unavailable'}</p>
          <p className="text-[11.5px] leading-4 text-muted-foreground">Signing out leaves this computer’s local workspace in place.</p>
        </div>
        <div className="grid gap-1.5 border-t border-[var(--border-subtle)] p-3">
          {retry && <button aria-busy={restoring} disabled={pending !== null} className="surface-btn inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] px-3 text-[12px] font-medium text-foreground" onClick={() => void accountAction('restore')}>{restoring && <LoaderCircle size={13} className="shrink-0 motion-safe:animate-spin" />}Retry connection</button>}
          <button aria-busy={loggingOut} disabled={pending !== null} className="surface-btn inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] px-3 text-[12px] font-medium text-[var(--destructive)]" onClick={() => void accountAction('logout')}>{loggingOut && <LoaderCircle size={13} className="shrink-0 motion-safe:animate-spin" />}Sign out</button>
          <button aria-busy={loggingOut} disabled={pending !== null} className="surface-btn inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] px-3 text-[12px] font-medium text-[var(--destructive)]" onClick={() => void accountAction('logout', true)}>{loggingOut && <LoaderCircle size={13} className="shrink-0 motion-safe:animate-spin" />}Sign out on all devices</button>
        </div>
      </form>
    </dialog>
  </>
}
