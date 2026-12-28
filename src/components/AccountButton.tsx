import * as Dialog from '@radix-ui/react-dialog'
import { ChevronsUpDown, LoaderCircle, LogOut, MessageSquareText, Sparkles, UserRound } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { accountAction, useAccount } from '@/lib/account'
import { cn } from '@/lib/utils'
import { AccountProfile, ThemeSwitch, type ThemeProps } from './AccountProfile'
import { Tooltip } from './ui/tooltip'

type Props = ThemeProps & {
  open: boolean
  onSettings: () => void
  onFeedback: () => void
  onWhatsNew: () => void
}

const row = 'flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[13px] font-medium tracking-[-0.015em] transition-colors hover:bg-[var(--bg-hover)] focus-visible:bg-[var(--bg-hover)] disabled:opacity-60'

export function AccountButton({ open, theme, onToggleTheme, onSettings, onFeedback, onWhatsNew }: Props) {
  const { email, pending, message } = useAccount()
  const [visible, setVisible] = useState(false)
  const anchor = useRef<HTMLButtonElement>(null)

  // The portal can mount after the trigger opens. Position the actual panel before paint.
  const attachPanel = useCallback((panel: HTMLDivElement | null) => {
    const button = anchor.current
    if (!panel || !button) return
    const position = () => {
      const rect = button.getBoundingClientRect()
      const { offsetWidth, offsetHeight } = panel
      const left = rect.right + 14
      panel.style.left = Math.min(left, innerWidth - offsetWidth - 8) + 'px'
      panel.style.top = Math.max(8, Math.min(rect.bottom - offsetHeight, innerHeight - offsetHeight - 8)) + 'px'
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(button)
    observer.observe(panel)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [])

  const label = email || 'Account'

  return (
    <Dialog.Root modal={false} open={visible} onOpenChange={setVisible}>
      <Tooltip label={label} side="right" disabled={open || visible} fullWidth>
        <Dialog.Trigger asChild>
          <button ref={anchor} type="button" aria-label={label}
            className={cn(
              'flex items-center justify-between gap-2 rounded-[9px] transition-colors hover:bg-[var(--bg-hover)] data-[state=open]:bg-secondary',
              open ? 'w-full px-1.5 py-2' : 'size-8 justify-center data-[state=open]:ring-1 data-[state=open]:ring-foreground',
            )}>
            <AccountProfile compact avatarOnly={!open} />
            {open && <ChevronsUpDown size={14} className="shrink-0 text-muted-foreground" />}
          </button>
        </Dialog.Trigger>
      </Tooltip>
      <Dialog.Portal>
        <Dialog.Content ref={attachPanel} aria-describedby={undefined}
          style={{ transformOrigin: 'bottom left' }}
          className="popover-surface fixed z-50 w-[min(268px,calc(100vw-16px))] rounded-[14px] p-[3px] text-foreground">
          <Dialog.Title className="sr-only">Sidenote account</Dialog.Title>
          <div className="max-h-[calc(100dvh-26px)] divide-y divide-[var(--border-strong)] overflow-y-auto rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-1.5">
            <div className="px-2 py-3"><AccountProfile /></div>
            <div className="py-1">
              {([
                [UserRound, 'Account settings', onSettings],
                [MessageSquareText, 'Feedback', onFeedback],
                [Sparkles, 'What’s new', onWhatsNew],
              ] as const).map(([Icon, label, action]) =>
                <button type="button" key={label} className={row} onClick={() => { setVisible(false); action() }}>
                  <Icon size={15} className="text-muted-foreground" />{label}
                </button>)}
            </div>
            <div className="flex items-center justify-between px-2 py-2 text-[12px] font-medium">
              Theme <ThemeSwitch theme={theme} onToggleTheme={onToggleTheme} />
            </div>
            {email && <div className="py-1">
              {message && <p role="status" className="px-2 py-1 text-xs text-muted-foreground">{message}</p>}
              <button type="button" className={cn(row, 'text-[var(--destructive)]')} disabled={pending !== null}
                aria-busy={pending === 'logout'} onClick={() => void accountAction('logout')}>
                {pending === 'logout' ? <LoaderCircle size={15} className="motion-safe:animate-spin" /> : <LogOut size={15} />}
                Sign out
              </button>
            </div>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
