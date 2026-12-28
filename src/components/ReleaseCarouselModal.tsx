import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Globe,
  Monitor,
  FileText,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { BrandMark } from './BrandMark'
import { RELEASE_HIGHLIGHTS, type ReleaseHighlight } from '@/lib/whatsNew'
import { openReleaseNotes } from '@/lib/releaseNotes'
import { Button } from './ui/button'

function SlideVisual({ slide }: { slide: ReleaseHighlight }) {
  if (slide.id === 'workspace') {
    return (
      <div className="pointer-events-none flex h-[126px] w-full max-w-[392px] flex-col justify-between rounded-[8px] border border-[var(--border-strong)] bg-card p-3.5 select-none">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13.5px] font-medium tracking-[-0.02em] text-foreground">Meetings</span>
          <div className="flex items-center gap-2">
            <span className="view-toggle">
              <span className="view-toggle-thumb" />
              <span className="relative z-10 grid place-items-center text-[var(--fg-toggle-active)]">
                <LayoutGrid size={13} strokeWidth={1.65} />
              </span>
              <span className="relative z-10 grid place-items-center text-[var(--fg-toggle-inactive)]">
                <List size={13} strokeWidth={1.65} />
              </span>
            </span>
            <span className="primary-btn inline-flex h-7 items-center gap-1 rounded-[6px] px-2.5 text-[11px] font-medium">
              <Plus size={11} /> New meeting
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[5px] border border-[var(--accent-toggle)] bg-workspace px-2.5 py-2">
            <p className="truncate text-[11px] font-medium text-foreground">Backend engineer</p>
            <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--ready)]">
              <span className="size-[4px] rounded-full bg-current" /> Ready
            </p>
          </div>
          <div className="rounded-[5px] border border-[var(--border-subtle)] bg-workspace px-2.5 py-2">
            <p className="truncate text-[11px] font-medium text-foreground">Platform engineer</p>
            <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className="size-[4px] rounded-full bg-current" /> Ended
            </p>
          </div>
        </div>
      </div>
    )
  }

  const rows: [LucideIcon, string][] = slide.id === 'signin'
    ? [[Globe, 'Open your browser'], [UserRound, 'Choose Google or GitHub'], [Check, 'Return to Sidenote']]
    : slide.id === 'setup'
      ? [[Monitor, 'System check'], [Download, 'Install local models'], [ShieldCheck, 'Privacy and consent']]
      : [[UserRound, 'Account settings'], [MessageSquare, 'Feedback'], [Sparkles, 'What\'s new']]

  return (
    <div aria-hidden="true" className="pointer-events-none w-full max-w-[320px] divide-y divide-[var(--border-subtle)] rounded-[10px] border border-[var(--border-strong)] bg-card px-3.5 select-none">
      {rows.map(([Icon, label]) => (
        <div key={label} className="flex h-10 items-center gap-2.5 text-[12px] font-medium text-foreground">
          <Icon size={14} className="text-muted-foreground" />
          {label}
        </div>
      ))}
    </div>
  )
}

