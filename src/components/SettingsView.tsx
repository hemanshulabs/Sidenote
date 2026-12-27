import { isTauri } from '@tauri-apps/api/core'
import {
  ChevronRight,
  CircleUserRound,
  Download,
  LoaderCircle,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  Sun,
  UserRound,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from './ui/button'
import { Preferences } from '@/features/meetings/Preferences'
import { retrySetup, useModelSetup } from '@/features/meetings/modelSetup'
import { useSlots } from '@/features/meetings/useSlots'
import { accountAction, cancelLogin, useAccount } from '@/lib/account'

export type SettingsTab = 'account' | 'preferences' | 'shortcuts'

const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Settings2 }> = [
  { id: 'account', label: 'Account', icon: CircleUserRound },
  { id: 'preferences', label: 'Preferences', icon: Settings2 },
  { id: 'shortcuts', label: 'Shortcuts', icon: SlidersHorizontal },
]

function emailDisplayName(email: string) {
  const local = email.split('@')[0]?.trim() || 'Account'
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function emailInitials(email: string) {
  const parts = (email.split('@')[0] || '')
    .split(/[._-]+/)
    .filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return (email.slice(0, 2) || 'SN').toUpperCase()
}

function MeterRow({
  label,
  valueLabel,
  ratio,
  accent = 'default',
}: {
  label: string
  valueLabel: string
  ratio: number
  accent?: 'default' | 'ready'
}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0))
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-[12px]">
        <span className="font-medium text-foreground">{label}</span>
        <span className="shrink-0 tabular-nums text-[11.5px] text-muted-foreground">{valueLabel}</span>
      </div>
      <div className="h-[5px] w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full origin-left rounded-full transition-transform duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
          style={{
            transform: `scaleX(${clamped})`,
            backgroundColor: accent === 'ready' ? 'var(--ready)' : 'var(--accent-toggle)',
          }}
        />
      </div>
    </div>
  )
}

