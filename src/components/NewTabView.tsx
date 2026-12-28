import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useMeetings, type Meeting } from '@/features/meetings/meetings'
import { MeetingThumb } from '@/features/home/MeetingThumb'

export function NewTabView({ modalOpen = false, onNewMeeting, onBrowseAll, onOpenMeeting }: {
  modalOpen?: boolean
  onNewMeeting: () => void
  onBrowseAll: () => void
  onOpenMeeting: (meeting: Meeting) => void
}) {
  const meetings = useMeetings(state => state.meetings)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const normalized = query.trim().toLowerCase()
  const visible = normalized
    ? meetings.filter(item =>
      item.brief.role.toLowerCase().includes(normalized) ||
      item.brief.company.toLowerCase().includes(normalized) ||
      item.brief.skills.toLowerCase().includes(normalized),
    )
    : meetings.slice(0, 6)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || modalOpen || document.querySelector('[role=dialog]')) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
        const key = event.key.toLowerCase()
        if (key === 'n') {
          event.preventDefault()
          onNewMeeting()
        } else if (key === 'f') {
          event.preventDefault()
          searchRef.current?.focus()
        }
      } else if (event.key === 'Escape') {
        onBrowseAll()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalOpen, onNewMeeting, onBrowseAll])

  return (
    <div className="workspace-scroll view-enter min-h-0 flex-1 overflow-y-auto bg-workspace">
      <div className="mx-auto w-full max-w-[560px] px-6 pb-16 pt-20 sm:pt-28">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onNewMeeting}
            className="primary-btn inline-flex h-9 items-center justify-center gap-2 rounded-[6px] px-4 text-[12px] font-medium"
          >
            <span>New meeting</span>
            <span className="text-[11px] font-normal opacity-55">Ctrl + N</span>
          </button>
          <button
            type="button"
            onClick={onBrowseAll}
            className="surface-btn inline-flex h-9 items-center justify-center rounded-[6px] px-4 text-[12px] font-medium text-foreground transition-colors hover:bg-[var(--bg-secondary-hover)]"
          >
            Browse all meetings
          </button>
        </div>

        <label className="mt-3 flex h-9 items-center gap-2 rounded-[7px] border border-[var(--border-input-focus)] bg-[var(--bg-input)] px-3 text-[12px]">
          <Search size={14} className="shrink-0 text-muted-foreground" />
          <input
            ref={searchRef}
            autoFocus
            type="search"
            value={query}
            aria-label="Search meetings"
            placeholder="Search meetings"
            autoComplete="off"
            spellCheck={false}
            onChange={event => setQuery(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          <kbd className="shrink-0 font-sans text-[10.5px] text-muted-foreground/80">Ctrl+F</kbd>
        </label>

        <div className="mt-6 space-y-1">
          {visible.length > 0 ? (
            visible.map(meeting => (
              <button
                key={meeting.id}
                type="button"
                onClick={() => onOpenMeeting(meeting)}
                className="flex w-full items-center gap-4 rounded-[6px] p-1.5 text-left transition-colors hover:bg-[var(--bg-hover)]"
              >
                <MeetingThumb />
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">
                  {meeting.brief.role}
                </span>
                <span className="shrink-0 pr-1 text-[11.5px] text-muted-foreground">
                  {meeting.ended ? 'Ended' : meeting.brief.company || 'Ready'}
                </span>
              </button>
            ))
          ) : (
            <p className="py-6 text-center text-[12px] text-muted-foreground">
              {normalized ? 'No matching meetings.' : 'No meetings yet. Start a new meeting above.'}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onBrowseAll}
          className="mt-4 inline-flex text-[12px] text-muted-foreground transition-colors hover:text-foreground"
        >
          See all meetings
        </button>
      </div>
    </div>
  )
}
