import { CalendarDays, Headphones, LayoutGrid, List, Pencil, Plus } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { DocumentIcon } from '@/components/DocumentIcon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MeetingDialog } from '@/features/meetings/MeetingDialog'
import { useMeetings, type Meeting } from '@/features/meetings/meetings'
import { phaseLabel, useAudio } from '@/features/audio/audio'
import { MeetingThumb } from './MeetingThumb'

function MeetingStatus({ meeting }: { meeting: Meeting }) {
  if (!meeting.ended && meeting.preparation === 'processing') return (
    <span role="status" className="inline-flex items-center gap-1.5 text-muted-foreground">
      <span aria-hidden="true" className="size-3 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" />
      Processing
    </span>
  )
  if (!meeting.ended && meeting.preparation === 'failed') return <span role="status" className="text-amber-500">Index failed</span>
  return <><span className="size-1.5 shrink-0 rounded-full bg-current" />{meeting.ended ? 'Ended' : 'Ready'}</>
}

export function Home({ onAudioSources, activate }: {
  onAudioSources: () => void
  activate: (meeting: Meeting) => Promise<void>
}) {
  const { meetings, tab: meetingTab, selectTab: setMeetingTab } = useMeetings()
  const [dialog, setDialog] = useState<Meeting | 'new' | null>(null)
  const [edit, setEdit] = useState(false)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const tabRefs = useRef<Partial<Record<'today' | 'past', HTMLButtonElement | null>>>({})
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })
  const visible = meetings.filter(meeting => meeting.ended === (meetingTab === 'past'))
  const firstMeeting = !visible.length && meetingTab === 'today'
  const create = <Button onClick={() => setDialog('new')}><Plus /> New meeting</Button>
  const phase = useAudio(state => state.phase)
  const status = phaseLabel[phase]

  useLayoutEffect(() => {
    const update = () => {
      const btn = tabRefs.current[meetingTab]
      if (!btn) return
      setIndicator(prev => ({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: prev.width > 0 || prev.ready,
      }))
    }
    update()
    let active = true
    void document.fonts?.ready.then(() => {
      if (active) update()
    })
    window.addEventListener('resize', update)
    return () => {
      active = false
      window.removeEventListener('resize', update)
    }
  }, [meetingTab])

  return (
    <div className="flex min-h-[calc(100dvh-120px)] flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-sans text-[23px] font-medium tracking-[-0.02em] text-foreground">Meetings</h1>
        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="Layout view"
            data-view={view}
            className="view-toggle"
          >
            <span aria-hidden="true" className="view-toggle-thumb" />
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={view === 'grid'}
              onClick={() => setView('grid')}
              className="view-toggle-btn"
            >
              <LayoutGrid size={14} strokeWidth={1.65} />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
              className="view-toggle-btn"
            >
              <List size={14} strokeWidth={1.65} />
            </button>
          </div>
          {!firstMeeting && create}
        </div>
      </header>

      <section className="mt-4 flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)]">
          <div className="relative inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              style={{
                transform: `translateX(${indicator.left}px)`,
                width: indicator.width || undefined,
              }}
              className={cn(
                'pointer-events-none absolute bottom-0 left-0 h-[2px] bg-foreground',
                indicator.width === 0 && 'opacity-0',
                indicator.ready && 'motion-safe:transition-[transform,width] motion-safe:duration-180 motion-safe:ease-[var(--ease-out)] motion-reduce:transition-none',
              )}
            />
            {(['today', 'past'] as const).map((tab) => (
              <button
                key={tab}
                ref={el => { tabRefs.current[tab] = el }}
                type="button"
                onClick={() => setMeetingTab(tab)}
                aria-pressed={meetingTab === tab}
                className={cn(
                  'relative mb-[6px] rounded-[6px] px-2.5 py-1 text-[12px] font-medium capitalize hover:bg-[var(--bg-tab-hover)] focus-visible:outline-[1.5px] focus-visible:outline-offset-0 motion-safe:transition-colors',
                  meetingTab === tab
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tab}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onAudioSources}
            aria-label="Audio sources"
            className="flex items-center gap-1.5 rounded-[5px] px-2 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
          >
            <Headphones size={13} /> Audio sources
            <span className={cn('border-l border-[var(--border-subtle)] pl-1.5', phase !== 'idle' && 'text-[var(--ready)]')} role="status">
              {phase === 'idle' ? 'Capture off' : status}
            </span>
          </button>
        </div>

        {visible.length ? (
          view === 'grid' ? (
            <ul key={`${meetingTab}-grid`} className="meeting-results mt-7 grid flex-1 content-start grid-cols-[repeat(auto-fill,minmax(248px,268px))] gap-6">
              {visible.map((meeting, index) => {
                const { role, company, experience } = meeting.brief
                const skillSummary = meeting.agent.skills.slice(0, 3).map(skill => skill.name).join(', ')
                return (
                  <li
                    key={meeting.id}
                    style={{ animationDelay: `${Math.min(index, 6) * 28}ms` }}
                    className="card-enter group relative flex flex-col rounded-[6px] border border-[var(--border-card)] bg-card p-1 transition-colors duration-150 hover:border-[var(--accent-toggle)]"
                  >
                    <button
                      type="button"
                      className="flex w-full flex-col rounded-[4px] text-left"
                      onClick={() => setDialog(meeting)}
                    >
                      <div className="flex w-full items-start justify-between gap-2 px-[9px] pt-[8px] pb-[9px]">
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium leading-[16px] text-foreground">{role}</span>
                          <span className="mt-[2px] block truncate text-[11.5px] leading-[16px] text-muted-foreground">
                            {[company, experience].filter(Boolean).join(' \u00b7 ')}
                          </span>
                        </div>
                        <DocumentIcon className="mt-0.5 size-6 shrink-0" />
                      </div>
                      <div className="flex aspect-video w-full flex-col justify-between rounded-[4px] bg-card-inset px-3 py-2.5">
                        <span className="line-clamp-2 text-[11.5px] leading-[1.45] text-[#e0e0e0]">
                          {skillSummary}
                        </span>
                        <span className={cn('inline-flex items-center gap-1.5 text-[11px] font-medium', meeting.ended ? 'text-[#bdbdbd]' : 'text-[var(--ready)]')}>
                          <MeetingStatus meeting={meeting} />
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEdit(true); setDialog(meeting) }}
                      className="absolute bottom-[11px] right-[11px] inline-flex h-6 items-center gap-1 rounded-[5px] border border-[var(--border-card)] bg-card px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:border-[var(--border-btn-secondary)] hover:bg-secondary hover:text-foreground"
                    >
                      <Pencil size={10} /> Edit
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div key={`${meetingTab}-list`} className="meeting-results mt-7 flex-1">
              <div className="hidden grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)_minmax(0,1.2fr)_110px_132px] items-center gap-4 px-1.5 pb-3 text-[11.5px] font-medium text-muted-foreground sm:grid">
                <span>Meeting</span>
                <span>Company</span>
                <span>Skills</span>
                <span>Status</span>
                <span className="text-right">Actions</span>
              </div>
              <ul className="space-y-1">
                {visible.map(meeting => {
                  const { role, company, experience } = meeting.brief
                  const skillSummary = meeting.agent.skills.slice(0, 3).map(skill => skill.name).join(', ')
                  return (
                    <li
                      key={meeting.id}
                      className="flex flex-wrap items-center gap-3 rounded-[6px] p-1.5 transition-colors hover:bg-[var(--bg-hover)] sm:grid sm:grid-cols-[minmax(0,1fr)_132px] sm:gap-4"
                    >
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-[4px] text-left sm:grid sm:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)_minmax(0,1.2fr)_110px] sm:gap-4"
                        onClick={() => setDialog(meeting)}
                      >
                        <span className="flex min-w-0 items-center gap-3.5">
                          <MeetingThumb />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-medium leading-[17px] text-foreground">{role}</span>
                            <span className="mt-0.5 block truncate text-[11.5px] leading-[16px] text-muted-foreground sm:hidden">
                              {[company, experience].filter(Boolean).join(' \u00b7 ')}
                            </span>
                          </span>
                        </span>
                        <span className="hidden truncate text-[12px] text-muted-foreground sm:block">
                          {company || experience || '—'}
                        </span>
                        <span className="hidden truncate text-[12px] text-muted-foreground sm:block">
                          {skillSummary}
                        </span>
                        <span className={cn('ml-auto inline-flex items-center gap-1.5 text-[12px] font-medium sm:ml-0', meeting.ended ? 'text-muted-foreground' : 'text-[var(--ready)]')}>
                          <MeetingStatus meeting={meeting} />
                        </span>
                      </button>
                      <div className="ml-auto flex items-center justify-end gap-1.5 sm:ml-0">
                        <Button variant="ghost" size="sm" onClick={() => { setEdit(true); setDialog(meeting) }}>
                          <Pencil /> Edit
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setDialog(meeting)}>
                          {meeting.ended ? 'Reopen' : 'Review'}
                        </Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        ) : (
          <div key={meetingTab} className="meeting-results flex flex-1 flex-col items-center justify-center py-12 text-center">
            <CalendarDays size={20} strokeWidth={1.6} className="mb-3 text-muted-foreground" />
            <p className="text-[13px] font-medium text-foreground">
              {meetingTab === 'today' ? 'Prepare for your interview' : 'No past meetings yet'}
            </p>
            <p className="mt-1 max-w-[320px] text-[12px] leading-5 text-muted-foreground">
              {meetingTab === 'today'
                ? 'Add the job details and your resume to personalize your interview answers.'
                : 'When you end a meeting, you’ll find it here. You can reopen it anytime.'}
            </p>
            {firstMeeting && <div className="mt-4">{create}</div>}
          </div>
        )}
      </section>
      {dialog && <MeetingDialog initial={dialog === 'new' ? null : dialog}
        edit={edit} close={() => { setDialog(null); setEdit(false) }} activate={activate} />}
    </div>
  )
}
