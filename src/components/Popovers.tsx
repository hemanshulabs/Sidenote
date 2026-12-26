import { invoke, isTauri } from '@tauri-apps/api/core'
import { openReleaseNotes } from '../lib/releaseNotes'
import { ArrowUpRight, Bell, FileText, Heart, Megaphone, MessageSquareText, PackageCheck, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { APP_VERSION, getRuntimeInfo } from '@/lib/runtime'
import { cn } from '@/lib/utils'
import { RELEASE_HIGHLIGHTS } from '@/lib/whatsNew'
import { Button } from './ui/button'
import { Tooltip } from './ui/tooltip'

function usePopover(initial = false) {
  const [open, setOpen] = useState(initial)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return { open, setOpen, containerRef }
}

export function SponsorButton() {
  const [failed, setFailed] = useState(false)
  const url = 'https://github.com/sponsors/hemanshulabs'
  return (
    <div className="relative">
      <a href={url} target="_blank" rel="noopener noreferrer"
        className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground focus-visible:outline-primary"
        onClick={event => {
          if (!isTauri()) return
          event.preventDefault()
          setFailed(false)
          void invoke('open_sponsor').catch(() => setFailed(true))
        }}
        onBlur={() => setFailed(false)}>
        <Heart aria-hidden="true" size={14} />
        Sponsor
      </a>
      {failed && <p role="alert" className="popover-surface absolute right-0 top-9 z-50 w-72 select-text rounded-lg p-3 text-xs">Open {url} in your browser.</p>}
    </div>
  )
}

export function FeedbackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground focus-visible:outline-primary"
    >
      <MessageSquareText aria-hidden="true" size={14} />
      <span>Feedback</span>
    </button>
  )
}

