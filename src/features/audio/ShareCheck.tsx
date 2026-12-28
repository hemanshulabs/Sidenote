import { invoke } from '@tauri-apps/api/core'
import { LoaderCircle } from 'lucide-react'
import { useAudio, type Source } from './audio'
import { useSlots } from '../meetings/useSlots'
import { useMeetings } from '../meetings/meetings'
import { useModelSetup, retrySetup } from '../meetings/modelSetup'
import { useEffect, useMemo, useState } from 'react'
import { emptyBrief, prepareAgent } from '@/features/meetings/agent'
import { Overlay } from '@/features/meetings/Overlay'

// Default to a synthetic brief. A selected brief is used only for the test.
const brief = {
  ...emptyBrief,
  role: 'data engineer',
  skills: 'SQL',
  resume: 'Built SQL pipelines that brought product and billing data together for our analytics team.',
}
const sample = { brief, agent: prepareAgent(brief) }

function TestTitle() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(n => n + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
  return <span className="tabular-nums" data-tauri-drag-region>Test overlay · {time}</span>
}

export function ShareCheck({ close }: { close: () => void }) {
  const phase = useAudio(state => state.phase)
  const supported = useAudio(state => state.supported)
  const busy = useAudio(state => state.busy)
  const control = useAudio(state => state.control)
  const { status, starting } = useModelSetup()
  const { slots } = useSlots()
  const meetings = useMeetings(state => state.meetings)
  const [devices, setDevices] = useState<[Source, string][] | null>(null)
  const [selected, setSelected] = useState('')
  const [briefId, setBriefId] = useState('')
  const [provider, setProvider] = useState('local')
  const [loading, setLoading] = useState(false)
  const cloud = provider !== 'local'
  const active = phase !== 'idle'
  const source = devices?.find(([m]) => m.stamp === selected)?.[0]
  const meeting = useMemo(() => ({
    ...(meetings.find(m => m.id === briefId) ?? sample),
    localAI: !!status?.answers,
    cloudSlots: cloud ? slots : undefined,
    cloudModel: provider === '120b' ? '120b' as const : '20b' as const,
  }), [briefId, meetings, status?.answers, cloud, slots, provider])

  async function listInputs() {
    setLoading(true)
    setSelected('')
    try {
      const result = await invoke<[Source, string][]>('test_microphones')
      setDevices(result ?? [])
    } catch {
      setDevices([])
    } finally { setLoading(false) }
  }

  const controls = supported ? (
    <div className="mic-test">
      {active ? (
        <span role="status">{phase === 'error' ? 'Microphone stopped. Check input permissions and transcription setup.'
          : phase === 'paused' ? 'Microphone paused'
          : phase === 'starting' ? 'Starting microphone...'
          : 'Microphone on'}{cloud ? ' / Groq ' + provider.toUpperCase() : ' / Local AI'}</span>
      ) : devices === null ? (
        <button aria-busy={loading || busy} disabled={loading || busy} onClick={() => void listInputs()} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          {loading && <LoaderCircle size={13} className="motion-safe:animate-spin" />}
          Test microphone
        </button>
      ) : (
        <>
          <div className="mic-fields">
            <select aria-label="Test microphone" value={selected} onChange={e => setSelected(e.target.value)}>
              <option value="">{devices.length ? 'Select microphone' : 'No inputs found'}</option>
              {devices.map(([m, name], i) => <option key={m.stamp} value={m.stamp}>{i+1}. {name}</option>)}
            </select>
            <button aria-busy={loading || busy} disabled={loading || busy} onClick={() => void listInputs()} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              {loading && <LoaderCircle size={13} className="motion-safe:animate-spin" />}
              Refresh
            </button>
          </div>
          <div className="mic-fields">
            <select aria-label="Test brief" value={briefId} onChange={e => setBriefId(e.target.value)}>
              <option value="">Sample brief</option>
              {meetings.filter(m => !m.ended).map(m => <option key={m.id} value={m.id} disabled={m.preparation !== 'ready'}>{m.brief.role}</option>)}
            </select>
            <select aria-label="Test answer model" value={provider} onChange={e => setProvider(e.target.value)}>
              <option value="local">Local AI</option>
              <option value="20b">Groq 20B</option>
              <option value="120b">Groq 120B</option>
            </select>
          </div>
          <span>Use invented questions with permission. Audio stays local. {cloud
            ? slots.length ? 'Groq receives detected questions, selected resume excerpts and a short job summary. Charges may apply.' : 'Add a Groq key in Settings > Preferences first.'
            : 'Answers stay on this device.'}</span>
          {(!status?.speech || (!cloud && !status?.answers)) ? (
            <button aria-busy={Boolean(starting || status?.running)} disabled={starting || status?.running} onClick={() => void retrySetup()} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              {(starting || status?.running) && <LoaderCircle size={13} className="motion-safe:animate-spin" />}
              Download local models
            </button>
          ) : (
            <button aria-busy={busy} disabled={!source || busy || loading || (cloud && !slots.length)}
              onClick={() => { if (source) void control('test_mic', source, true) }} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              {busy && <LoaderCircle size={13} className="motion-safe:animate-spin" />}
              {cloud ? 'Allow Groq and start microphone' : 'Start microphone'}
            </button>
          )}
        </>
      )}
    </div>
  ) : null

  return <Overlay meeting={meeting} title={<TestTitle />} testControls={controls} onEnd={async () => {
    if (useAudio.getState().phase !== 'idle' || useAudio.getState().busy) await control('stop')
    close()
  }} />
}
