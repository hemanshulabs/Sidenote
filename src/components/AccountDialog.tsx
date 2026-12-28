import * as Dialog from '@radix-ui/react-dialog'
import { isTauri } from '@tauri-apps/api/core'
import { ChevronRight, Download, LoaderCircle, LogOut, X } from 'lucide-react'
import { accountAction, useAccount } from '@/lib/account'
import { retrySetup, useModelSetup } from '@/features/meetings/modelSetup'
import { useSlots } from '@/features/meetings/useSlots'
import { AccountProfile, ThemeSwitch, type ThemeProps } from './AccountProfile'
import { Button } from './ui/button'

type AccountProps = ThemeProps & { onOpenModels: () => void }

export function AccountDialog({ onClose, ...props }: AccountProps & { onClose: () => void }) {
  return (
    <Dialog.Root open onOpenChange={next => { if (!next) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-backdrop fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content aria-describedby={undefined}
          className="modal-surface fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[12px] text-foreground">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3">
            <Dialog.Title className="text-[15px] font-medium tracking-tight">Account settings</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close"><X /></Button>
            </Dialog.Close>
          </div>
          <div className="workspace-scroll min-h-0 overflow-y-auto overscroll-contain p-5">
            <AccountOverview {...props} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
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

function AccountOverview({ theme, onToggleTheme, onOpenModels }: AccountProps) {
  const { email, pending, message } = useAccount()
  const { status, starting, error } = useModelSetup()
  const { slots } = useSlots()
  const desktop = isTauri()
  const loggingOut = pending === 'logout'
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

  return (
    <div className="space-y-6">
      <div className="section-tray">
        <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 p-4">
            <AccountProfile />

            {email ? <div className="flex flex-wrap items-center gap-2">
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
            </div> : <p className="text-xs text-muted-foreground">Open Sidenote Desktop to sign in.</p>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="text-[12px] font-medium text-foreground">Theme</span>
              <span className="text-[11.5px] text-muted-foreground">
                {theme === 'dark' ? 'Dark appearance' : 'Light appearance'}
              </span>
            </div>
            <ThemeSwitch theme={theme} onToggleTheme={onToggleTheme} />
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