function AccountOverview({
  theme,
  onToggleTheme,
  onOpenModels,
}: {
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onOpenModels: () => void
}) {
  const { email, retry, pending, message } = useAccount()
  const { status, starting, error } = useModelSetup()
  const { slots } = useSlots()
  const desktop = isTauri()
  const waiting = pending === 'login'
  const loggingOut = pending === 'logout'
  const restoring = pending === 'restore'
  const modelBusy = starting || Boolean(status?.running)
  const speechReady = Boolean(status?.speech)
  const answersReady = Boolean(status?.answers)
  const readyCount = Number(speechReady) + Number(answersReady)
  const allReady = speechReady && answersReady
  const rawProgress = status?.running && status.progress !== null
    ? Math.max(0, Math.min(100, status.progress))
    : null

  const speechLabel = !desktop ? 'Desktop only'
    : speechReady ? 'Installed'
    : modelBusy && rawProgress !== null ? `${rawProgress}%`
    : modelBusy ? 'Installing'
    : error ? 'Unavailable'
    : 'Pending'
  const speechRatio = !desktop ? 0
    : speechReady ? 1
    : rawProgress !== null ? rawProgress / 100
    : 0

  const answersLabel = !desktop ? 'Desktop only'
    : answersReady ? 'Installed'
    : modelBusy && rawProgress !== null ? `${rawProgress}%`
    : modelBusy ? 'Installing'
    : error ? 'Unavailable'
    : 'Pending'
  const answersRatio = !desktop ? 0
    : answersReady ? 1
    : rawProgress !== null ? rawProgress / 100
    : 0

  const packageLabel = !desktop ? 'Desktop only'
    : allReady ? '100%'
    : rawProgress !== null ? `${rawProgress}%`
    : modelBusy ? 'In progress'
    : '0%'
  const packageRatio = !desktop ? 0
    : allReady ? 1
    : rawProgress !== null ? rawProgress / 100
    : 0

  const keysLabel = desktop ? `${slots.length} / 5` : 'Desktop only'
  const keysRatio = desktop ? slots.length / 5 : 0

  if (!email) {
    return (
      <div className="section-tray">
        <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="grid size-11 place-items-center rounded-[10px] border border-[var(--border-strong)] bg-card-nested text-muted-foreground">
              <UserRound size={19} />
            </div>
            <h3 className="mt-4 text-[16px] font-medium tracking-[-0.015em] text-foreground">
              Not logged in
            </h3>
            <p className="mt-1.5 max-w-sm text-[12px] leading-5 text-muted-foreground">
              Sign in with your Sidenote account to view account details and model status here.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {waiting ? (
                <>
                  <Button size="sm" disabled aria-busy aria-label="Signing in">
                    <LoaderCircle className="motion-safe:animate-spin" />
                    Log in
                  </Button>
                  <Button variant="secondary" size="sm" onClick={cancelLogin}>
                    <X />
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  {retry && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pending !== null}
                      aria-busy={restoring}
                      onClick={() => void accountAction('restore')}
                    >
                      {restoring ? <LoaderCircle className="motion-safe:animate-spin" /> : <RefreshCw />}
                      Retry connection
                    </Button>
                  )}
                  <Button
                    size="sm"
                    disabled={pending !== null}
                    onClick={() => void accountAction('login')}
                  >
                    <LogIn />
                    Log in
                  </Button>
                </>
              )}
            </div>
            {(message || waiting) && (
              <p role="status" className="mt-3 text-[11.5px] text-muted-foreground">
                {message || 'Finish signing in in your browser.'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="text-[12px] font-medium text-foreground">Theme</span>
              <span className="text-[11.5px] text-muted-foreground">
                {theme === 'dark' ? 'Dark appearance' : 'Light appearance'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Sun size={14} className={theme === 'light' ? 'text-foreground' : 'text-muted-foreground/70'} />
              <button
                type="button"
                role="switch"
                aria-checked={theme === 'dark'}
                aria-label="Toggle dark theme"
                onClick={onToggleTheme}
                className="theme-pill-switch"
              >
                <span className="theme-pill-thumb" />
              </button>
              <Moon size={14} className={theme === 'dark' ? 'text-foreground' : 'text-muted-foreground/70'} />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="section-tray">
        <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-[9px] border border-[var(--border-strong)] bg-card-nested text-[13px] font-semibold text-foreground">
                {emailInitials(email)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-medium text-foreground">
                  {emailDisplayName(email)}
                </p>
                <p className="truncate text-[12px] text-muted-foreground">
                  {email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pending !== null}
                aria-busy={loggingOut}
                aria-label={loggingOut ? 'Signing out' : 'Sign out'}
                className="text-[var(--destructive)] hover:text-[var(--destructive)]"
                onClick={() => void accountAction('logout')}
              >
                {loggingOut ? <LoaderCircle className="motion-safe:animate-spin" /> : <LogOut />}
                Sign out
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending !== null}
                aria-busy={loggingOut}
                aria-label={loggingOut ? 'Signing out on all devices' : 'Sign out on all devices'}
                onClick={() => void accountAction('logout', true)}
              >
                {loggingOut && <LoaderCircle className="motion-safe:animate-spin" />}
                All devices
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="text-[12px] font-medium text-foreground">Theme</span>
              <span className="text-[11.5px] text-muted-foreground">
                {theme === 'dark' ? 'Dark appearance' : 'Light appearance'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Sun size={14} className={theme === 'light' ? 'text-foreground' : 'text-muted-foreground/70'} />
              <button
                type="button"
                role="switch"
                aria-checked={theme === 'dark'}
                aria-label="Toggle dark theme"
                onClick={onToggleTheme}
                className="theme-pill-switch"
              >
                <span className="theme-pill-thumb" />
              </button>
              <Moon size={14} className={theme === 'dark' ? 'text-foreground' : 'text-muted-foreground/70'} />
            </div>
          </div>

          {message && (
            <div className="bg-card-nested px-4 py-2.5">
              <p role="status" className="text-[11.5px] text-muted-foreground">
                {message}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-2.5">
          <div>
            <h3 className="text-[19px] font-medium tracking-[-0.02em] text-foreground">Model information</h3>
            <p className="mt-1 max-w-2xl text-[12px] leading-5 text-muted-foreground">
              Local speech recognition and answer drafting run directly on this device. Optional Groq API keys stay in Windows Credential Manager.
            </p>
          </div>
          {desktop && !allReady && (
            <div>
              <Button
                size="sm"
                disabled={modelBusy}
                aria-busy={modelBusy}
                aria-label={modelBusy ? 'Installing local models' : error ? 'Retry setup' : 'Install models'}
                onClick={() => void retrySetup()}
              >
                {modelBusy ? <LoaderCircle className="motion-safe:animate-spin" /> : <Download />}
                {error ? 'Retry setup' : 'Install models'}
              </Button>
            </div>
          )}
        </div>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.75fr)_minmax(240px,1fr)]">
          <div className="section-tray">
            <div className="section-head">
              <span>Local runtime</span>
              <span className="text-[11px] font-medium text-muted-foreground">
                {desktop ? 'On this device' : 'Browser preview'}
              </span>
            </div>
            <div className="section-body overflow-hidden">
              <div className="grid gap-x-7 gap-y-5 p-4 sm:grid-cols-2">
                <MeterRow
                  label="Speech recognition"
                  valueLabel={speechLabel}
                  ratio={speechRatio}
                  accent={speechReady ? 'ready' : 'default'}
                />
                <MeterRow
                  label="Local answer model"
                  valueLabel={answersLabel}
                  ratio={answersRatio}
                  accent={answersReady ? 'ready' : 'default'}
                />
                <MeterRow
                  label="Groq API keys"
                  valueLabel={keysLabel}
                  ratio={keysRatio}
                />
                <MeterRow
                  label="Setup progress"
                  valueLabel={packageLabel}
                  ratio={packageRatio}
                  accent={allReady ? 'ready' : 'default'}
                />
              </div>
              <div className="border-t border-[var(--border-subtle)] px-4 py-2.5 text-[11px] text-muted-foreground">
                Whisper.cpp (English tiny) · Silero VAD · Qwen 2.5 0.5B Instruct
              </div>
            </div>
          </div>

          <div className="section-tray flex flex-col">
            <div className="section-head">
              <span>Model status</span>
            </div>
            <div className="section-body flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 p-4">
                <p className="stat-value text-[26px] leading-none text-foreground">
                  {desktop ? `${readyCount} / 2` : 'Local'}
                </p>
                <p className="mt-2.5 text-[11.5px] leading-5 text-muted-foreground">
                  {!desktop
                    ? 'Open Sidenote Desktop to inspect installed local models and saved Groq keys.'
                    : allReady
                      ? `Both local models are ready. ${slots.length} optional Groq ${slots.length === 1 ? 'key is' : 'keys are'} saved on this device.`
                      : 'Install both local models for offline transcription and draft answers.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenModels}
                className="flex w-full items-center justify-between border-t border-[var(--border-subtle)] px-4 py-2.5 text-left text-[12px] font-medium text-foreground transition-colors hover:bg-[var(--bg-hover)]"
              >
                <span>Manage keys &amp; models</span>
                <ChevronRight size={14} className="text-muted-foreground" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SettingsView({
  tab,
  onTabChange,
  theme,
  onToggleTheme,
}: {
  tab: SettingsTab
  onTabChange: (tab: SettingsTab) => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Partial<Record<SettingsTab, HTMLButtonElement | null>>>({})
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  const measureThumb = useCallback(() => {
    const track = trackRef.current
    const active = buttonRefs.current[tab]
    if (!track || !active) return
    const left = active.offsetLeft
    const width = active.offsetWidth
    setThumb(prev =>
      prev.left === left && prev.width === width && prev.ready
        ? prev
        : { left, width, ready: true },
    )
  }, [tab])

  useLayoutEffect(() => {
    measureThumb()
  }, [measureThumb])

  useEffect(() => {
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measureThumb)
    observer.observe(track)
    window.addEventListener('resize', measureThumb)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measureThumb)
    }
  }, [measureThumb])

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex(item => item.id === tab)
    if (index < 0) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      const next = tabs[(index + 1) % tabs.length]
      onTabChange(next.id)
      buttonRefs.current[next.id]?.focus()
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      const prev = tabs[(index - 1 + tabs.length) % tabs.length]
      onTabChange(prev.id)
      buttonRefs.current[prev.id]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      onTabChange(tabs[0].id)
      buttonRefs.current[tabs[0].id]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      const last = tabs[tabs.length - 1]
      onTabChange(last.id)
      buttonRefs.current[last.id]?.focus()
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-4">
        <div>
          <h2 className="text-[23px] font-medium tracking-[-0.02em] text-foreground">Settings</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Manage overlay preferences, models, keyboard shortcuts and your account.
          </p>
        </div>

        <div
          ref={trackRef}
          role="tablist"
          aria-label="Settings sections"
          onKeyDown={handleKeyDown}
          className="settings-tab-track"
        >
          <span
            aria-hidden="true"
            className="settings-tab-thumb"
            style={{
              transform: `translateX(${thumb.left}px)`,
              width: thumb.width,
              opacity: thumb.ready ? 1 : 0,
            }}
          />
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                ref={el => {
                  buttonRefs.current[id] = el
                }}
                type="button"
                role="tab"
                id={`settings-tab-${id}`}
                aria-selected={active}
                aria-controls={`settings-panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => onTabChange(id)}
                className="settings-tab-btn"
              >
                <Icon size={14} className={active ? 'text-foreground' : undefined} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div
        key={tab}
        role="tabpanel"
        id={`settings-panel-${tab}`}
        aria-labelledby={`settings-tab-${tab}`}
        className="meeting-results"
      >
        {tab === 'preferences' && <Preferences embedded />}

        {tab === 'shortcuts' && (
          <div className="space-y-4">
            <p className="text-[12px] text-muted-foreground">
              On Windows, you can use the overlay shortcuts while you’re in another app. For other shortcuts, switch to Sidenote.
            </p>
            <div className="section-tray">
              <div className="section-head">
                <span>Shortcuts</span>
                <span className="tabular-nums">9</span>
              </div>
              <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
                {[
                  ['Ctrl + Shift + F8', 'Switch to the overlay'],
                  ['Ctrl + Shift + F9', 'Hide or show the overlay content'],
                  ['Ctrl + Shift + F10 / F11', 'Scroll the overlay up or down'],
                  ['Ctrl + B', 'Toggle sidebar'],
                  ['Ctrl + F', 'Search meetings'],
                  ['Ctrl + 1 / 2 / 3', 'Switch between Meetings, Audio sources and Settings'],
                  ['Ctrl + 4 / 5', 'Jump to Account or Preferences inside Settings'],
                  ['Tab / Shift + Tab', 'Move between controls'],
                  ['Escape', 'Dismiss a dialog, cancel an edit or hide the overlay'],
                ].map(([keys, desc]) => (
                  <div key={keys} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[var(--bg-hover)]">
                    <span className="text-[12px] text-foreground/90">{desc}</span>
                    <kbd className="rounded-[5px] border border-[var(--border-strong)] bg-secondary px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground">{keys}</kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'account' && (
          <AccountOverview
            theme={theme}
            onToggleTheme={onToggleTheme}
            onOpenModels={() => {
              onTabChange('preferences')
              window.requestAnimationFrame(() => {
                document.getElementById('models-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              })
            }}
          />
        )}
      </div>
    </section>
  )
}
