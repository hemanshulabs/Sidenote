import { LoaderCircle, Pause, Play, Square } from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { phaseLabel, sourceName, useAudio } from './audio'

export function CaptureControls({ compact = false }: { compact?: boolean }) {
  const source = useAudio(state => state.source)
  const phase = useAudio(state => state.phase)
  const busy = useAudio(state => state.busy)
  const error = useAudio(state => state.error)
  const control = useAudio(state => state.control)
  if (phase === 'idle') return null

  const mic = source?.kind === 'microphone'
  const paused = phase === 'paused'
  const label = paused ? 'Resume capture' : 'Pause capture'
  const button = 'grid size-6 place-items-center rounded-md hover:bg-current/10 disabled:opacity-40'

  return (
    <div
      className={cn(
        'flex shrink-0 items-center gap-1.5 text-[11.5px]',
        !compact && 'surface-btn h-[28px] rounded-[7px] px-2.5',
      )}
      aria-label={mic ? 'Test microphone' : 'Meeting audio'}
      role="group"
    >
      <span className={phase === 'live' ? 'size-2 rounded-full bg-emerald-500' : 'size-2 rounded-full bg-amber-500'} />
      <span title={error ?? undefined} role="status" className="font-medium">
        {!compact && source && sourceName(source) + ' · '}{mic && compact && 'Mic '}{phaseLabel[phase]}
      </span>
      {phase === 'live' && <CaptureMeter mic={mic} />}
      {(phase === 'live' || paused) && (
        <Tooltip label={label} side="bottom">
          <button
            type="button"
            className={button}
            aria-label={label}
            aria-busy={busy}
            disabled={busy}
            onClick={() => void control(paused ? 'resume' : 'pause', undefined, paused)}
          >
            {busy ? <LoaderCircle size={12} className="motion-safe:animate-spin" /> : paused ? <Play size={12} /> : <Pause size={12} />}
          </button>
        </Tooltip>
      )}
      <Tooltip label={error ? 'Dismiss audio error' : 'Stop capture'} side="bottom">
        <button
          type="button"
          className={button}
          aria-label={error ? 'Dismiss audio error' : 'Stop capture'}
          aria-busy={busy}
          disabled={busy}
          onClick={() => void control('stop')}
        >
          {busy ? <LoaderCircle size={11} className="motion-safe:animate-spin" /> : <Square size={11} />}
        </button>
      </Tooltip>
    </div>
  )
}

function CaptureMeter({ mic }: { mic: boolean }) {
  const level = useAudio(state => state.level)
  return (
    <span
      role="meter"
      aria-label={mic ? 'Microphone level' : 'Playback level'}
      aria-valuenow={level}
      aria-valuemin={0}
      aria-valuemax={100}
      className="mx-0.5 flex items-center gap-0.5"
    >
      {Array.from({ length: 8 }, (_, index) => {
        const active = level >= (index + 1) * 12
        return (
          <span
            key={index}
            className={cn(
              'block h-2.5 w-1 rounded-xs transition-colors duration-100',
              active ? 'bg-emerald-500' : 'bg-current/15',
            )}
          />
        )
      })}
    </span>
  )
}
