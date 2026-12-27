import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleDot,
  FileText,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { RELEASE_HIGHLIGHTS, type ReleaseHighlight } from '@/lib/whatsNew'
import { Button } from './ui/button'

function SlideVisual({ slide, version }: { slide: ReleaseHighlight; version: string }) {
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

  if (slide.id === 'new-tab') {
    return (
      <div className="pointer-events-none flex h-[126px] w-full max-w-[392px] flex-col justify-between rounded-[8px] border border-[var(--border-strong)] bg-card p-3.5 select-none">
        <div className="grid grid-cols-2 gap-2">
          <span className="primary-btn inline-flex h-7 items-center justify-center gap-1.5 rounded-[6px] px-2.5 text-[11px] font-medium">
            <span>New meeting</span>
            <span className="text-[10px] font-normal opacity-60">Ctrl+N</span>
          </span>
          <span className="surface-btn inline-flex h-7 items-center justify-center rounded-[6px] px-2.5 text-[11px] font-medium text-foreground">
            Browse all
          </span>
        </div>
        <div className="flex h-7 items-center gap-2 rounded-[6px] border border-[var(--accent-toggle)] bg-workspace px-2.5 text-[11px] text-muted-foreground">
          <Search size={11} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate">Search meetings</span>
          <kbd className="font-sans text-[10px] opacity-75">Ctrl+F</kbd>
        </div>
        <div className="flex items-center gap-2.5 rounded-[5px] px-1">
          <span className="grid h-6 w-10 shrink-0 place-items-center rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-thumb-list)] text-[10px] font-semibold tracking-[0.04em] text-foreground/80">
            BE
          </span>
          <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-foreground">Backend engineer</span>
          <span className="text-[10.5px] text-muted-foreground">Ready</span>
        </div>
      </div>
    )
  }

  if (slide.id === 'meeting-brief') {
    return (
      <div className="pointer-events-none flex h-[126px] w-full max-w-[392px] flex-col justify-between overflow-hidden rounded-[8px] border border-[var(--border-strong)] bg-card select-none">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2">
          <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-foreground">
            <FileText size={12} className="text-muted-foreground" />
            Meeting brief
          </span>
          <span className="text-[10.5px] font-medium tabular-nums text-muted-foreground">
            2/3 skills
          </span>
        </div>
        <div className="flex flex-1 flex-col justify-between px-3.5 py-2.5">
          <div className="flex items-center gap-1.5">
            {['Python', 'SQL'].map(skill => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 text-[10.5px] font-medium text-foreground"
              >
                <span className="size-[5px] rounded-[2px] bg-[var(--ready)]" />
                {skill}
              </span>
            ))}
            <span className="text-[10.5px] text-muted-foreground">· Not listed: K8s</span>
          </div>
          <div className="flex items-center gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-workspace px-2.5 py-1.5 text-[10.5px] text-muted-foreground">
            <Search size={11} className="shrink-0" />
            <span className="truncate">Search this resume for excerpts…</span>
          </div>
        </div>
      </div>
    )
  }

  if (slide.id === 'feedback') {
    return (
      <div className="pointer-events-none flex h-[126px] w-full max-w-[392px] flex-col justify-between rounded-[8px] border border-[var(--border-strong)] bg-card p-3.5 select-none">
        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2 rounded-[6px] border border-[var(--accent-toggle)] bg-workspace px-2.5 py-2">
            <CircleDot size={13} className="shrink-0 text-[var(--accent-toggle)]" />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-foreground">Bug report</p>
              <p className="truncate text-[10px] text-muted-foreground">GitHub Issue</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-workspace px-2.5 py-2">
            <MessageSquare size={13} className="shrink-0 text-muted-foreground" />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-foreground">Idea / Other</p>
              <p className="truncate text-[10px] text-muted-foreground">Discussions</p>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--border-subtle)] bg-workspace px-2.5 py-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground">
            <span className="grid size-4 place-items-center rounded-full bg-[var(--ready)]/15 text-[var(--ready)]">
              <Check size={10} strokeWidth={2.4} />
            </span>
            Sent successfully
          </span>
          <span className="text-[10.5px] text-muted-foreground">Direct receipt link</span>
        </div>
      </div>
    )
  }

  if (slide.id === 'updates') {
    return (
      <div className="pointer-events-none flex h-[126px] w-full max-w-[392px] flex-col justify-between rounded-[8px] border border-[var(--border-strong)] bg-card p-4 select-none">
        <div className="flex items-center gap-3">
          <img src="/sidenote.svg" alt="" width={32} height={32} className="size-8 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium leading-4 text-foreground tabular-nums">Sidenote v{version}</p>
            <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Signed release · Manual restart</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
          <span className="surface-btn inline-flex h-[26px] items-center rounded-[6px] px-2.5 text-[11px] font-medium text-foreground">
            Release notes
          </span>
          <span className="primary-btn inline-flex h-[26px] items-center rounded-[6px] px-2.5 text-[11px] font-medium">
            Update and restart
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="pointer-events-none flex h-[126px] w-full max-w-[392px] flex-col justify-center rounded-[8px] border border-[var(--border-strong)] bg-card p-5 select-none">
      <div className="flex items-center gap-3">
        <img src="/sidenote.svg" alt="" width={28} height={28} className="size-7 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-5 text-foreground">{slide.title}</p>
          <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-4 text-muted-foreground">{slide.summary}</p>
        </div>
      </div>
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
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const [prevOpen, setPrevOpen] = useState(open)
  const [prevInitial, setPrevInitial] = useState(initialIndex)

  if (open !== prevOpen || initialIndex !== prevInitial) {
    setPrevOpen(open)
    setPrevInitial(initialIndex)
    if (open) {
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
              <img src="/sidenote.svg" alt="" width={18} height={18} className="size-[18px] shrink-0" />
              <span className="text-[12.5px] font-medium text-foreground tabular-nums">
                What’s new in v{version}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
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
              <SlideVisual slide={slide} version={version} />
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
