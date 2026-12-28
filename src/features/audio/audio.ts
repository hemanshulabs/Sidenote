import { invoke } from '@tauri-apps/api/core'
import { create } from 'zustand'
import { shallow } from 'zustand/vanilla/shallow'
import { getRuntimeInfo } from '@/lib/runtime'

export type Source = { kind: 'meet' | 'zoom' | 'microphone'; pid: number; stamp: string }
export type Phase = 'idle' | 'starting' | 'live' | 'paused' | 'error'
type Action = 'test_mic' | 'start' | 'pause' | 'resume' | 'stop'
type Status = { speech?: boolean; question?: string | null; phase: Phase; source: Source | null; level: number; error: string | null }
const idle: Status = { speech: false, question: null, phase: 'idle', source: null, level: 0, error: null }

const messages: Record<string, string> = {
  mic_lost: 'Microphone unavailable. Check Windows microphone permissions and select your input again.',
  speech_missing: 'Finish local transcription setup first.',
  permission: 'Confirm you have permission to capture meeting audio.',
  chrome_missing: 'Install Google Chrome to open Meet from Sidenote.',
  launch_failed: 'We couldn’t open Meet. Close any Meet window opened by Sidenote and try again.',
  source_lost: 'The meeting app closed. Reopen it, then select Refresh.',
  unavailable: 'Windows couldn’t start capture. Check that your meeting app is playing audio and try again.',
  stream_lost: 'Audio stopped. Check your meeting app and restart capture.',
  disconnected: 'Sidenote lost the audio connection. Restart capture.',
  busy: 'Stop the current session before choosing a new source.',
}

export function message(code: unknown) {
  return typeof code === 'string' && Object.hasOwn(messages, code)
    ? messages[code] : 'Audio controls are unavailable. Restart Sidenote and try again.'
}

export const sourceName = (source: Source) => source.kind === 'microphone' ? 'Test microphone' : source.kind === 'meet' ? 'Google Meet' : 'Zoom'
export const phaseLabel = { idle: 'Off', starting: 'Starting', live: 'Listening', paused: 'Paused', error: 'Stopped' }

interface AudioStore extends Status {
  supported: boolean | null
  busy: boolean
  control: (action: Action, source?: Source, consent?: boolean) => Promise<void>
}

let revision = 0
export const useAudio = create<AudioStore>((set, get) => ({
  ...idle,
  supported: null,
  busy: false,
  control: async (action, source, consent = false) => {
    if (!get().supported || (get().busy && action !== 'stop')) return
    const id = ++revision
    set({ busy: true })
    try {
      const status = await invoke<Status>('audio_control', {
        action, source: source ?? null, consent,
      })
      if (id === revision) set({ ...status, busy: false })
    } catch (error) {
      if (id !== revision) return
      // Do not continue a session after a failed transition.
      await invoke('audio_control', { action: 'stop', source: null, consent: false }).catch(() => {})
      if (id === revision) set({ ...idle, phase: 'error', busy: false, error: message(error) })
    }
  },
}))

// The worker expires if the webview stops checking in. Levels and the latest detected question
// cross IPC. Ignore responses from before a pause, resume or stop.
export function observeAudio() {
  let disposed = false
  let pending = false
  let timer: ReturnType<typeof setInterval> | undefined
  async function poll() {
    const { phase, busy } = useAudio.getState()
    if (pending || busy || (phase !== 'live' && phase !== 'starting')) return
    pending = true
    const id = revision
    try {
      const status = await invoke<Status>('audio_status')
      if (!disposed && id === revision) {
        // IPC returns a new source object on each tick, even when only the meter changed.
        useAudio.setState(current => {
          const source = shallow(current.source, status.source) ? current.source : status.source
          const next = { ...current, ...status, source, error: status.error ? message(status.error) : null }
          return shallow(current, next) ? current : next
        })
      }
    } catch {
      if (!disposed && id === revision) {
        useAudio.setState({ ...idle, phase: 'error', error: message('disconnected') })
        await invoke('audio_control', { action: 'stop', source: null, consent: false }).catch(() => {})
      }
    } finally {
      pending = false
    }
  }
  void getRuntimeInfo().then(info => {
    if (disposed) return
    useAudio.setState({ supported: !!info?.audioCapture })
    if (info?.audioCapture) timer = setInterval(poll, 140)
  }).catch(() => {
    if (!disposed) useAudio.setState({ supported: false })
  })
  return () => {
    disposed = true
    clearInterval(timer)
  }
}

export const PREFLIGHT_ERROR = 'We couldn’t open the test overlay. Please try again.'

export async function runOverlayPreflight(
  preflight: () => Promise<void>,
  setLoading: (loading: boolean) => void,
  setIssue: (issue: string) => void,
) {
  setLoading(true)
  try {
    await preflight()
  } catch {
    setIssue(PREFLIGHT_ERROR)
  } finally {
    setLoading(false)
  }
}
