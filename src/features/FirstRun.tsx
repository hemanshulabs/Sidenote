import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { ArrowRight, AudioLines, Brain, Check, CircleAlert, CircleCheck, LoaderCircle, Cpu, HardDrive, MemoryStick, ShieldCheck, Cloud, Download, RefreshCw, X, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { BrandMark } from '@/components/BrandMark'
import { observeModels, retrySetup, useModelSetup } from './meetings/modelSetup'

const checks = [
  { key: 'processor', name: 'Processor', icon: Cpu, problem: 'Could not read the processor configuration.' },
  { key: 'memory', name: 'Memory', icon: MemoryStick, problem: 'Could not read installed memory.' },
  { key: 'storage', name: 'Model storage', icon: HardDrive, problem: 'Check that the local app folder is writable.' },
] as const
const size = (value: number) => (value / 1024).toFixed(1) + ' GiB'
const steps = ['System', 'Models', 'Consent']
const titles = ['System check', 'Install local models', 'Privacy and consent']

function Panel({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border overflow-hidden rounded-lg border border-[var(--border-strong)] bg-workspace">{children}</div>
}

function SetupRow({ icon: Icon, title, description, children }: {
  icon: LucideIcon; title: string; description?: string; children?: ReactNode
}) {
  return <div className="flex min-h-[50px] items-center gap-3 px-3.5 py-3 [@media(min-height:500px)]:py-4">
    <Icon size={16} className="shrink-0 text-muted-foreground" />
    <div className="min-w-0 flex-1">
      <p className="font-medium">{title}</p>
      {description && <p className="mt-0.5 text-[11.5px] leading-[17px] text-muted-foreground">{description}</p>}
    </div>
    {children}
  </div>
}

function Progress({ label, value, max }: { label: string; value?: number; max: number }) {
  return <div className="h-1 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemax={max}>
    <div className="h-full origin-left rounded-full bg-primary motion-safe:transition-transform" style={{ transform: 'scaleX(' + ((value ?? 0) / max) + ')' }} />
  </div>
}

export function FirstRun({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0)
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
    Promise.all([invoke<number>('system_check', { check: current.key }), visible])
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
    if (step < 2) return setStep(step + 1)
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
    : step === 2 ? 'Open Sidenote'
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
    'These checks run locally. Your device details stay private.',
    ready ? 'Both models are installed and ready for offline use.' : 'Transcribe audio and draft answers offline with these two models.',
    'Review how Sidenote handles audio and meeting information.',
  ]
  const percent = status?.running ? status.progress : null

  return <main className="flex h-dvh flex-col overflow-hidden rounded-xl border border-[var(--border-popover)] bg-card text-xs text-foreground">
    <header data-tauri-drag-region className="flex h-12 shrink-0 items-center justify-between pl-5 pr-3">
      <span className="pointer-events-none flex items-center gap-2 font-medium tracking-tight">
        <BrandMark size={20} /> <span className="translate-y-[0.5px] leading-none">Sidenote</span>
        <span className="h-3 w-px bg-[var(--border-popover)]" />
        <span className="font-normal text-muted-foreground">Setup</span>
      </span>
      <Button variant="ghost" size="icon" aria-label="Close setup" onClick={() => void getCurrentWindow().close()}><X /></Button>
    </header>

    <ol aria-label="Setup steps" className="flex shrink-0 items-center px-6 pb-2 pt-3">
      {steps.map((name, index) => <li key={name} aria-current={step === index ? 'step' : undefined}
        className={'flex items-center gap-2 font-medium last:flex-none flex-1 ' + (index > step ? 'text-muted-foreground' : '')}>
        <span className={'grid size-5 place-items-center rounded-full text-[11px] tabular-nums ' +
          (index === step ? 'bg-primary text-white' : index < step ? 'bg-primary/15 text-primary' : 'border border-[var(--border-popover)]')}>
          {index < step ? <Check size={12} strokeWidth={2.5} /> : index + 1}
        </span>
        {name}
        {index < 2 && <span className={'mx-3 h-px flex-1 ' + (index < step ? 'bg-primary' : 'bg-[var(--border-popover)]')} />}
      </li>)}
    </ol>

    <section key={step} className="view-enter min-h-0 flex-1 overflow-y-auto px-6 py-2 [@media(min-height:500px)]:py-6">
      <h1 className="text-[18px] font-medium leading-6 tracking-[-0.02em]">{titles[step]}</h1>
      <p className="mb-4 mt-1 [@media(min-height:500px)]:mb-5 leading-[18px] text-muted-foreground">{descriptions[step]}</p>
      {step === 0 && <>
        <Panel>
          {checks.map(({ key, name, icon }, index) => {
            const done = index < results.length
            const active = index === results.length
            const warning = done ? warnings[index] : active && failure
            return <SetupRow key={key} icon={icon} title={name}>
              <span className="text-right text-[11.5px] tabular-nums text-muted-foreground">
                {done ? details[index] : active ? failure ? 'Failed' : 'Checking…' : 'Waiting'}
              </span>
              {warning ? <CircleAlert size={15} className="text-amber-500" />
                : done ? <CircleCheck size={15} className="text-[var(--ready)]" />
                : active ? <LoaderCircle size={15} className="text-primary motion-safe:animate-spin" />
                : <span className="size-[15px] rounded-full border border-[var(--border-popover)]" />}
            </SetupRow>
          })}
        </Panel>
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-[11.5px]" role="status">
            <span>{failure ? 'Check interrupted' : complete ? warnings.some(Boolean) ? 'Review recommendations' : 'Ready to install local models' : 'Checking ' + current.name.toLowerCase() + '…'}</span>
            <span className="tabular-nums text-muted-foreground">{results.length} of {checks.length} complete</span>
          </div>
          <Progress label="System checks" value={results.length} max={checks.length} />
        </div>
      </>}
      {step === 1 && <>
        <Panel>
          {([[AudioLines, 'Speech recognition', 'Whisper.cpp · English tiny and Silero VAD', status?.speech],
            [Brain, 'Local answers', 'Qwen 2.5 · 0.5B Instruct', status?.answers]] as const).map(([icon, name, description, done]) =>
            <SetupRow key={name} icon={icon} title={name} description={description}>
              <span className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
                {done ? <>Installed <CircleCheck size={15} className="text-[var(--ready)]" /></> : 'Pending'}
              </span>
            </SetupRow>)}
        </Panel>
        <div role="status" className="mt-4 space-y-2 text-[11.5px] leading-[18px]">
          {busy && !ready ? <>
            <span className="flex items-center gap-2"><LoaderCircle size={14} className="text-primary motion-safe:animate-spin" />Installing package{percent != null && ' · ' + percent + '%'}</span>
            {percent != null && <Progress label="Current package" value={percent} max={100} />}
          </> : !ready && (requested || error) ? <p role="alert">Setup incomplete. Check your connection and free disk space, then retry.</p>
            : !ready && <p className="flex items-start gap-2 text-muted-foreground">
              <Download size={14} className="mt-0.5 shrink-0" />About 570 MB from GitHub and Hugging Face. Installed packages are reused.
            </p>}
        </div>
      </>}
      {step === 2 && <>
        <Panel>
          <SetupRow icon={AudioLines} title="Audio capture" description="Audio stays off until you start capture. Pause or stop at any time." />
          <SetupRow icon={Cloud} title="Local and cloud AI" description="Local AI runs on this device. Cloud AI needs approval to send questions and context to a provider." />
        </Panel>
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 leading-[18px]">
          <input type="checkbox" className="mt-0.5 size-3.5 shrink-0 accent-primary" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
          I will get permission before capturing audio and follow meeting rules.
        </label>
      </>}
      {failure && <p className="mt-3 text-[11.5px]" role="alert">{failure}</p>}
    </section>
    <footer className="flex shrink-0 items-center gap-2 border-t border-[var(--border-strong)] px-5 py-3">
      <Button variant="ghost" disabled={saving}
        onClick={() => { if (step) { setFailure(''); setStep(step - 1) } else void getCurrentWindow().close() }}>
        {step ? 'Back' : 'Quit'}
      </Button>
      <div className="flex-1" />
      {step === 0 && complete && <Button variant="secondary" className="h-8 px-3" onClick={restart}><RefreshCw />Check again</Button>}
      <Button className="h-8 px-3" aria-busy={buttonBusy} disabled={disabled} onClick={() => void advance()}>
        {buttonBusy
          ? <LoaderCircle className="motion-safe:animate-spin" />
          : step === 1 && !ready ? <Download /> : step === 2 ? <ShieldCheck /> : null}
        {label}{!buttonBusy && (step === 0 || (step === 1 && ready)) && <ArrowRight />}
      </Button>
    </footer>
  </main>
}