export function WhatsNewButton({
  onOpenHighlights,
  onOpenShortcuts,
}: {
  onOpenHighlights: (slide: number) => void
  onOpenShortcuts: () => void
}) {
  const { open, setOpen, containerRef } = usePopover()
  const [activeTip, setActiveTip] = useState(0)
  const [appVersion, setAppVersion] = useState(APP_VERSION)
  const [updateInfo, setUpdateInfo] = useState<{ latest: string; available: boolean } | null>(null)
  const [checkingUpdates, setCheckingUpdates] = useState(false)

  useEffect(() => {
    let active = true
    void getRuntimeInfo().then(info => {
      if (active && info?.version) setAppVersion(info.version)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  function refreshUpdateInfo() {
    if (!isTauri() || updateInfo || checkingUpdates) return
    setCheckingUpdates(true)
    void invoke<{ latest: string; available: boolean }>('check_update')
      .then(result => {
        if (result?.latest) setUpdateInfo({ latest: result.latest, available: result.available })
      })
      .catch(() => {})
      .finally(() => setCheckingUpdates(false))
  }

  function openChangelog(version = appVersion) {
    const clean = version.replace(/^v/, '')
    if (isTauri()) {
      void invoke('open_release', { version: clean }).catch(() => {})
      return
    }
    window.open(`https://github.com/hemanshulabs/sidenote/releases/tag/v${clean}`, '_blank', 'noopener,noreferrer')
  }

  const tips: Array<{ id: string; title: string; subtitle: string; action: () => void }> =
    RELEASE_HIGHLIGHTS.map((item, idx) => {
      if (item.id === 'updates') {
        return {
          id: item.id,
          title: updateInfo?.available ? `Update to v${updateInfo.latest}` : item.title,
          subtitle: updateInfo?.available
            ? `v${updateInfo.latest} available · View notes`
            : checkingUpdates
              ? 'Checking for updates…'
              : updateInfo
                ? `Up to date · v${appVersion}`
                : item.summary,
          action: () => {
            if (updateInfo?.available) openChangelog(updateInfo.latest)
            else onOpenHighlights(idx)
          },
        }
      }
      return {
        id: item.id,
        title: item.title,
        subtitle: item.summary,
        action: () => onOpenHighlights(idx),
      }
    })

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(prev => {
            const next = !prev
            if (next) refreshUpdateInfo()
            return next
          })
        }}
        className={cn(
          'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 text-xs font-medium transition-colors focus-visible:outline-primary',
          open
            ? 'bg-secondary text-foreground'
            : 'text-muted-foreground hover:bg-[var(--bg-hover)] hover:text-foreground',
        )}
      >
        <Megaphone aria-hidden="true" size={14} />
        <span>What’s new</span>
        {updateInfo?.available && (
          <span aria-hidden="true" className="size-[5px] shrink-0 rounded-full bg-[var(--accent-dot)]" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="What's new"
          style={{ transformOrigin: 'top right' }}
          className="popover-surface fixed right-3 top-11 z-50 w-[min(92vw,280px)] rounded-[10px] p-1.5 md:absolute md:right-0 md:top-9"
        >
          <div className="max-h-[min(56vh,340px)] space-y-0.5 overflow-y-auto overscroll-contain">
            {tips.map((tip, index) => (
              <button
                key={tip.id}
                type="button"
                onMouseEnter={() => setActiveTip(index)}
                onClick={() => {
                  setOpen(false)
                  tip.action()
                }}
                className={cn(
                  'flex w-full items-start gap-2 rounded-[6px] px-2.5 py-2 text-left transition-colors',
                  activeTip === index
                    ? 'bg-[var(--accent-blue)] text-white'
                    : 'text-foreground hover:bg-secondary',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-[5px] size-1.5 shrink-0 rounded-full',
                    activeTip === index ? 'bg-white' : 'bg-muted-foreground/75',
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-medium leading-[16px]">{tip.title}</span>
                  <span
                    className={cn(
                      'mt-0.5 block text-[11px] leading-[15px]',
                      activeTip === index ? 'text-white/85' : 'text-muted-foreground',
                    )}
                  >
                    {tip.subtitle}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-1.5 space-y-0.5 border-t border-[var(--border-subtle)] pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                openChangelog(updateInfo?.available ? updateInfo.latest : appVersion)
              }}
              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-[12px] text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
            >
              <FileText size={13} />
              <span>Full changelog</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onOpenShortcuts()
              }}
              className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-left text-[12px] text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
            >
              <SlidersHorizontal size={13} />
              <span>Keyboard shortcuts</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function NotificationsPopover({ release, runtime, phase, refresh, review }: {
  release?: { latest: string; available: boolean; published?: string }
  runtime: string
  phase: string
  refresh: () => void
  review: () => void
}) {
  const { open, setOpen, containerRef } = usePopover()
  const [linkError, setLinkError] = useState(false)
  const checking = phase === 'checking'
  const date = release?.published ? new Date(release.published) : null
  const available = release?.available
  return (
    <div ref={containerRef} className="relative">
      <Tooltip label="Notifications" side="bottom" disabled={open}>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications"
          aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(prev => !prev)}>
          <Bell size={16} />
          {available && <span className="absolute right-1.5 top-1.5 size-[5px] rounded-full bg-[var(--accent-dot)]" />}
        </Button>
      </Tooltip>
      {open && (
        <div role="dialog" aria-label="Notifications"
          style={{ transformOrigin: 'top right' }}
          className="popover-surface fixed right-3 top-11 z-50 w-[min(92vw,344px)] overflow-hidden rounded-[10px] md:absolute md:right-0 md:top-9">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-[12px] font-medium text-foreground">Notifications</h2>
              {available && (
                <span className="rounded-[4px] border border-[var(--border-popover)] px-1.5 py-[1px] text-[10px] font-medium text-[var(--accent-dot)]">
                  1 new
                </span>
              )}
            </div>
            {isTauri() && (
              <Button variant="ghost" size="icon" aria-label="Refresh notifications" disabled={checking} onClick={refresh}>
                <RefreshCw className={checking ? 'motion-safe:animate-spin' : ''} />
              </Button>
            )}
          </div>

          {release && (
            <div className="flex items-start gap-3 p-3.5">
              <img src="/sidenote.svg" width={32} height={32} alt="" className="mt-0.5 size-8 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[12.5px] font-medium text-foreground">Sidenote v{release.latest}</h3>
                  {date && Number.isFinite(date.getTime()) && (
                    <time dateTime={release.published} className="text-[11px] text-muted-foreground">
                      {date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </time>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-[4px] border border-[var(--border-popover)] px-1.5 py-[1px] text-[10px] font-medium text-muted-foreground">
                    {available ? 'Update available' : 'Latest release'}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{runtime}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {available && <Button size="sm" onClick={() => { setOpen(false); review() }}>Review update</Button>}
                  <button
                    type="button"
                    className="surface-btn inline-flex h-[26px] items-center gap-1 rounded-[6px] px-2.5 text-[11.5px] font-medium text-foreground hover:bg-[var(--bg-secondary-hover)]"
                    onClick={() => {
                      setLinkError(false)
                      void openReleaseNotes(release.latest).catch(() => setLinkError(true))
                    }}
                  >
                    Release notes <ArrowUpRight size={12} />
                  </button>
                </div>
                {linkError && <p role="alert" className="pt-1 text-[11.5px] text-red-400">Could not open release notes.</p>}
              </div>
            </div>
          )}

          {!release && phase !== 'failed' && (
            <div className="divide-y divide-[var(--border-subtle)]">
              <div className="flex items-center gap-3 px-3.5 py-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-[7px] border border-[var(--border-strong)] bg-workspace text-muted-foreground">
                  <PackageCheck size={15} strokeWidth={1.6} />
                </span>
                <div className="min-w-0 flex-1">
                  <p role="status" className="text-[12.5px] font-medium text-foreground">
                    {isTauri() ? 'Checking for updates...' : 'No new notifications'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {runtime}
                  </p>
                </div>
              </div>
              <div className="space-y-1.5 px-3.5 py-3">
                <div className="flex items-start gap-2 rounded-[6px] px-1.5 py-1 transition-colors hover:bg-[var(--bg-hover)]">
                  <span aria-hidden="true" className="mt-1.5 size-[5px] shrink-0 rounded-full bg-[var(--ready)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-medium text-foreground">Local-first workspace</p>
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      Audio, transcripts and replies stay session-only.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-[6px] px-1.5 py-1 transition-colors hover:bg-[var(--bg-hover)]">
                  <span aria-hidden="true" className="mt-1.5 size-[5px] shrink-0 rounded-full bg-[var(--accent-dot)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-medium text-foreground">Desktop updates</p>
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      Checked automatically every six hours on Windows builds.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {phase === 'failed' && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-3.5">
              <p role="status" className="text-[11.5px] text-muted-foreground">Could not refresh updates. Try again later.</p>
              {isTauri() && (
                <Button size="sm" variant="secondary" onClick={refresh}>Retry</Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
