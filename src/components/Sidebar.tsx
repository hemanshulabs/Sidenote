import { AccountButton } from './AccountButton'
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Headphones,
  Layers,
  MicOff,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMeetings, type Meeting } from '@/features/meetings/meetings'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DocumentIcon } from './DocumentIcon'
import { Tooltip } from './ui/tooltip'

export type NavTab = 'home' | 'meetings' | 'shortcuts' | 'privacy' | 'preferences'

type NavItem = {
  id: NavTab
  label: string
  shortcut: string
  icon: LucideIcon
}

const topNav: NavItem[] = [
  { id: 'home', label: 'Meetings', shortcut: 'Ctrl+1', icon: CalendarDays },
  { id: 'meetings', label: 'Audio sources', shortcut: 'Ctrl+2', icon: Headphones },
]

const workspaceNav: NavItem[] = [
  { id: 'shortcuts', label: 'Shortcuts', shortcut: 'Ctrl+3', icon: SlidersHorizontal },
  { id: 'privacy', label: 'Privacy & safety', shortcut: 'Ctrl+4', icon: ShieldCheck },
  { id: 'preferences', label: 'Preferences', shortcut: 'Ctrl+5', icon: Settings2 },
]

export type ChecklistState = {
  privacyReviewed: boolean
  audioTested: boolean
  shareVerified: boolean
}

function BrandMark() {
  return (
    <img
      src="/sidenote.svg"
      alt=""
      width={24}
      height={24}
      className="size-6 shrink-0"
    />
  )
}