export function ReleaseCarouselModal({
  open,
  version,
  initialIndex = 0,
  onClose,
}: {
  open: boolean
  version: string
  initialIndex?: number
  onClose: () => void
}) {
  const total = RELEASE_HIGHLIGHTS.length
  const [index, setIndex] = useState(initialIndex)
  const [linkError, setLinkError] = useState(false)
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const [prevOpen, setPrevOpen] = useState(open)
  const [prevInitial, setPrevInitial] = useState(initialIndex)

  if (open !== prevOpen || initialIndex !== prevInitial) {
    setPrevOpen(open)
    setPrevInitial(initialIndex)
    if (open) {
      setLinkError(false)
      setIndex(total > 0 ? Math.max(0, Math.min(total - 1, initialIndex)) : 0)
      setDir('next')
    }
  }

  const safeIndex = total > 0 ? Math.max(0, Math.min(total - 1, index)) : 0
  const slide = RELEASE_HIGHLIGHTS[safeIndex]
  if (!slide) return null

  const isFirst = safeIndex === 0
  const isLast = safeIndex === total - 1

  function go(nextIndex: number) {
    const bounded = Math.max(0, Math.min(total - 1, nextIndex))
    if (bounded === safeIndex) return
    setDir(bounded > safeIndex ? 'next' : 'prev')
    setIndex(bounded)
  }

  return (
    <Dialog.Root open={open} onOpenChange={value => { if (!value) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-backdrop fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content
          onKeyDown={event => {
            if (event.key === 'ArrowRight' && !isLast) {
              event.preventDefault()
              go(safeIndex + 1)
            } else if (event.key === 'ArrowLeft' && !isFirst) {
              event.preventDefault()
              go(safeIndex - 1)
            }
          }}
          className="modal-surface fixed left-1/2 top-1/2 z-50 w-[min(92vw,580px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[12px] focus:outline-none"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <BrandMark size={18} />
              <span className="text-[12.5px] font-medium text-foreground tabular-nums">
                What’s new in v{version}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="ghost" size="sm" onClick={() => {
                setLinkError(false)
                void openReleaseNotes(version).catch(() => setLinkError(true))
              }}>
                <FileText />Full changelog
              </Button>
              <span className="text-[11.5px] font-medium tabular-nums text-muted-foreground">
                {safeIndex + 1} / {total}
              </span>
              <span aria-hidden="true" className="h-3.5 w-px bg-[var(--border-strong)]" />
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Close">
                  <X />
                </Button>
              </Dialog.Close>
            </div>
          </div>

          <div className="flex h-[244px] items-center justify-center overflow-hidden border-b border-[var(--border-subtle)] bg-workspace px-8">
            <div
              key={slide.id}
              className={`flex w-full justify-center ${dir === 'next' ? 'slide-in-next' : 'slide-in-prev'}`}
            >
              <SlideVisual slide={slide} />
            </div>
          </div>

          <div
            key={`copy-${slide.id}`}
            className={`min-h-[112px] px-5 pt-5 pb-5 ${dir === 'next' ? 'slide-in-next' : 'slide-in-prev'}`}
          >
            <Dialog.Title className="text-[18px] font-medium leading-6 tracking-[-0.02em] text-foreground">
              {slide.title}
            </Dialog.Title>
            <Dialog.Description className="mt-1.5 max-w-[512px] text-[12.5px] leading-[1.6] text-muted-foreground">
              {slide.description}
            </Dialog.Description>
            {linkError && <p role="alert" className="mt-1 text-xs text-[var(--destructive)]">Could not open the changelog.</p>}
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)] px-5 py-3">
            <div role="tablist" aria-label="Update slides" className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
              {RELEASE_HIGHLIGHTS.map((item, idx) => {
                const active = idx === safeIndex
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Slide ${idx + 1} of ${total}: ${item.title}`}
                    onClick={() => go(idx)}
                    className={`h-[6px] rounded-full transition-[width,background-color] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
                      active
                        ? 'w-[18px] bg-foreground'
                        : 'w-[6px] bg-[var(--border-popover)] hover:bg-muted-foreground'
                    }`}
                  />
                )
              })}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!isFirst ? (
                <Button variant="secondary" className="h-8 px-3 text-[12px]" onClick={() => go(safeIndex - 1)}>
                  <ArrowLeft /> Back
                </Button>
              ) : !isLast ? (
                <Button variant="ghost" className="h-8 px-3 text-[12px]" onClick={onClose}>
                  Skip
                </Button>
              ) : null}

              {isLast ? (
                <Button className="h-8 px-3.5 text-[12px]" onClick={onClose}>
                  <Check /> Get started
                </Button>
              ) : (
                <Button className="h-8 px-3.5 text-[12px]" onClick={() => go(safeIndex + 1)}>
                  Next <ArrowRight />
                </Button>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
