import * as Dialog from '@radix-ui/react-dialog'
import { AudioLines, Check, ChevronDown, Cloud, FileText, Laptop, LoaderCircle, ShieldCheck, Pencil, PictureInPicture2, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useModelSetup } from './modelSetup'
import { Button } from '@/components/ui/button'
import { BriefForm } from './BriefForm'
import { Context } from './Context'
import { useAudio } from '../audio/audio'
import { useSlots } from './useSlots'
import { useMeetings, type Meeting } from './meetings'

export function MeetingDialog({ initial, close, activate, edit }: {
  edit?: boolean
  initial: Meeting | null
  close: () => void
  activate: (meeting: Meeting) => Promise<void>
}) {
  const [meetingId, setMeetingId] = useState(initial?.id)
  const meeting = useMeetings(state => state.meetings.find(item => item.id === meetingId))
  const retry = useMeetings(state => state.retry)
  const [editing, setEditing] = useState(!initial || !!edit)
  const [briefOpen, setBriefOpen] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const available = useModelSetup(state => !!state.status?.answers)
  const { slots, error: keyError } = useSlots()
  const [provider, setProvider] = useState<'local' | 'cloud' | null>(null)
  const [cloudModel, setCloudModel] = useState<'20b' | '120b'>('20b')
  const cloud = provider === 'cloud'
  const live = useAudio(state => state.phase === 'live')
  const blocked = provider === null || (cloud && (!!keyError || slots.length === 0))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const remove = useMeetings(state => state.remove)
  const matchedSkills = meeting ? meeting.agent.skills.filter(skill => skill.mentioned).length : 0
  const totalSkills = meeting ? meeting.agent.skills.length : 0

  async function start(selected: Meeting) {
    if (blocked || selected.preparation !== 'ready' || !selected.vectors) return
    setBusy(true)
    setError(false)
    try {
      await activate({ ...selected, localAI: available, cloudModel: cloud ? cloudModel : undefined, cloudSlots: cloud ? slots : undefined })
    } catch {
      setBusy(false)
      setError(true)
    }
  }

  return (
    <Dialog.Root open onOpenChange={open => { if (!open && !busy) close() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-backdrop fixed inset-0 z-50 bg-black/55" />
        <Dialog.Content className="modal-surface fixed left-1/2 top-1/2 z-50 flex max-h-[92dvh] w-[min(92vw,580px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[12px] motion-safe:transition-[max-width] motion-safe:duration-150 motion-safe:ease-out"
          style={{ maxWidth: editing ? 580 : 480 }}
          onPointerDownOutside={event => { if (editing || busy) event.preventDefault() }}>
          {editing || !meeting ? (
            <BriefForm meeting={meeting ?? undefined} onCancel={() => meeting ? setEditing(false) : close()}
              onPrepared={prepared => { setMeetingId(prepared.id); setEditing(false); setError(false) }} />
          ) : (
            <>
              <header className="border-b border-[var(--border-subtle)] px-5 py-4 pr-12">
                <Dialog.Title className="break-words text-[16px] font-medium leading-6 tracking-[-0.018em] text-foreground">{meeting.brief.role}</Dialog.Title>
                <Dialog.Description className="mt-0.5 break-words text-[12px] text-muted-foreground">
                  {meeting.brief.company || 'Interview session'}
                </Dialog.Description>
              </header>

              <div className="workspace-scroll min-h-0 overflow-y-auto px-5 py-4">
                <div className="app-card-nested overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={briefOpen}
                    onClick={() => setBriefOpen(prev => !prev)}
                    className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[12px] font-medium text-foreground transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <FileText size={14} className="shrink-0 text-muted-foreground" />
                    <span>Meeting brief</span>
                    {totalSkills > 0 && (
                      <span className="ml-auto text-[11px] font-medium tabular-nums text-muted-foreground">
                        {matchedSkills}/{totalSkills} skills
                      </span>
                    )}
                    <ChevronDown
                      size={13}
                      className={`shrink-0 text-muted-foreground transition-transform duration-180 ease-[var(--ease-out)] motion-reduce:transition-none ${totalSkills > 0 ? '' : 'ml-auto'} ${briefOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  <div
                    aria-hidden={!briefOpen}
                    className={`grid transition-[grid-template-rows,opacity,visibility] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
                      briefOpen ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="border-t border-[var(--border-subtle)] bg-card p-3.5">
                        <Context meeting={meeting} />
                      </div>
                    </div>
                  </div>
                </div>

                <div role="group" aria-labelledby="model-label" className="mt-4">
                  <h3 id="model-label" className="mb-2.5 text-[12px] font-medium text-muted-foreground">Choose an AI model</h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {([
                      { id: 'local', label: 'Local AI', Icon: Laptop, detail: 'On this device' },
                      { id: 'cloud', label: 'Cloud AI', Icon: Cloud, detail: 'Powered by Groq' },
                    ] as const).map(({ id, label, Icon, detail }) => (
                      <button
                        key={id}
                        type="button"
                        disabled={busy || confirmDelete}
                        aria-label={label}
                        aria-pressed={provider === id}
                        onClick={() => setProvider(id)}
                        className="app-card-nested group flex min-w-0 flex-col items-start p-3 text-left focus-visible:outline-[var(--accent-toggle)] aria-pressed:border-[var(--accent-soft-border)] aria-pressed:bg-[var(--accent-soft)]"
                      >
                        <span className="mb-2.5 flex w-full items-center justify-between gap-2">
                          <Icon size={16} className="text-muted-foreground group-aria-pressed:text-[var(--accent-toggle)]" />
                          <span className="grid size-4 place-items-center rounded-[5px] border border-[var(--border-popover)] group-aria-pressed:border-[var(--accent-toggle)] group-aria-pressed:bg-[var(--accent-toggle)]">
                            {provider === id && <Check size={11} strokeWidth={3} className="text-white" />}
                          </span>
                        </span>
                        <span className="text-[12.5px] font-medium text-foreground">{label}</span>
                        <span className="mt-0.5 text-[11px] text-muted-foreground">{detail}</span>
                      </button>
                    ))}
                  </div>
                  {cloud && !blocked && (
                    <label className="mt-3 flex items-center justify-between text-[12px]">
                      Groq model
                      <select className="rounded-[7px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-2 py-1 focus:border-[var(--border-input-focus)] focus:outline-none"
                        value={cloudModel} disabled={busy}
                        onChange={e => setCloudModel(e.target.value === '120b' ? '120b' : '20b')}>
                        <option value="20b">GPT-OSS 20B</option>
                        <option value="120b">GPT-OSS 120B</option>
                      </select>
                    </label>
                  )}
                  {provider && <p id="answer-permission" role="status" className="mt-2.5 text-[11.5px] leading-[1.45] text-muted-foreground">
                    {cloud ? keyError || (blocked
                      ? 'Set up Groq in Preferences under Models.'
                      : 'Allow Sidenote to send each detected question, up to three resume excerpts and a short role and job summary to Groq for this meeting? Audio stays on this device. Charges may apply.')
                      : available ? 'Questions and answers stay on this device.' : 'Until Local AI is ready, answers use your resume only.'}
                  </p>}
                </div>

                <div className="mt-4 space-y-1.5 text-[11.5px] leading-4 text-muted-foreground">
                  <p className="flex items-start gap-2"><AudioLines size={13} className={live ? 'mt-0.5 text-[var(--ready)]' : 'mt-0.5 shrink-0'} />
                    {live ? 'Audio capture is active.' : 'For live questions, start capture in Audio sources first.'}
                  </p>
                  <p className="flex items-start gap-2"><ShieldCheck size={13} className="mt-0.5 shrink-0" />
                    Get permission before use. Screen sharing may reveal the overlay.
                  </p>
                </div>
              </div>
              <div className="shrink-0 border-t border-[var(--border-subtle)] px-5 py-3">
                {confirmDelete ? (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <span className="mr-auto text-[12px] text-foreground">Permanently delete this meeting and its saved resume?</span>
                    {deleteError && <p role="alert" className="w-full text-[12px] text-[var(--destructive)]">We couldn’t delete this meeting. Please try again.</p>}
                    <Button variant="secondary" className="h-8 px-3" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancel</Button>
                    <Button variant="secondary" className="h-8 px-3 text-[var(--destructive)]" aria-busy={busy} disabled={busy} onClick={async () => {
                      setBusy(true)
                      try {
                        await remove(meeting.id)
                        close()
                      } catch {
                        setDeleteError(true)
                        setBusy(false)
                      }
                    }}>
                      {busy && <LoaderCircle className="motion-safe:animate-spin" />}
                      Delete meeting
                    </Button>
                  </div>
                ) : (
                  <>
                    {error && <p role="alert" className="mb-2.5 text-[12px] text-[var(--destructive)]">We couldn’t open the overlay. Your meeting is saved. Try again.</p>}
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" aria-label="Delete" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 /></Button>
                      <Button variant="secondary" className="h-8 px-3" disabled={busy} onClick={() => { setProvider(null); setEditing(true) }}><Pencil /> Edit</Button>
                      {meeting.preparation === 'failed' && <Button variant="secondary" className="h-8 px-3" onClick={() => retry(meeting)}>Retry indexing</Button>}
                      {meeting.preparation === 'processing' && <span role="status" className="inline-flex items-center gap-1.5 text-[11.5px] text-muted-foreground"><span className="size-2.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />Processing</span>}
                      <Button className="ml-auto h-8 px-3.5" aria-busy={busy} aria-label={busy ? 'Opening overlay' : undefined} aria-describedby={cloud ? "answer-permission" : undefined} disabled={busy || blocked || meeting.preparation !== 'ready'} onClick={() => void start(meeting)}>
                        {busy ? <LoaderCircle className="motion-safe:animate-spin" /> : <PictureInPicture2 />} {cloud && !blocked ? 'Allow & activate' : 'Activate'}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
          <Dialog.Close asChild>
            <Button variant="ghost" size="icon" className="absolute right-3 top-3" disabled={busy} aria-label="Close"><X /></Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
