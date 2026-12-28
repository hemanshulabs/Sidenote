import { invoke } from '@tauri-apps/api/core'
import {
  ArrowRight,
  AudioLines,
  Brain,
  CircleAlert,
  CircleCheck,
  Cloud,
  Cpu,
  Download,
  HardDrive,
  Laptop,
  LoaderCircle,
  MemoryStick,
  NotebookPen,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { BrandMark } from '@/components/BrandMark'
import { Button } from '@/components/ui/button'
import { observeModels, retrySetup, useModelSetup } from './meetings/modelSetup'

const checks = [
  { key: 'processor', name: 'Processor', icon: Cpu, problem: 'Could not read the processor configuration.' },
  { key: 'memory', name: 'Memory', icon: MemoryStick, problem: 'Could not read installed memory.' },
  { key: 'storage', name: 'Model storage', icon: HardDrive, problem: 'Check that the local app folder is writable.' },
] as const
const size = (value: number) => (value / 1024).toFixed(1) + ' GiB'
const titles = ['System check', 'Install local models', 'Privacy and consent']

function SetupRow({ icon: Icon, title, description, children }: {
  icon: LucideIcon; title: string; description?: string; children?: ReactNode
}) {
  return (
    <div className="flex min-h-12 items-center gap-3 py-3.5">
      <Icon size={16} className="shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-foreground">{title}</p>
        {description && (
          <p className="mt-0.5 text-[12px] leading-[18px] text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </div>
  )
}

function Progress({ label, value, max }: { label: string; value?: number; max: number }) {
  return (
    <div
      className="h-[3px] overflow-hidden rounded-full bg-secondary"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemax={max}
    >
      <div
        className="h-full origin-left rounded-full bg-primary motion-safe:transition-transform"
        style={{ transform: 'scaleX(' + ((value ?? 0) / max) + ')' }}
      />
    </div>
  )
}

export function FirstRun({
  onComplete,
  welcomeOnly = false,
  onStepChange,
}: {
  onComplete: () => void
  welcomeOnly?: boolean
  onStepChange?: (step: number) => void
}) {
  if (welcomeOnly) {
    return (
      <div className="view-enter w-full max-w-[448px]">
        <BrandMark size={38} />
        <h1 className="mt-5 text-[24px] font-medium leading-[1.2] tracking-[-0.025em] text-foreground">
          Welcome to Sidenote
        </h1>
        <div className="mt-6 divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
          <SetupRow
            icon={NotebookPen}
            title="Prepare for a meeting"
            description="Start with New meeting to organize the role, skills and experience you want to discuss."
          />
          <SetupRow
            icon={Laptop}
            title="On this device"
            description="This version supports meeting preparation. Audio capture, local models and saved workspaces require Windows."
          />
        </div>
        <div className="mt-6 flex justify-end">
          <Button className="h-9 px-4 text-[12.5px]" onClick={onComplete}>
            Done
          </Button>
        </div>
      </div>
    )
  }
  return <WindowsSetup onComplete={onComplete} onStepChange={onStepChange} />
}

function WindowsSetup({
  onComplete,
  onStepChange,
}: {
  onComplete: () => void
  onStepChange?: (step: number) => void
}) {
  const [step, setStep] = useState(0)

  function goToStep(next: number) {
    setStep(next)
    onStepChange?.(next)
  }
  const [attempt, setAttempt] = useState(0)
  const [results, setResults] = useState<number[]>([])
  const [failure, setFailure] = useState('')
  const [requested, setRequested] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [saving, setSaving] = useState(false)
  const { status, starting, error } = useModelSetup()
  const ready = status?.speech && status.answers
  const busy = starting || status?.running

  const complete = results.length === checks.length
  const current = checks[results.length]
  useEffect(() => {
    if (step === 1) return observeModels()
  }, [step])
  useEffect(() => {
    if (!current) return
    let active = true
    // Give each active row time to be read even when Windows responds immediately.
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550
    let timer = 0
    const visible = new Promise(resolve => { timer = window.setTimeout(resolve, delay) })
    // Let StrictMode discard its initial probe before sending a native request.
    const probe = Promise.resolve().then(() => active ? invoke<number>('system_check', { check: current.key }) : 0)
    Promise.all([probe, visible])
      .then(([value]) => {
        if (!active) return
        if (!Number.isSafeInteger(value) || value < 0) throw Error()
        setResults(previous => [...previous, value])
      })
      .catch(reason => {
        if (active) setFailure(reason === 'requires_x64' ? 'Sidenote requires Windows x64.' : current.problem)
      })
    return () => { active = false; window.clearTimeout(timer) }
  }, [attempt, current])

  function restart() {
    setFailure('')
    setResults([])
    setAttempt(value => value + 1)
  }

  async function advance() {
    setFailure('')
    if (step === 0 && !complete) return restart()
    if (step === 1 && !ready) {
      setRequested(true)
      return retrySetup()
    }
    if (step < 2) return goToStep(step + 1)
    setSaving(true)
    try {
      await invoke('finish_setup', { accepted })
      onComplete()
    } catch {
      setSaving(false)
      setFailure('Could not finish setup. Check the installed models and try again.')
    }
  }

  const label = step === 0 ? (failure ? 'Retry checks' : 'Continue')
    : step === 2 ? 'Done'
    : ready ? 'Continue' : requested ? 'Retry installation' : 'Install models'
  const buttonBusy = (step === 0 && !failure && !complete) || (step === 1 && !ready && busy) || (step === 2 && saving)
  const disabled = step === 0 ? !failure && !complete
    : step === 1 ? busy || (!status && !error) : saving || !accepted
  const warnings = [false, results[1] < 4096, !ready && results[2] < 1024]
  const details = [
    'Windows x64 · ' + results[0] + ' threads',
    size(results[1]) + (warnings[1] ? ' · 4 GiB recommended' : ''),
    size(results[2]) + ' free' + (warnings[2] ? ' · 1 GiB recommended' : ''),
  ]

  const descriptions = [
    'Let’s check that this computer can run Sidenote’s local models.',
    ready ? 'Both models are installed and ready for offline use.' : 'Transcribe audio and draft answers offline with these two models.',
    'Review how Sidenote handles audio and meeting information.',
  ]
  const percent = status?.running ? status.progress : null

  return (
    <div className="view-enter flex w-full max-w-[448px] flex-col">
      <div key={step} className="view-enter">
        <h1 className="text-[26px] font-medium leading-[1.18] tracking-[-0.028em] text-foreground">
          {titles[step]}
        </h1>
        <p className="mt-2 text-[13px] leading-[1.55] text-muted-foreground">
          {descriptions[step]}
        </p>

        <div className="mt-6">
          {step === 0 && (
            <>
              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {checks.map(({ key, name, icon }, index) => {
                  const done = index < results.length
                  const active = index === results.length
                  const warning = done ? warnings[index] : active && failure
                  return (
                    <SetupRow key={key} icon={icon} title={name}>
                      <span className="text-right text-[12px] tabular-nums text-muted-foreground">
                        {done ? details[index] : active ? failure ? 'Failed' : 'Checking…' : 'Waiting'}
                      </span>
                      {warning ? <CircleAlert size={15} className="shrink-0 text-amber-500" />
                        : done ? <CircleCheck size={15} className="shrink-0 text-[var(--ready)]" />
                        : active ? <LoaderCircle size={15} className="shrink-0 text-primary motion-safe:animate-spin" />
                        : <span className="size-[15px] shrink-0 rounded-full border border-[var(--border-popover)]" />}
                    </SetupRow>
                  )
                })}
              </div>
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-[12px]" role="status">
                  <span className="text-muted-foreground">
                    {failure ? 'Check interrupted' : complete ? warnings.some(Boolean) ? 'Review recommendations' : 'System check complete' : 'Checking ' + current.name.toLowerCase() + '…'}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{results.length} of {checks.length}</span>
                </div>
                <Progress label="System checks" value={results.length} max={checks.length} />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {([
                  [AudioLines, 'Speech recognition', 'Whisper.cpp · English tiny and Silero VAD', status?.speech],
                  [Brain, 'Local answers', 'Qwen 2.5 · 0.5B Instruct', status?.answers],
                ] as const).map(([icon, name, description, done]) => (
                  <SetupRow key={name} icon={icon} title={name} description={description}>
                    <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-muted-foreground">
                      {done ? <>Installed <CircleCheck size={15} className="text-[var(--ready)]" /></> : 'Pending'}
                    </span>
                  </SetupRow>
                ))}
              </div>
              <div role="status" className="mt-4 space-y-2 text-[12px] leading-[18px]">
                {busy && !ready ? (
                  <>
                    <span className="flex items-center gap-2 text-foreground">
                      <LoaderCircle size={14} className="text-primary motion-safe:animate-spin" />
                      Installing package{percent != null && ' · ' + percent + '%'}
                    </span>
                    {percent != null && <Progress label="Current package" value={percent} max={100} />}
                  </>
                ) : !ready && (requested || error) ? (
                  <p role="alert" className="text-[var(--destructive)]">
                    Setup incomplete. Check your connection and free disk space, then retry.
                  </p>
                ) : !ready && (
                  <p className="flex items-start gap-2 text-muted-foreground">
                    <Download size={14} className="mt-0.5 shrink-0" />
                    About 570 MB from GitHub and Hugging Face. Installed packages are reused.
                  </p>
                )}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                <SetupRow
                  icon={AudioLines}
                  title="Audio capture"
                  description="You control when audio starts, pauses and stops."
                />
                <SetupRow
                  icon={Cloud}
                  title="Local and cloud AI"
                  description="Local AI runs on this device. Cloud AI needs approval to send questions and context to a provider."
                />
              </div>
              <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-[12.5px] leading-[19px] text-foreground/90">
                <input
                  type="checkbox"
                  className="mt-[3px] size-3.5 shrink-0 accent-primary"
                  checked={accepted}
                  onChange={e => setAccepted(e.target.checked)}
                />
                <span>I will get permission before capturing audio and follow meeting rules.</span>
              </label>
            </>
          )}

          {failure && (
            <p
              className="mt-4 rounded-[7px] border border-[var(--destructive)]/25 bg-[var(--destructive)]/8 px-3.5 py-2.5 text-[12px] leading-5 text-[var(--destructive)]"
              role="alert"
            >
              {failure}
            </p>
          )}
        </div>
      </div>

      <div className="mt-7 flex items-center gap-2.5">
        {step > 0 && (
          <Button
            variant="secondary"
            className="h-9 px-3.5 text-[12.5px]"
            disabled={saving}
            onClick={() => { setFailure(''); goToStep(step - 1) }}
          >
            Back
          </Button>
        )}
        {step > 0 && <div className="flex-1" />}
        {step === 0 && complete && (
          <Button variant="secondary" className="h-9 flex-1 px-3.5 text-[12.5px]" onClick={restart}>
            <RefreshCw />Check again
          </Button>
        )}
        <Button
          className={step === 0 ? 'h-9 flex-1 px-4 text-[12.5px] disabled:opacity-60' : 'h-9 px-4 text-[12.5px] disabled:opacity-60'}
          aria-busy={buttonBusy}
          disabled={disabled}
          onClick={() => void advance()}
        >
          {buttonBusy
            ? <LoaderCircle className="motion-safe:animate-spin" />
            : step === 1 && !ready ? <Download /> : null}
          {label}
          {!buttonBusy && (step === 0 || (step === 1 && ready)) && <ArrowRight />}
        </Button>
      </div>
    </div>
  )
}