export function Sidebar({
  open,
  activeTab,
  checklist,
  onSelect,
  onCloseMobile,
  onRecent,
  onNewMeeting,
}: {
  open: boolean
  activeTab: NavTab
  checklist: ChecklistState
  onSelect: (tab: NavTab) => void
  onRecent: (meeting: Meeting) => void
  onNewMeeting: () => void
  onCloseMobile: () => void
}) {
  const meetings = useMeetings(state => state.meetings)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const searchRef = useRef<HTMLDivElement>(null)
  const searchPopoverRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const listboxId = useId()
  const [searchPos, setSearchPos] = useState<{
    top: number
    left: number
    width: number
    maxHeight: number
  } | null>(null)

  const setupSteps: Array<{ label: string; done: boolean; target: NavTab }> = [
    { label: 'Review privacy & safety', done: checklist.privacyReviewed, target: 'privacy' },
    { label: 'Check meeting audio', done: checklist.audioTested, target: 'meetings' },
    { label: 'Test screen sharing', done: checklist.shareVerified, target: 'meetings' },
  ]
  const doneCount = setupSteps.filter((step) => step.done).length

  const normalizedQuery = query.trim().toLowerCase()
  const filteredMeetings = normalizedQuery
    ? meetings.filter(item =>
      item.brief.role.toLowerCase().includes(normalizedQuery) ||
      item.brief.company.toLowerCase().includes(normalizedQuery) ||
      item.brief.skills.toLowerCase().includes(normalizedQuery),
    )
    : meetings
  const visibleMeetings = normalizedQuery ? filteredMeetings : filteredMeetings.slice(0, 5)
  const safeActiveIndex = visibleMeetings.length > 0
    ? Math.min(activeIndex, visibleMeetings.length - 1)
    : -1

  function closeSearch() {
    setSearchOpen(false)
    setActiveIndex(0)
  }

  function selectMeeting(meeting: Meeting) {
    setSearchOpen(false)
    setQuery('')
    setActiveIndex(0)
    onRecent(meeting)
  }

  if (!open && (searchOpen || searchPos !== null)) {
    setSearchOpen(false)
    setSearchPos(null)
    setActiveIndex(0)
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
        const target = event.target as HTMLElement | null
        const inOtherField =
          target &&
          target !== searchInputRef.current &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
        if (inOtherField) return
        if (document.querySelector('[role=dialog]')) return
        if (!open) return
        event.preventDefault()
        setActiveIndex(0)
        setSearchOpen(true)
        searchInputRef.current?.focus()
        if (target === searchInputRef.current) {
          searchInputRef.current?.select()
        }
      } else if (event.key === 'Escape' && searchOpen && !document.querySelector('[role=dialog]')) {
        event.preventDefault()
        closeSearch()
      }
    }
    function isInsideSearch(target: EventTarget | null) {
      if (!(target instanceof Node)) return false
      return Boolean(
        searchRef.current?.contains(target) ||
        searchPopoverRef.current?.contains(target),
      )
    }
    function onPointerDown(event: MouseEvent) {
      if (searchOpen && !isInsideSearch(event.target)) {
        closeSearch()
      }
    }
    function onFocusIn(event: FocusEvent) {
      if (searchOpen && !isInsideSearch(event.target)) {
        closeSearch()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [open, searchOpen])

  useLayoutEffect(() => {
    if (!open || !searchOpen || !searchRef.current) return
    const update = () => {
      const rect = searchRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0 || rect.height === 0) return
      const width = Math.min(248, window.innerWidth - 16)
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))
      const top = rect.bottom + 6
      const maxHeight = Math.max(120, window.innerHeight - top - 12)
      setSearchPos({ top, left, width, maxHeight })
    }
    update()
    const aside = searchRef.current.closest('aside')
    const observer = typeof ResizeObserver !== 'undefined' && aside
      ? new ResizeObserver(update)
      : null
    if (observer && aside) observer.observe(aside)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    aside?.addEventListener('transitionend', update)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      aside?.removeEventListener('transitionend', update)
    }
  }, [open, searchOpen])

  useEffect(() => {
    if (!searchOpen || safeActiveIndex < 0) return
    const option = searchPopoverRef.current?.querySelector<HTMLElement>(
      `[id="${listboxId}-option-${safeActiveIndex}"]`,
    )
    option?.scrollIntoView({ block: 'nearest' })
  }, [searchOpen, safeActiveIndex, listboxId])

  function renderNavButton({ id, label, shortcut, icon: Icon }: NavItem) {
    const active = activeTab === id
    const showDot = id === 'meetings' && !checklist.audioTested
    return (
      <Tooltip key={id} label={label} shortcut={shortcut} side="right" disabled={open} fullWidth>
        <button
          type="button"
          onClick={() => onSelect(id)}
          aria-label={open ? undefined : label}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex h-8 w-full items-center overflow-hidden rounded-[7px] border text-[12px] font-medium motion-safe:transition-colors motion-safe:duration-140',
            active
              ? 'border-[var(--border-popover)] bg-[var(--bg-active-pill)] text-foreground shadow-[inset_0_1px_0_rgb(255_255_255/6%)]'
              : 'border-transparent text-muted-foreground hover:bg-[var(--bg-hover)] hover:text-foreground',
          )}
        >
          <span className="flex w-8 shrink-0 items-center justify-center">
            <Icon size={14} className={active ? 'text-foreground' : undefined} />
          </span>
          <span
            aria-hidden={!open}
            className={cn(
              'flex min-w-0 flex-1 items-center justify-between pr-2.5 whitespace-nowrap transition-[opacity,visibility] duration-150 motion-reduce:transition-none',
              open ? 'visible opacity-100' : 'invisible opacity-0',
            )}
          >
            <span className="truncate">{label}</span>
            {showDot && (
              <span aria-hidden="true" className="size-[6px] shrink-0 rounded-full bg-[var(--accent-dot)]" />
            )}
          </span>
        </button>
      </Tooltip>
    )
  }

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-30 bg-black/50 transition-opacity duration-150 min-[760px]:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        aria-hidden="true"
        onClick={onCloseMobile}
      />
      <aside
        aria-label="Primary navigation"
        className={cn(
          'flex min-h-0 shrink-0 flex-col overflow-x-visible overflow-y-auto overscroll-contain border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-3 select-none',
          'transition-[width,transform] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none',
          open
            ? 'fixed inset-y-10 left-0 z-40 w-[240px] translate-x-0 min-[760px]:static min-[760px]:inset-auto min-[760px]:w-[240px] min-[760px]:translate-x-0'
            : 'w-[56px] min-[760px]:w-[56px]',
        )}
      >
        <div className="flex flex-col">
          <div className="flex h-8 items-center justify-between px-1">
            <div className="flex min-w-0 items-center gap-2">
              <BrandMark />
              <span
                aria-hidden={!open}
                className={cn(
                  'truncate whitespace-nowrap text-[12px] font-medium tracking-tight text-foreground transition-[opacity,visibility] duration-150 motion-reduce:transition-none',
                  open ? 'visible opacity-100' : 'invisible opacity-0',
                )}
              >
                Sidenote
              </span>
            </div>
            {open && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation"
                className="rounded-md p-1 text-muted-foreground hover:bg-[var(--bg-hover)] hover:text-foreground min-[760px]:hidden"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {open && (
            <div ref={searchRef} className="relative mt-3">
              <label
                className={cn(
                  'flex h-8 items-center gap-2 rounded-[7px] border bg-card px-2.5 text-[12px] transition-colors',
                  searchOpen
                    ? 'border-[var(--border-input-focus)]'
                    : 'border-[var(--border-card)] hover:border-[var(--border-card-hover)]',
                )}
              >
                <Search size={13} className="shrink-0 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  type="search"
                  role="combobox"
                  aria-expanded={searchOpen}
                  aria-controls={searchOpen ? listboxId : undefined}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    searchOpen && safeActiveIndex >= 0
                      ? `${listboxId}-option-${safeActiveIndex}`
                      : undefined
                  }
                  value={query}
                  aria-label="Search meetings"
                  placeholder="Search"
                  autoComplete="off"
                  spellCheck={false}
                  onFocus={() => setSearchOpen(true)}
                  onClick={() => setSearchOpen(true)}
                  onChange={event => {
                    setQuery(event.target.value)
                    setActiveIndex(0)
                    setSearchOpen(true)
                  }}
                  onKeyDown={event => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      if (!searchOpen) {
                        setSearchOpen(true)
                        setActiveIndex(0)
                      } else if (visibleMeetings.length > 0) {
                        setActiveIndex(prev => (prev + 1) % visibleMeetings.length)
                      }
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      if (!searchOpen) {
                        setSearchOpen(true)
                        setActiveIndex(Math.max(0, visibleMeetings.length - 1))
                      } else if (visibleMeetings.length > 0) {
                        setActiveIndex(prev => (prev - 1 + visibleMeetings.length) % visibleMeetings.length)
                      }
                    } else if (event.key === 'Enter' && searchOpen && safeActiveIndex >= 0) {
                      const selected = visibleMeetings[safeActiveIndex]
                      if (selected) {
                        event.preventDefault()
                        selectMeeting(selected)
                      }
                    }
                  }}
                  className="min-w-0 flex-1 bg-transparent text-[12px] text-foreground outline-none focus-visible:outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery('')
                      setActiveIndex(0)
                      setSearchOpen(true)
                      searchInputRef.current?.focus()
                    }}
                    className="grid size-4 shrink-0 place-items-center rounded-[4px] text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
                  >
                    <X size={11} />
                  </button>
                ) : (
                  <kbd className="shrink-0 rounded-[4px] border border-[var(--border-strong)] bg-secondary px-1.5 py-[1px] font-sans text-[10px] font-medium leading-[14px] text-muted-foreground">
                    Ctrl+F
                  </kbd>
                )}
              </label>

              {searchOpen && searchPos && typeof document !== 'undefined' && createPortal(
                <div
                  ref={searchPopoverRef}
                  role="region"
                  aria-label={normalizedQuery ? 'Matching meetings' : 'Recent meetings'}
                  style={{
                    top: searchPos.top,
                    left: searchPos.left,
                    width: searchPos.width,
                    maxHeight: searchPos.maxHeight,
                    transformOrigin: 'top left',
                  }}
                  className="popover-surface fixed z-50 flex flex-col overflow-hidden rounded-[12px] p-1.5"
                >
                  <p className="shrink-0 px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    {normalizedQuery ? 'Matches' : 'Recents'}
                  </p>
                  {visibleMeetings.length > 0 ? (
                    <div
                      id={listboxId}
                      role="listbox"
                      aria-label={normalizedQuery ? 'Matching meetings' : 'Recent meetings'}
                      className="workspace-scroll mt-0.5 min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain"
                    >
                      {visibleMeetings.map((meeting, index) => {
                        const isActive = index === safeActiveIndex
                        return (
                          <button
                            key={meeting.id}
                            id={`${listboxId}-option-${index}`}
                            role="option"
                            aria-selected={isActive}
                            type="button"
                            onMouseEnter={() => setActiveIndex(index)}
                            onClick={() => selectMeeting(meeting)}
                            className={cn(
                              'flex w-full items-center gap-2.5 rounded-[6px] px-2 py-1.5 text-left transition-colors',
                              isActive ? 'bg-secondary' : 'hover:bg-secondary',
                            )}
                          >
                            <span className="grid size-6 shrink-0 place-items-center rounded-[5px] bg-card-inset">
                              <DocumentIcon className="size-4 shrink-0" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[12px] font-medium text-foreground">
                                {meeting.brief.role}
                              </span>
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {meeting.brief.company || (meeting.ended ? 'Ended' : 'Ready')}
                              </span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="px-2 py-2.5 text-[12px] text-muted-foreground">
                      {normalizedQuery ? 'No matching meetings.' : 'No meetings yet.'}
                    </p>
                  )}
                </div>,
                document.body,
              )}
            </div>
          )}

          <nav className="mt-3 flex flex-col gap-1">
            {topNav.map(renderNavButton)}
          </nav>

          <div className="my-3 border-t border-[var(--border-subtle)]" />

          <div>
            {open && (
              <div className="mb-1.5 flex h-7 items-center gap-0 pr-1 text-[11px] font-medium text-muted-foreground">
                <span className="flex w-8 shrink-0 items-center justify-center">
                  <Layers size={13} className="text-muted-foreground" />
                </span>
                <span className="truncate text-[11.5px] font-medium text-foreground/90">Workspace</span>
                <span className="ml-auto rounded-[5px] border border-[var(--border-strong)] bg-secondary px-1.5 py-[1px] text-[10px] font-medium leading-[14px] text-muted-foreground">
                  Local
                </span>
              </div>
            )}
            <nav className="flex flex-col gap-1">
              {workspaceNav.map(renderNavButton)}
            </nav>
          </div>

        </div>

        <div className="mt-auto space-y-3 pt-4">
          <div
            aria-hidden={!open}
            className={cn(
              'grid transition-[grid-template-rows,opacity,visibility] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none',
              open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible pointer-events-none grid-rows-[0fr] opacity-0',
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="section-tray">
                <details open={doneCount < setupSteps.length} className="group">
                  <summary className="section-head cursor-pointer list-none">
                    <span>Setup checklist</span>
                    <span className="ml-auto text-[11px] font-medium tabular-nums text-muted-foreground">
                      {doneCount}/{setupSteps.length}
                    </span>
                    <ChevronDown size={12} className="text-muted-foreground transition-transform duration-180 ease-[var(--ease-out)] motion-reduce:transition-none group-open:rotate-180" />
                  </summary>
                  <div className="section-body overflow-hidden">
                    <div className="px-3 pb-2.5 pt-3">
                      <div
                        role="progressbar"
                        aria-label="Setup checklist progress"
                        aria-valuemin={0}
                        aria-valuemax={setupSteps.length}
                        aria-valuenow={doneCount}
                        className="h-[3px] w-full overflow-hidden rounded-full bg-secondary"
                      >
                        <div
                          className={cn(
                            'h-full origin-left rounded-full transition-transform duration-300 ease-[var(--ease-out)] motion-reduce:transition-none',
                            doneCount === setupSteps.length ? 'bg-[var(--ready)]' : 'bg-[var(--accent-toggle)]',
                          )}
                          style={{ transform: `scaleX(${doneCount / setupSteps.length})` }}
                        />
                      </div>
                      <p className="mt-2 text-[11px] leading-[1.45] text-muted-foreground">
                        Check audio capture and screen sharing before your interview.
                      </p>
                    </div>
                    <ul className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                      {setupSteps.map((step) => (
                        <li key={step.label}>
                          <button
                            type="button"
                            onClick={() => onSelect(step.target)}
                            className="group/item flex w-full items-center gap-2.5 px-3 py-2 text-left text-[11.5px] transition-colors hover:bg-[var(--bg-hover)]"
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                'grid size-3.5 shrink-0 place-items-center rounded-[4px] border transition-colors',
                                step.done
                                  ? 'border-[var(--ready)] bg-[var(--ready)] text-[#0a0a0a]'
                                  : 'border-[var(--border-popover)] bg-[var(--bg-input)]',
                              )}
                            >
                              {step.done && <Check size={10} strokeWidth={3} />}
                            </span>
                            <span className={cn('min-w-0 flex-1 truncate', step.done ? 'text-muted-foreground line-through decoration-[var(--border-popover)]' : 'font-medium text-foreground/90')}>
                              {step.label}
                            </span>
                            <ChevronRight size={12} aria-hidden="true" className="shrink-0 text-muted-foreground/45 transition-colors group-hover/item:text-foreground/75" />
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="border-t border-[var(--border-subtle)] p-2">
                      <button
                        type="button"
                        onClick={onNewMeeting}
                        className="surface-btn flex h-8 w-full items-center justify-center gap-1.5 rounded-[7px] text-[12px] font-medium text-foreground"
                      >
                        <Plus size={12} />
                        <span>Prepare meeting</span>
                      </button>
                    </div>
                  </div>
                </details>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {!open && (
              <Tooltip label="Microphone off" side="right">
                <div
                  aria-label="Microphone off"
                  className="flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground/70"
                >
                  <MicOff size={14} />
                </div>
              </Tooltip>
            )}

            <AccountButton open={open} />
          </div>
        </div>
      </aside>
    </>
  )
}
