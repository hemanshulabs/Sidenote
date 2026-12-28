import { isTauri } from '@tauri-apps/api/core'
import { currentMonitor, getCurrentWindow, LogicalSize, PhysicalPosition } from '@tauri-apps/api/window'
import { CircleHelp, GripVertical } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useAudio } from '@/features/audio/audio'
import { CaptureControls } from '@/features/audio/CaptureControls'
import { answerForQuestion, openingQuestion } from './answer'
import type { Meeting } from './meetings'
import { fonts, loadAppearance } from './appearance'
import { useLocalAnswer } from './localAnswer'
import { useMeetingContext } from './useMeetingContext'
import { AnswerContent } from './AnswerContent'
import './overlay.css'

const MIN_WIDTH = 360
const COLLAPSED_HEIGHT = 56
const MIN_OPEN_HEIGHT = 120
const SCREEN_MARGIN = 24
const RESIZE_EPSILON = 2

type OverlayProps = {
  meeting: Pick<Meeting, 'brief' | 'agent' | 'localAI' | 'cloudSlots' | 'cloudModel' | 'vectors'>
  title?: ReactNode
  testControls?: ReactNode
  onEnd: () => void | Promise<void>
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

export function Overlay({ meeting, title, testControls, onEnd }: OverlayProps) {
  const [hidden, setHidden] = useState(false)
  const [ending, setEnding] = useState(false)
  const phase = useAudio(state => state.phase)
  const changingCapture = useAudio(state => state.busy)
  const sourceKey = useAudio(({ phase, source }) => JSON.stringify([phase, source?.kind, source?.pid, source?.stamp]))
  const [manualSession] = useState(phase === 'idle')
  const testing = !!testControls
  const micTest = useAudio(state => testing && state.source?.kind === 'microphone')
  const detected = useAudio(state => (!title || micTest) && state.phase === 'live' ? state.question : null)
  const [appearance] = useState(loadAppearance)
  const { answerOnly, opacity, textSize, width, maxHeight } = appearance
  const appliedWidth = useRef<number | null>(null)
  const lastSize = useRef<{ width: number; height: number } | null>(null)
  const resizePending = useRef(false)
  const maxWorkHeight = useRef<number | null>(null)
  const header = useRef<HTMLElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const collapsed = hidden || ending
  useEffect(() => {
    const audio = useAudio.getState()
    if (collapsed && testing && !ending && (audio.phase !== 'idle' || audio.busy)) {
      void audio.control('stop')
    }
  }, [collapsed, testing, ending])
  const question = detected || (micTest ? '' : openingQuestion(meeting))
  const slots = meeting.cloudSlots
  const listening = (!title || micTest) && !collapsed && !changingCapture &&
    (phase === 'live' || (manualSession && phase === 'idle'))
  const context = useMeetingContext(meeting, question, sourceKey, listening)
  const generated = useLocalAnswer(
    meeting,
    context ? question : '',
    (!!meeting.localAI || !!slots?.length) && listening,
    slots,
    sourceKey,
    !!detected,
    context,
  )
  const answer = micTest && !detected
    ? (phase === 'live' ? 'Ask a question, then pause briefly.' : '')
    : generated?.text || (!context || generated?.phase === 'writing' ? '…' : answerForQuestion(context, question))

  // Track the current display work area so height resizing stays clamped and DPI-stable.
  useLayoutEffect(() => {
    if (!isTauri() || ending) return
    const desktop = getCurrentWindow()
    let cancelled = false
    void Promise.all([currentMonitor(), desktop.outerPosition()]).then(async ([monitor, position]) => {
      if (cancelled || !monitor) return
      const scale = monitor.scaleFactor || 1
      const area = monitor.workArea
      const maxW = Math.max(MIN_WIDTH, Math.floor(area.size.width / scale) - SCREEN_MARGIN * 2)
      const maxH = Math.max(MIN_OPEN_HEIGHT, Math.floor(area.size.height / scale) - SCREEN_MARGIN * 2)
      maxWorkHeight.current = maxH
      const targetW = clamp(Math.round(width), MIN_WIDTH, maxW)
      appliedWidth.current = targetW
      const currentH = lastSize.current?.height ?? Math.max(MIN_OPEN_HEIGHT, Math.round(window.innerHeight))
      const targetH = clamp(currentH, collapsed ? COLLAPSED_HEIGHT : MIN_OPEN_HEIGHT, maxH)
      const physW = Math.round(targetW * scale)
      const physH = Math.round(targetH * scale)
      const maxX = Math.max(area.position.x, area.position.x + area.size.width - physW)
      const maxY = Math.max(area.position.y, area.position.y + area.size.height - physH)
      const nextX = clamp(position.x, area.position.x, maxX)
      const nextY = clamp(position.y, area.position.y, maxY)
      if (nextX !== position.x || nextY !== position.y) {
        await desktop.setPosition(new PhysicalPosition(nextX, nextY))
      }
    }).catch(() => {})
    return () => { cancelled = true }
  }, [width, ending, collapsed])

  // Resize height smoothly with rAF coalescing and DPI tolerance so ResizeObserver cannot loop.
  useLayoutEffect(() => {
    if (!isTauri() || ending || !header.current) return
    const desktop = getCurrentWindow()
    let cancelled = false
    let frame = 0
    let pendingTarget: { width: number; height: number } | null = null

    async function flush() {
      if (cancelled || resizePending.current || !pendingTarget) return
      const target = pendingTarget
      pendingTarget = null
      const prev = lastSize.current
      if (prev && Math.abs(prev.width - target.width) < RESIZE_EPSILON && Math.abs(prev.height - target.height) < RESIZE_EPSILON) {
        return
      }
      resizePending.current = true
      try {
        await desktop.setSize(new LogicalSize(target.width, target.height))
        lastSize.current = target
      } catch {
        // Ignore transient window errors during teardown or monitor changes.
      } finally {
        resizePending.current = false
        if (!cancelled && pendingTarget) void flush()
      }
    }

    function measure() {
      if (cancelled) return
      const headerHeight = Math.ceil(header.current?.offsetHeight ?? 0)
      const contentHeight = collapsed ? 0 : Math.ceil(content.current?.scrollHeight ?? 0)
      const rawHeight = headerHeight + contentHeight + 2
      const screenCap = maxWorkHeight.current ?? maxHeight
      const cap = Math.max(COLLAPSED_HEIGHT, Math.min(maxHeight, screenCap))
      const targetHeight = collapsed
        ? COLLAPSED_HEIGHT
        : clamp(rawHeight, Math.min(MIN_OPEN_HEIGHT, cap), cap)
      const targetWidth = appliedWidth.current ?? Math.max(MIN_WIDTH, Math.round(window.innerWidth))
      const currentHeight = Math.round(window.innerHeight)
      const currentWidth = Math.round(window.innerWidth)
      const matchesViewport =
        Math.abs(currentHeight - targetHeight) < RESIZE_EPSILON &&
        Math.abs(currentWidth - targetWidth) < RESIZE_EPSILON
      const matchesLast = lastSize.current !== null &&
        Math.abs(lastSize.current.height - targetHeight) < RESIZE_EPSILON &&
        Math.abs(lastSize.current.width - targetWidth) < RESIZE_EPSILON
      if (matchesViewport || matchesLast) {
        lastSize.current = { width: targetWidth, height: targetHeight }
        return
      }
      pendingTarget = { width: targetWidth, height: targetHeight }
      void flush()
    }

    function schedule() {
      if (frame) cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }

    schedule()
    const observer = new ResizeObserver(schedule)
    observer.observe(header.current)
    if (content.current) observer.observe(content.current)
    return () => {
      cancelled = true
      if (frame) cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [collapsed, ending, maxHeight])

  useLayoutEffect(() => {
    scroll.current?.scrollTo({ top: 0 })
  }, [question, answerOnly])

  useEffect(() => {
    function control(event: Event) {
      if (ending) return
      const action = (event as CustomEvent).detail
      if (action === 'toggle') {
        setHidden(prev => !prev)
      } else if (action === 'up' || action === 'down') {
        scroll.current?.scrollBy({ top: action === 'up' ? -100 : 100 })
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.repeat) return
      setHidden(true)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('overlay-control', control)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('overlay-control', control)
    }
  }, [ending])

  const rgb = appearance.background.slice(1).match(/../g)?.map(hex => parseInt(hex, 16)).join(' ') ?? '13 14 16'
  const panel = {
    backgroundColor: `rgb(${rgb} / ${opacity}%)`,
    borderRadius: appearance.radius,
    '--overlay-width': width + 'px',
    '--overlay-height': maxHeight + 'px',
    '--overlay-font': fonts[appearance.font],
    '--overlay-accent': appearance.accent,
    '--overlay-padding': appearance.padding + 'px',
  } as CSSProperties

  return (
    <div className="overlay-stage" data-desktop={isTauri()}>
      <main
        aria-label="Meeting overlay"
        className="overlay-card meeting-overlay"
        style={panel}
        data-border={appearance.border}
        data-marker={appearance.marker}
        data-shaded={opacity < 60 || appearance.background !== '#0d0e10'}
        data-hidden={collapsed}
      >
        <header ref={header} data-tauri-drag-region>
          <div className="overlay-bar" data-tauri-drag-region>
            <div className="overlay-grip" title="Drag to move" data-tauri-drag-region>
              <GripVertical size={15} />
              <span data-tauri-drag-region>
                {collapsed ? 'Overlay hidden' : appearance.showRole && (title ?? meeting.brief.role)}
              </span>
            </div>
            {generated && (
              <span className="overlay-ai-status" role="status">
                {generated.cloud ? (generated.phase === 'writing' ? 'Groq…' : 'Groq draft')
                  : generated.phase === 'fallback' ? 'Resume only'
                  : generated.phase === 'writing' ? 'Local…' : 'Local draft'}
              </span>
            )}
            <CaptureControls compact />
            <div className="overlay-actions">
              <button
                type="button"
                className="overlay-hide"
                aria-label={hidden ? 'Show overlay' : 'Hide overlay'}
                title={hidden ? 'Show overlay' : 'Hide overlay (Esc)'}
                disabled={ending}
                onClick={() => setHidden(prev => !prev)}
              >
                {hidden ? 'Show' : 'Hide'}
              </button>
              <button
                type="button"
                className="overlay-end"
                title="End meeting"
                disabled={ending}
                onClick={() => {
                  setEnding(true)
                  void onEnd()
                }}
              >
                End
              </button>
            </div>
          </div>
        </header>

        {!collapsed && (
          <div ref={scroll} className="overlay-scroll">
            <div ref={content} className="overlay-content">
              {testControls}
              {!answerOnly && question && (
                <div
                  className="overlay-question"
                  style={{ color: appearance.question, fontSize: appearance.questionSize }}
                >
                  <CircleHelp size={14} />
                  <span id="overlay-question">{question}</span>
                </div>
              )}
              <div className="overlay-response">
                <div className="overlay-answer" aria-live="polite" aria-busy={generated?.phase === 'writing'} style={{
                  fontSize: textSize, fontWeight: appearance.weight, lineHeight: appearance.lineHeight,
                  color: appearance.answer, textAlign: appearance.centered ? 'center' : 'left',
                }}>
                  <AnswerContent text={answer} question={question} writing={generated?.phase === 'writing'} />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
