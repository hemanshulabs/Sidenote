import { CalendarDays, Headphones, LayoutGrid, List, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { DocumentIcon } from '@/components/DocumentIcon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MeetingDialog } from '@/features/meetings/MeetingDialog'
import { useMeetings, type Meeting } from '@/features/meetings/meetings'
import { phaseLabel, useAudio } from '@/features/audio/audio'
import { MeetingThumb } from './MeetingThumb'

function MeetingStatus({ meeting }: { meeting: Meeting }) {
  if (!meeting.ended && meeting.preparation === 'processing') return (
    <span role="status" className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
      <span aria-hidden="true" className="size-2.5 shrink-0 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />
      Processing
    </span>
  )
  if (!meeting.ended && meeting.preparation === 'failed') return <span role="status" className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-amber-500">Index failed</span>
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[11.5px] font-medium', meeting.ended ? 'text-muted-foreground' : 'text-foreground/90')}>
      <span aria-hidden="true" className={cn('size-[6px] shrink-0 rounded-[2px]', meeting.ended ? 'bg-muted-foreground/45' : 'bg-[var(--ready)]')} />
      {meeting.ended ? 'Ended' : 'Ready'}
    </span>
  )
}

export function Home({ onAudioSources, activate }: {
  onAudioSources: () => void
  activate: (meeting: Meeting) => Promise<void>
}) {
  const { meetings, tab: meetingTab, selectTab: setMeetingTab } = useMeetings()
  const [dialog, setDialog] = useState<Meeting | 'new' | null>(null)
  const [edit, setEdit] = useState(false)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const visible = meetings.filter(meeting => meeting.ended === (meetingTab === 'past'))
  const firstMeeting = !visible.length && meetingTab === 'today'
  const create = <Button onClick={() => setDialog('new')}><Plus /> New meeting</Button>
  const phase = useAudio(state => state.phase)
  const status = phaseLabel[phase]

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
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
          <div className="relative inline-flex items-center gap-1.5">
            {(['today', 'past'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMeetingTab(tab)}
                aria-pressed={meetingTab === tab}
                className={cn(
                  'relative rounded-[7px] border px-3 py-1 text-[12px] font-medium capitalize focus-visible:outline-[1.5px] focus-visible:outline-offset-0 motion-safe:transition-colors',
                  meetingTab === tab
                    ? 'border-[var(--border-popover)] bg-[var(--bg-active-pill)] text-foreground'
                    : 'border-transparent text-muted-foreground hover:bg-[var(--bg-tab-hover)] hover:text-foreground',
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
                    className="section-tray section-tray-interactive card-enter group relative flex flex-col"
                  >
                    <button
                      type="button"
                      className="flex w-full flex-col text-left"
                      onClick={() => setDialog(meeting)}
                    >
                      <div className="section-head w-full items-start">
                        <div className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-medium leading-[16px] text-foreground">{role}</span>
                          <span className="mt-[2px] block truncate text-[11px] font-normal leading-[15px] text-muted-foreground">
                            {[company, experience].filter(Boolean).join(' \u00b7 ')}
                          </span>
                        </div>
                        <DocumentIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                      </div>
                      <div className="section-body flex aspect-video w-full flex-col justify-between px-3 py-2.5">
                        <span className="line-clamp-2 text-[11.5px] leading-[1.45] text-foreground/85">
                          {skillSummary}
                        </span>
                        <span className="inline-flex items-center">
                          <MeetingStatus meeting={meeting} />
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEdit(true); setDialog(meeting) }}
                      className="surface-btn absolute bottom-[12px] right-[12px] inline-flex h-6 items-center gap-1 rounded-[6px] px-2 text-[11px] font-medium text-foreground"
                    >
                      <Pencil size={10} /> Edit
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div key={`${meetingTab}-list`} className="meeting-results mt-7 flex-1">
              <div className="section-tray">
                <div className="hidden grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)_minmax(0,1.2fr)_110px_132px] items-center gap-4 px-3 py-2 text-[11.5px] font-medium text-muted-foreground sm:grid">
                  <span>Meeting</span>
                  <span>Company</span>
                  <span>Skills</span>
                  <span>Status</span>
                  <span className="text-right">Actions</span>
                </div>
                <ul className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
                  {visible.map(meeting => {
                    const { role, company, experience } = meeting.brief
                    const skillSummary = meeting.agent.skills.slice(0, 3).map(skill => skill.name).join(', ')
                    return (
                      <li
                        key={meeting.id}
                        className="flex flex-wrap items-center gap-3 px-2.5 py-2 transition-colors hover:bg-[var(--bg-hover)] sm:grid sm:grid-cols-[minmax(0,1fr)_132px] sm:gap-4"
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
                          <span className="ml-auto inline-flex items-center sm:ml-0">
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
