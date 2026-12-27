import { isTauri } from '@tauri-apps/api/core'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, BriefcaseBusiness, FileText, LoaderCircle, Trash2, Upload } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { emptyBrief, parseSkills, type Brief } from './agent'
import { readResume, resumeLimit } from './resume'
import { useMeetings, type Meeting } from './meetings'

const input = 'mt-1.5 block w-full rounded-[7px] border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 py-2 text-[12px] font-normal leading-5 text-foreground placeholder:text-muted-foreground transition-colors focus:border-[var(--border-input-focus)] focus:outline-none'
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
  const hasResume = Boolean(fileName || draft.resume.trim())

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
      if (resume.length > resumeLimit) {
        setError('This file is too large. Upload a PDF or TXT file up to 5 MB and 20 pages.')
        return
      }
      setFileName(file.name)
      setDraft(previous => ({ ...previous, resume }))
    } catch {
      setError('We couldn’t read this file. Upload a TXT file or text-based PDF (up to 5 MB and 20 pages).')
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
      <div className="border-b border-[var(--border-subtle)] px-5 py-4 pr-12">
        <Dialog.Title className="text-[16px] font-medium leading-6 tracking-[-0.018em] text-foreground">{meeting ? 'Edit meeting' : 'New meeting'}</Dialog.Title>
        <Dialog.Description className="mt-0.5 text-[12px] leading-5 text-muted-foreground">
          {isTauri() ? 'Your details stay on this device until you delete the meeting.' : 'Refreshing this page clears your details.'}
        </Dialog.Description>
      </div>
      <div className="workspace-scroll overflow-y-auto px-5 py-4 text-[12px] font-medium">
        <fieldset className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-3 flex items-center gap-2 text-[12px] font-medium text-muted-foreground"><BriefcaseBusiness size={13} className="text-muted-foreground" /> Position</legend>
          <label>Job role<input {...field('role')} maxLength={120} placeholder="Backend engineer" /></label>
          <label>Company (optional)<input {...field('company')} maxLength={100} /></label>
          <label className="sm:col-span-2">Job description
            <textarea {...field('description')} rows={3} maxLength={20000} placeholder="Paste the job description, including responsibilities and requirements" />
          </label>
          <label>Required skills<input {...field('skills')} maxLength={800} placeholder="Python, SQL, AWS" /></label>
          <label>Required experience<input {...field('experience')} maxLength={300} placeholder="3+ years in backend development" /></label>
        </fieldset>

        <div
          className="mt-5 border-t border-[var(--border-subtle)] pt-4"
          onDragOver={event => { event.preventDefault(); setDragging(true) }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false) }}
          onDrop={event => {
            event.preventDefault()
            setDragging(false)
            const files = event.dataTransfer.files
            if (files.length === 1) void importFile(files[0])
            else setError('Drop one PDF or TXT file at a time.')
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-2 text-[12px] font-medium text-muted-foreground">
              <FileText size={13} className="text-muted-foreground" /> Resume
            </span>
            <input
              hidden
              type="file"
              aria-label="Import resume"
              ref={upload}
              accept=".pdf,.txt"
              onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) void importFile(file)
              }}
            />
          </div>

          {hasResume ? (
            <div className={`app-card-nested flex items-center justify-between gap-3 px-3.5 py-3 ${dragging ? 'border-[var(--accent-soft-border)] bg-[var(--accent-soft)]' : ''}`}>
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-[7px] border border-[var(--border-strong)] bg-[var(--bg-input)] text-muted-foreground">
                  <FileText size={14} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-medium text-foreground">
                    {fileName || 'Saved resume'}
                  </p>
                  <p className="text-[11px] font-normal text-muted-foreground">
                    {importing ? 'Reading file…' : 'Ready to match against this brief'}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-busy={importing}
                  aria-label={importing ? 'Importing resume' : 'Replace'}
                  disabled={importing || saving}
                  onClick={() => upload.current?.click()}
                >
                  {importing && <LoaderCircle className="motion-safe:animate-spin" />}
                  Replace
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove resume"
                  disabled={importing || saving}
                  onClick={() => {
                    setFileName('')
                    setDraft({ ...draft, resume: '' })
                    setError('')
                  }}
                >
                  <Trash2 size={13} />
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              aria-busy={importing}
              aria-label={importing ? 'Importing resume' : 'Upload PDF or TXT'}
              disabled={importing || saving}
              onClick={() => upload.current?.click()}
              className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed px-4 py-6 text-center transition-colors ${
                dragging
                  ? 'border-[var(--accent-soft-border)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-input)] hover:border-[var(--border-popover)] hover:bg-[var(--bg-card-nested)]'
              }`}
            >
              {importing
                ? <LoaderCircle size={16} className="text-muted-foreground motion-safe:animate-spin" />
                : <Upload size={16} className="text-muted-foreground" />}
              <span className="text-[12px] font-medium text-foreground">
                Upload PDF or TXT
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">
                Click to choose or drop a file here (up to 5 MB, 20 pages)
              </span>
            </button>
          )}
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
      <div className="border-t border-[var(--border-subtle)] px-5 py-3">
        {error && <p role="alert" className="mb-2.5 text-[12px] text-[var(--destructive)]">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="secondary" className="h-8 px-3" disabled={saving} onClick={onCancel}>Cancel</Button>
          <Button type="submit" className="h-8 px-3.5" aria-busy={saving} disabled={importing || saving}>
            {saving && <LoaderCircle className="motion-safe:animate-spin" />}
            Save meeting {!saving && <ArrowRight />}
          </Button>
        </div>
      </div>
    </form>
  )
}
