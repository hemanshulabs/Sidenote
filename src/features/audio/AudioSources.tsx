import { invoke } from '@tauri-apps/api/core'
import { CheckCircle2, ExternalLink, Headphones, Info, LoaderCircle, Monitor, Pause, Play, RefreshCw, Square } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useModelSetup } from '@/features/meetings/modelSetup'
import { cn } from '@/lib/utils'
import { message, phaseLabel, sourceName, useAudio, type Source, runOverlayPreflight } from './audio'

export function AudioSources({ back, preflight }: { back: () => void; preflight: () => Promise<void> }) {
  const supported = useAudio(state => state.supported)
  const phase = useAudio(state => state.phase)
  const error = useAudio(state => state.error)
  const busy = useAudio(state => state.busy)
  const control = useAudio(state => state.control)
  const [available, setAvailable] = useState<Source[]>([])
  const [selected, setSelected] = useState<Source>()
  const [consent, setConsent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [launching, setLaunching] = useState(false)
  const [testingOverlay, setTestingOverlay] = useState(false)
  const [issue, setIssue] = useState('')
  const idle = phase === 'idle'
  const waitingForSpeech = useModelSetup(state => state.status?.speech === false)
  const locked = !idle || busy || loading || launching || testingOverlay

  const hasMeet = available.some(item => item.kind === 'meet')
  const hasZoom = available.some(item => item.kind === 'zoom')

  const refresh = useCallback(async (launch = false) => {
    setLoading(true)
    if (launch) setLaunching(true)
    setIssue('')
    setSelected(undefined)
    setConsent(false)
    try {
      if (launch) {
        await invoke('open_meet')
        await new Promise(resolve => setTimeout(resolve, 1200))
      }
      const results = await invoke<Source[]>('audio_sources')
      setAvailable(results)
      if (launch) {
        const meet = results.find(item => item.kind === 'meet')
        if (!meet) setIssue(message('launch_failed'))
        setSelected(meet)
      }
    } catch (code) {
      setAvailable([])
      setIssue(message(code))
    } finally {
      setLoading(false)
      setLaunching(false)
    }
  }, [])

  useEffect(() => {
    if (!supported) return
    const timer = window.setTimeout(() => void refresh(), 0)
    return () => window.clearTimeout(timer)
  }, [supported, refresh])

  const readinessHint = waitingForSpeech ? 'Finish English transcription setup before starting capture.' : !selected
    ? 'Select an audio source to continue.'
    : !consent
      ? 'Confirm you have permission to start.'
      : 'Ready to start capture.'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[23px] font-medium tracking-[-0.02em] text-foreground">Audio sources</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Choose an app and check your overlay before the call.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={back}>Back to Meetings</Button>
      </div>

      <section className="space-y-5 border-t border-[var(--border-subtle)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Headphones size={15} className="text-muted-foreground" />
            <div>
              <h3 className="text-[13px] font-medium text-foreground">Meeting audio</h3>
              <p className="text-[11.5px] text-muted-foreground">
                Sidenote listens to the app you choose. Your microphone stays off.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground">
              <span
                className={cn(
                  'size-[6px] rounded-[2px]',
                  phase === 'live' ? 'bg-[var(--ready)]' : phase === 'paused' || phase === 'starting' ? 'bg-amber-400' : 'bg-muted-foreground/45',
                )}
              />
              {phaseLabel[phase]}
            </span>
            {supported && idle && (
              <Button variant="ghost" size="sm" aria-busy={loading && !launching} disabled={locked} onClick={() => void refresh()}>
                <RefreshCw className={cn(loading && !launching && 'motion-safe:animate-spin')} /> Refresh
              </Button>
            )}
          </div>
        </div>

        {supported === null ? (
          <p className="text-[12px] text-muted-foreground">Checking audio availability…</p>
        ) : !supported ? (
          <div className="section-tray">
            <div className="section-head">
              <span>Capture meeting audio on Windows</span>
            </div>
            <div className="section-body p-3.5 text-[11.5px] leading-5 text-muted-foreground">
              Open Sidenote for Windows to capture meeting audio. You can still try the overlay here.
            </div>
          </div>
        ) : idle ? (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[12px] font-medium text-foreground">
                <span className="flex size-5 items-center justify-center rounded-[5px] bg-secondary text-[10.5px] font-medium text-muted-foreground">1</span>
                <span>Open your meeting app</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="section-tray section-tray-interactive flex flex-col">
                  <div className="section-head">
                    <span className="text-foreground/90">Google Meet (Chrome)</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                      <span aria-hidden="true" className={cn('size-[6px] rounded-[2px]', hasMeet ? 'bg-[var(--ready)]' : 'bg-muted-foreground/45')} />
                      <span className={hasMeet ? 'text-foreground/85' : 'text-muted-foreground'}>{hasMeet ? 'Detected' : 'Not open'}</span>
                    </span>
                  </div>
                  <div className="section-body flex flex-1 flex-col justify-between gap-3 p-3.5">
                    <p className="text-[11.5px] leading-5 text-muted-foreground">
                      Join your call in the separate Chrome window. Keep other tabs in your usual browser window.
                    </p>
                    {!hasMeet && (
                      <Button variant="secondary" size="sm" className="self-start" aria-busy={launching} disabled={locked} onClick={() => void refresh(true)}>
                        {launching && <LoaderCircle className="motion-safe:animate-spin" />}
                        Open Meet {!launching && <ExternalLink />}
                      </Button>
                    )}
                  </div>
                </div>

                <div className="section-tray section-tray-interactive flex flex-col">
                  <div className="section-head">
                    <span className="text-foreground/90">Zoom desktop app</span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                      <span aria-hidden="true" className={cn('size-[6px] rounded-[2px]', hasZoom ? 'bg-[var(--ready)]' : 'bg-muted-foreground/45')} />
                      <span className={hasZoom ? 'text-foreground/85' : 'text-muted-foreground'}>{hasZoom ? 'Detected' : 'Not open'}</span>
                    </span>
                  </div>
                  <div className="section-body flex-1 p-3.5">
                    <p className="text-[11.5px] leading-5 text-muted-foreground">
                      Open Zoom on your desktop, then select Refresh.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px] font-medium text-foreground">
                  <span className="flex size-5 items-center justify-center rounded-[5px] bg-secondary text-[10.5px] font-medium text-muted-foreground">2</span>
                  <span>Choose an audio source</span>
                </div>
                {available.length > 0 && (
                  <span className="text-[11.5px] text-muted-foreground">
                    {available.length} {available.length === 1 ? 'source found' : 'sources found'}
                  </span>
                )}
              </div>

              {available.length > 0 ? (
                <div className="space-y-2">
                  {available.map(item => {
                    const isSelected = selected === item
                    return (
                      <label
                        key={item.stamp + item.pid}
                        className={cn(
                          'flex cursor-pointer items-center justify-between gap-3 rounded-[8px] border px-3.5 py-2.5 text-[12.5px] transition-colors duration-150',
                          isSelected ? 'border-[var(--accent-soft-border)] bg-[var(--accent-soft)]' : 'section-body hover:border-[var(--border-card-hover)]',
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="source"
                            className="accent-[var(--accent-toggle)]"
                            disabled={locked}
                            checked={isSelected}
                            onChange={() => {
                              setSelected(item)
                              setConsent(false)
                            }}
                          />
                          <span>
                            <span className="font-medium text-foreground">{sourceName(item)}</span>
                            <span className="block text-[11px] text-muted-foreground">
                              {item.kind === 'meet' ? 'Separate Chrome window' : 'Zoom desktop app'}
                            </span>
                          </span>
                        </span>
                        <span
                          className={cn(
                            'rounded-[4px] px-2 py-0.5 font-mono text-[10.5px]',
                            isSelected
                              ? 'bg-[var(--accent-blue)] text-white'
                              : 'bg-secondary text-muted-foreground',
                          )}
                        >
                          Process {item.pid}
                        </span>
                      </label>
                    )
                  })}
                </div>
              ) : (
                <div className="section-tray">
                  <div className="section-body flex flex-col items-center px-4 py-7 text-center">
                    <Headphones size={18} strokeWidth={1.6} className="mb-2 text-muted-foreground" />
                    <p className="text-[12.5px] font-medium text-foreground">No meeting apps found</p>
                    <p className="mt-1 text-[11.5px] text-muted-foreground">
                      {loading
                        ? 'Scanning for Google Meet and Zoom…'
                        : 'Select Open Meet, or open Zoom and select Refresh.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="section-tray">
              <div className="section-head justify-start">
                <span className="text-foreground/90">Review and start</span>
              </div>
              <div className="section-body space-y-3 p-3.5">

              <div className="flex items-start gap-2 text-[11.5px] leading-5 text-muted-foreground">
                <Info size={13} className="mt-1 shrink-0" />
                <p>
                  Sidenote captures all audio from the selected app, including notifications and shared media. If installed, the English speech model transcribes it on this device. Sidenote doesn’t save audio or send it to the cloud.
                </p>
              </div>

              <label className={cn('flex items-center gap-2.5 text-[12px]', !selected && 'opacity-50')}>
                <input
                  type="checkbox"
                  className="accent-[var(--accent-toggle)]"
                  disabled={!selected || locked}
                  checked={consent}
                  onChange={event => setConsent(event.target.checked)}
                />
                <span>I have permission to capture and transcribe this meeting’s audio.</span>
              </label>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  aria-busy={busy}
                  disabled={!selected || !consent || locked || waitingForSpeech}
                  onClick={() => {
                    void control('start', selected, consent)
                    setConsent(false)
                  }}
                >
                  {busy && <LoaderCircle className="motion-safe:animate-spin" />}
                  Start capture
                </Button>
                <span className="text-[11.5px] text-muted-foreground">{readinessHint}</span>
              </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <CaptureStatus />

            <div className="flex flex-wrap items-center gap-2">
              {(phase === 'paused' || phase === 'live') && (
                <Button
                  aria-busy={busy}
                  disabled={busy}
                  variant={phase === 'paused' ? 'primary' : 'secondary'}
                  onClick={() => void control(phase === 'paused' ? 'resume' : 'pause', undefined, true)}
                >
                  {busy ? <LoaderCircle size={14} className="motion-safe:animate-spin" /> : phase === 'paused' ? <Play size={14} /> : <Pause size={14} />}
                  {phase === 'paused' ? 'Resume' : 'Pause'}
                </Button>
              )}
              <Button aria-busy={busy} disabled={busy} variant="outline" onClick={() => void control('stop')}>
                {busy ? <LoaderCircle size={13} className="motion-safe:animate-spin" /> : <Square size={13} />}
                {error ? 'Reset' : 'Stop'}
              </Button>
              <span className="text-xs text-muted-foreground">
                Stop capture to choose a different app.
              </span>
            </div>
          </div>
        )}

        {(error || issue) && <p className="text-sm text-red-400" role="alert">{error || issue}</p>}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] py-6">
        <div className="max-w-lg space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-medium text-foreground">Screen sharing</h3>
            <span className="rounded-[5px] border border-[var(--border-popover)] px-1.5 py-[1px] text-[10px] font-medium text-muted-foreground">
              Before you share
            </span>
          </div>
          <p className="text-[11.5px] leading-5 text-muted-foreground">
            Check the sample overlay or start a microphone test. Your microphone stays off until you select an input and start it.
          </p>
          {!idle && (
            <p className="pt-1 text-[11.5px] text-muted-foreground">
              Stop audio capture to test the overlay.
            </p>
          )}
        </div>
        <Button
          aria-busy={testingOverlay}
          disabled={locked}
          variant="secondary"
          onClick={() => {
            void runOverlayPreflight(preflight, setTestingOverlay, setIssue)
          }}
        >
          {testingOverlay ? <LoaderCircle className="motion-safe:animate-spin" /> : <Monitor />} Test overlay
        </Button>
      </section>
    </div>
  )
}

function CaptureStatus() {
  const source = useAudio(state => state.source)
  const phase = useAudio(state => state.phase)
  const level = useAudio(state => state.level)
  const speech = useAudio(state => state.speech)
  return (
    <div className="rounded-[6px] border border-[var(--border-card)] bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex items-center gap-2">
          <CheckCircle2 size={15} className={phase === 'live' ? 'text-emerald-500' : 'text-muted-foreground'} />
          <span className="font-medium">
            {source ? sourceName(source) : 'Meeting audio'}
          </span>
          {source && (
            <span className="rounded-md border bg-card px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              Process {source.pid}
            </span>
          )}
        </div>
        <span className="min-w-[10ch] text-right font-mono text-xs text-muted-foreground">
          {phase === 'live' ? `${level}% level` : phaseLabel[phase]}
        </span>
      </div>

      <div className="grid grid-cols-24 gap-1" aria-hidden="true">
        {Array.from({ length: 24 }, (_, index) => {
          const threshold = ((index + 1) / 24) * 100
          const active = level >= threshold
          return (
            <span
              key={index}
              className={cn(
                'h-2.5 rounded-xs transition-colors duration-100',
                active ? 'bg-emerald-500' : 'bg-secondary',
              )}
            />
          )
        })}
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        {phase === 'live' && (speech ? 'Transcribing in English. Activate a meeting to see questions in the overlay.' : 'Audio levels are available, but transcription is off.')}
        {phase === 'paused' && 'Audio capture is paused. Resume to reconnect to the same app.'}
        {phase === 'starting' && 'Connecting to the selected app…'}
      </p>
    </div>
  )
}
