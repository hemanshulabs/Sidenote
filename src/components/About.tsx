import * as Dialog from '@radix-ui/react-dialog'
import { Channel, invoke, isTauri } from "@tauri-apps/api/core"
import { useAudio } from "@/features/audio/audio"
import { ArrowDownToLine, ArrowUpRight, CircleHelp, FileText, Headphones, LoaderCircle, LockKeyhole, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useState, useRef, useCallback } from 'react'
import { getRuntimeInfo } from '@/lib/runtime'
import { Button } from './ui/button'
import { NotificationsPopover } from './Popovers'
import { Tooltip } from './ui/tooltip'
import { BrandMark } from './BrandMark'

type UpdateInfo = { published?: string; latest: string; available: boolean; configured: boolean }

export function About() {
  const [open, setOpen] = useState(false)
  const [info, setInfo] = useState<UpdateInfo>()
  const [phase, setPhase] = useState<'idle' | 'checking' | 'failed' | 'installing' | 'retry'>('idle')
  const [percent, setPercent] = useState(0)
  const capturing = useAudio(state => state.phase !== 'idle')
  const installing = phase === 'installing'
  const checking = useRef(false)
  const check = useCallback(async () => {
    if (checking.current) return
    checking.current = true
    setPhase('checking')
    try {
      const result = await invoke<UpdateInfo>('check_update')
      if (!result?.latest) throw Error()
      setInfo(result)
      setPhase('idle')
    } catch { setPhase('failed') } finally { checking.current = false }
  }, [])
  useEffect(() => {
    if (!isTauri() || installing) return
    const initial = info ? undefined : window.setTimeout(() => void check(), 1500)
    const interval = window.setInterval(() => void check(), 6 * 60 * 60 * 1000)
    return () => { clearTimeout(initial); clearInterval(interval) }
  }, [check, installing, info])
  async function install() {
    if (!info?.available || capturing || installing) return
    setPercent(0)
    setPhase('installing')
    const progress = new Channel<number>()
    progress.onmessage = setPercent
    try { await invoke('install_update', { version: info.latest, progress }) }
    catch { setPhase('retry') }
  }
  const [runtime, setRuntime] = useState('Checking version…')
  useEffect(() => {
    getRuntimeInfo()
      .then((info) => setRuntime(info ? `${info.platform === 'windows' ? 'Windows' : info.platform} · v${info.version}` : 'Browser preview'))
      .catch(() => setRuntime('Version unavailable'))
  }, [])
  return (
    <Dialog.Root open={open} onOpenChange={value => { if (!installing) setOpen(value) }}>
      <NotificationsPopover release={info} runtime={runtime} phase={phase} refresh={check} review={() => setOpen(true)} />
      {info?.available && <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><ArrowDownToLine />Update to v{info.latest}</Button>}
      <Tooltip label="About Sidenote" side="bottom">
        <Dialog.Trigger asChild>
          <Button variant="ghost" size="icon" aria-label="About Sidenote">
            <CircleHelp />
          </Button>
        </Dialog.Trigger>
      </Tooltip>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-backdrop fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content className="modal-surface fixed left-1/2 top-1/2 z-50 flex max-h-[90dvh] w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[12px]">
          <div className="flex items-start gap-3 border-b border-[var(--border-subtle)] px-5 py-4 pr-12">
            <BrandMark size={34} className="mt-0.5" />
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[16px] font-medium leading-6 tracking-[-0.018em] text-foreground">
                <span className="sr-only">About </span>Sidenote
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[12px] text-muted-foreground">
                Published by hemanshulabs · <span className="tabular-nums">{runtime}</span>
              </Dialog.Description>
            </div>
          </div>

          <div className="workspace-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div className="app-card-nested overflow-hidden">
              <div className="border-b border-[var(--border-subtle)] px-3.5 py-2 text-[11px] font-medium text-muted-foreground">In this build</div>
              <ul className="divide-y divide-[var(--border-subtle)] bg-card">
                {[
                  {
                    icon: Headphones,
                    title: 'Speech detection',
                    detail: 'Selected app audio only, mic stays off',
                  },
                  {
                    icon: FileText,
                    title: 'Brief-backed answers',
                    detail: 'Local matching and AI, optional Groq',
                  },
                  {
                    icon: SlidersHorizontal,
                    title: 'Overlay controls',
                    detail: 'Custom fonts, colors, and hotkeys',
                  },
                  {
                    icon: LockKeyhole,
                    title: 'Local storage',
                    detail: isTauri()
                      ? 'Protected on this device; audio stays session-only'
                      : 'Session-only here; clears on reload',
                  },
                ].map(({ icon: Icon, title, detail }) => (
                  <li key={title} className="flex items-start gap-2.5 px-3.5 py-2.5">
                    <Icon size={13} strokeWidth={1.7} aria-hidden="true" className="mt-[2px] shrink-0 text-muted-foreground" />
                    <div className="min-w-0 leading-[17px]">
                      <p className="text-[12px] font-medium text-foreground">{title}</p>
                      <p className="text-[11.5px] text-muted-foreground">{detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {isTauri() && (
              <div className="space-y-2.5 text-[12px]">
                <p role="status" className="text-[12px] text-muted-foreground">
                  {installing ? (percent === 100 ? 'Installing and restarting...' : `Downloading update... ${percent}%`)
                    : phase === 'checking' ? 'Checking for updates...'
                    : phase === 'failed' ? 'Unable to check for updates. Try again later.'
                    : phase === 'retry' ? 'Update failed. Your current version is unchanged.'
                    : info?.available ? 'Version ' + info.latest + ' is available.'
                    : info ? 'Your app is up to date.' : 'Updates are checked automatically.'}
                </p>
                {installing ? (
                  <div
                    role="progressbar"
                    aria-label="Download progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    className="h-[3px] w-full overflow-hidden rounded-full bg-secondary"
                  >
                    <div
                      className="h-full origin-left bg-[var(--accent-toggle)] transition-transform duration-200 motion-reduce:transition-none"
                      style={{ transform: `scaleX(${Math.max(4, Math.min(100, percent)) / 100})` }}
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {info?.available && (info.configured ? (
                      <>
                        <Button disabled={capturing || phase === 'checking'} onClick={() => void install()}>
                          Update and restart
                        </Button>
                        <span className="w-full text-[11px] text-muted-foreground">
                          {capturing ? 'Stop audio capture before updating.' : 'Sidenote will close and restart after installation.'}
                        </span>
                      </>
                    ) : (
                      <p className="w-full text-[11.5px] text-muted-foreground">In-app installation is unavailable in this build.</p>
                    ))}
                    <Button variant="secondary" size="sm" aria-busy={phase === 'checking'} disabled={phase === 'checking'} onClick={() => void check()}>
                      {phase === 'checking' && <LoaderCircle className="motion-safe:animate-spin" />}
                      Check for updates
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3 text-[11.5px] text-muted-foreground">
            <span>Interview assistant for permitted sessions</span>
            <a
              href="https://github.com/sponsors/hemanshulabs"
              target="_blank"
              rel="noopener noreferrer"
              onClick={event => {
                if (!isTauri()) return
                event.preventDefault()
                void invoke('open_sponsor').catch(() => {})
              }}
              className="inline-flex items-center gap-1 font-medium text-foreground/85 transition-colors hover:text-foreground"
            >
              Sponsor hemanshulabs <ArrowUpRight size={12} />
            </a>
          </div>

          <Dialog.Close asChild>
            <Button disabled={installing} className="absolute right-3 top-3.5" variant="ghost" size="icon" aria-label="Close">
              <X />
            </Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
