import { isTauri } from '@tauri-apps/api/core'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, BriefcaseBusiness, FileText, Paperclip } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { emptyBrief, parseSkills, type Brief } from './agent'
import { readResume, resumeLimit } from './resume'
import { useMeetings, type Meeting } from './meetings'

const input = 'mt-1.5 block w-full rounded-[6px] border border-[var(--border-strong)] bg-workspace px-3 py-1.5 text-[12px] font-normal leading-5 placeholder:text-muted-foreground transition-colors focus:border-[var(--accent-toggle)] focus:outline-none'
const requiredFields = new Set<keyof Brief>(['role', 'description', 'skills', 'experience'])

export function BriefForm({ meeting, onPrepared, onCancel }: {
  meeting?: Meeting
  onPrepared: (meeting: Meeting) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState({ ...emptyBrief, ...meeting?.brief })
  const [error, setError] = useState('')
  const [importing, setImporting] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [fileName, setFileName] = useState('')
  const upload = useRef<HTMLInputElement>(null)
  const prepare = useMeetings(state => state.prepare)

  function field(key: keyof Brief) {
    return {
      value: draft[key],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setDraft({ ...draft, [key]: event.target.value })
        setError('')
      },
      className: input,
      required: requiredFields.has(key),
    }
  }

  async function importFile(file: File) {
    if (saving || importing) return
    setImporting(true)
    setError('')
    try {
      const resume = await readResume(file)
      setFileName(file.name)
      setDraft(previous => ({ ...previous, resume }))
    } catch {
      setError('We couldn’t read this file. Paste your resume or upload a TXT file or text-based PDF (up to 5 MB and 20 pages).')
    } finally {
      setImporting(false)
    }
  }

  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const brief = { ...draft }
    for (const key of Object.keys(brief) as (keyof Brief)[]) {
      brief[key] = brief[key].trim()
      if (requiredFields.has(key) && !brief[key]) return setError('Complete all required fields.')
    }
    if (!parseSkills(brief.skills).length) return setError('Enter at least one required skill.')
    if (importing || saving) return
    setSaving(true)
    try {
      onPrepared(await prepare(brief, meeting?.id))
    } catch {
      setError('We couldn’t save this meeting. Check your available disk space and try again.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="brief-form flex min-h-0 flex-col" autoComplete="off" spellCheck={false}>
      <div className="px-5 pt-5">
        <Dialog.Title className="text-[16px] font-medium tracking-[-0.015em] text-foreground">{meeting ? 'Edit meeting' : 'New meeting'}</Dialog.Title>
        <Dialog.Description className="mt-1 text-[11.5px] leading-4 text-muted-foreground">
          {isTauri() ? 'Your details stay on this device until you delete the meeting.' : 'Refreshing this page clears your details.'}
        </Dialog.Description>
      </div>
      <div className="overflow-y-auto px-5 py-4 text-[12px] font-medium">
        <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-3 flex items-center gap-2 text-[12.5px] font-medium text-foreground"><BriefcaseBusiness size={14} className="text-muted-foreground" /> Position</legend>
          <label>Job role<input {...field('role')} maxLength={120} placeholder="Backend engineer" /></label>
          <label>Company (optional)<input {...field('company')} maxLength={100} /></label>
          <label className="sm:col-span-2">Job description
            <textarea {...field('description')} rows={3} maxLength={20000} placeholder="Paste the job description, including responsibilities and requirements" />
          </label>
          <label>Required skills<input {...field('skills')} maxLength={800} placeholder="Python, SQL, AWS" /></label>
          <label>Required experience<input {...field('experience')} maxLength={300} placeholder="3+ years in backend development" /></label>
        </fieldset>
        <div className="mt-5 border-t pt-4"
          onDragOver={event => { event.preventDefault(); setDragging(true) }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false) }}
          onDrop={event => {
            event.preventDefault()
            setDragging(false)
            const files = event.dataTransfer.files
            if (files.length === 1) void importFile(files[0])
            else setError('Drop one PDF or TXT file at a time.')
          }}>
          <div className="flex items-center justify-between">
            <label htmlFor="resume" className="flex items-center gap-2 text-[12.5px] font-medium text-foreground"><FileText size={14} className="text-muted-foreground" /> Resume</label>
            <input hidden type="file" aria-label="Import resume" ref={upload} accept=".pdf,.txt"
              onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void importFile(file)
              }} />
            <Button type="button" variant="ghost" size="sm" disabled={importing || saving} onClick={() => upload.current?.click()}>
              <Paperclip /> {importing ? 'Importing…' : fileName ? 'Replace file' : 'Import PDF or TXT'}
            </Button>
          </div>
          {fileName && <div className="mt-1.5 flex items-center justify-between gap-3 rounded-[5px] border border-[var(--border-subtle)] bg-workspace px-2.5 py-1.5 text-[11.5px]">
            <span className="truncate text-muted-foreground">{fileName}</span>
            <button
              type="button"
              disabled={importing || saving}
              onClick={() => {
                setFileName('')
                setDraft({ ...draft, resume: '' })
                setError('')
              }}
              className="shrink-0 font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
            >
              Remove
            </button>
          </div>}
          <textarea id="resume" {...field('resume')} readOnly={importing} rows={4} maxLength={resumeLimit}
            spellCheck={false} className={input + (dragging ? " ring-2 ring-primary" : " border-dashed")}
            placeholder="Drop a PDF or TXT file here, or paste your resume." />
        </div>
        <div className="mt-4">
          <label htmlFor="local-memory">Local memory (optional)</label>
          <textarea id="local-memory" {...field('memory')} rows={2} maxLength={4000} aria-describedby="memory-help"
            placeholder="Add one verified project fact or outcome per line." />
          <p id="memory-help" className="mt-1 text-[11px] font-normal text-muted-foreground">
            Only Local AI uses these facts for this brief. Clear and save to forget them. Leave out secrets and interview transcripts.
          </p>
        </div>
      </div>
      <div className="border-t border-[var(--border-card)] px-5 py-3">
        {error && <p role="alert" className="mb-2.5 text-[12px] text-red-400">{error}</p>}
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" className="h-8" disabled={saving} onClick={onCancel}>Cancel</Button>
          <Button type="submit" className="h-8 px-3" disabled={importing || saving}>Save meeting <ArrowRight /></Button>
        </div>
      </div>
    </form>
  )
}
