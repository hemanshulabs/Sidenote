import { useCallback, useEffect, useRef, useState } from 'react'

const MESSAGES = [
  'Launching Sidenote…',
  'Setting up your workspace…',
  'Preparing your session defaults…',
  'Ready to begin',
] as const

type PixelMote = {
  // Exact pixel position sampled from rendered text
  x: number
  y: number
  // Detached particle physics (active once now >= releaseAt)
  detached: boolean
  releaseAt: number // ms from start of dissolve
  age: number       // ms since detached
  life: number      // ms lifetime after detaching
  vx: number
  vy: number
  size: number
  alpha: number
  phase: number     // turbulence phase offset
  freq: number      // turbulence frequency
  color: string
  isEmber: boolean
}

const HOLD_MS = 1050
const SWEEP_MS = 520
const MAX_MOTE_LIFE_MS = 980

function detectInitialTheme(): 'dark' | 'light' {
  const attr = document.documentElement.dataset.theme
  if (attr === 'light' || attr === 'dark') return attr
  try {
    const saved = localStorage.getItem('sidenote.theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Storage may be disabled; fall back to OS preference.
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function LaunchScreen({
  ready,
  onDone,
}: {
  ready: boolean
  onDone: () => void
}) {
  const [theme] = useState<'dark' | 'light'>(detectInitialTheme)
  const [index, setIndex] = useState(0)
  // 'showing' = DOM text visible & crisp; 'dissolving' = canvas owns text erosion; 'hidden' = between lines
  const [textMode, setTextMode] = useState<'showing' | 'dissolving' | 'hidden'>('showing')
  const [exiting, setExiting] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const motesRef = useRef<PixelMote[]>([])
  const dissolveRafRef = useRef<number | null>(null)
  const reducedRef = useRef(
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const doneCalledRef = useRef(false)
  const readyRef = useRef(ready)
  useEffect(() => {
    readyRef.current = ready
  }, [ready])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const stopCanvas = useCallback(() => {
    if (dissolveRafRef.current !== null) {
      window.cancelAnimationFrame(dissolveRafRef.current)
      dissolveRafRef.current = null
    }
    motesRef.current = []
  }, [])

  const runDissolve = useCallback((text: string, onComplete: () => void) => {
    const canvas = canvasRef.current
    if (reducedRef.current || !canvas) {
      setTextMode('hidden')
      window.setTimeout(onComplete, 200)
      return
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const width = 420
    const height = 104
    const centerY = height / 2
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setTextMode('hidden')
      window.setTimeout(onComplete, 200)
      return
    }

    // Draw crisp text onto an offscreen canvas using exact same font metrics as the DOM <p>
    const off = document.createElement('canvas')
    off.width = width * dpr
    off.height = height * dpr
    const octx = off.getContext('2d')
    if (!octx) {
      setTextMode('hidden')
      window.setTimeout(onComplete, 200)
      return
    }
    octx.scale(dpr, dpr)
    octx.font = '500 13.5px "Inter Variable", system-ui, sans-serif'
    octx.textAlign = 'center'
    octx.textBaseline = 'middle'
    octx.fillStyle = '#000000'
    octx.fillText(text, width / 2, centerY)

    const raw = octx.getImageData(0, 0, off.width, off.height).data
    // Find exact horizontal bounds of the sentence so the wipe starts/ends right at the first/last letter
    let minX = off.width
    let maxX = 0
    for (let y = 0; y < off.height; y++) {
      for (let x = 0; x < off.width; x++) {
        if (raw[(y * off.width + x) * 4 + 3] > 60) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
        }
      }
    }
    const textSpan = Math.max(1, maxX - minX)

    const primaryInk = theme === 'light' ? '31, 31, 34' : '236, 236, 236'
    const softInk = theme === 'light' ? '94, 94, 102' : '156, 156, 156'
    const emberInk = theme === 'light' ? '217, 72, 15' : '234, 88, 12'
    const sparkInk = theme === 'light' ? '234, 88, 12' : '251, 146, 60'

    // Build a tinted native anti-aliased copy of the sentence for razor-sharp untouched letters
    const crisp = document.createElement('canvas')
    crisp.width = width * dpr
    crisp.height = height * dpr
    const crctx = crisp.getContext('2d')
    if (crctx) {
      crctx.scale(dpr, dpr)
      crctx.font = '500 13.5px "Inter Variable", system-ui, sans-serif'
      crctx.textAlign = 'center'
      crctx.textBaseline = 'middle'
      crctx.fillStyle = `rgb(${primaryInk})`
      crctx.fillText(text, width / 2, centerY)
    }

    // Sample finely (1.5 CSS px grid) for dense realistic dust motes detaching from the wave front
    const step = Math.max(1, Math.round(1.4 * dpr))
    const motes: PixelMote[] = []
    for (let y = 0; y < off.height; y += step) {
      for (let x = minX; x <= maxX; x += step) {
        const a = raw[(y * off.width + x) * 4 + 3]
        if (a < 55) continue
        const normX = (x - minX) / textSpan
        // Organic ragged erosion front sweeping left → right with per-pixel noise
        const edgeJitter = (Math.random() - 0.5) * 140 + Math.sin(y * 0.16) * 20
        const releaseAt = Math.max(0, normX * SWEEP_MS + edgeJitter)
        const r = Math.random()
        const isEmber = r < 0.09
        const color = isEmber
          ? (Math.random() < 0.45 ? sparkInk : emberInk)
          : (Math.random() < 0.72 ? primaryInk : softInk)

        motes.push({
          x,
          y,
          detached: false,
          releaseAt,
          age: 0,
          life: 540 + Math.random() * (MAX_MOTE_LIFE_MS - 540),
          // Gentle rightward-upward breeze carrying loosened dust away
          vx: (24 + Math.random() * 58) * dpr,
          vy: (-18 - Math.random() * 44) * dpr,
          size: (0.7 + Math.random() * 1.1) * dpr,
          alpha: Math.min(1, (a / 255) * (0.85 + Math.random() * 0.2)),
          phase: Math.random() * Math.PI * 2,
          freq: 2.2 + Math.random() * 2.8,
          color,
          isEmber,
        })
      }
    }

    // Cap particle count gracefully on very high-DPI screens so 60fps stays effortless
    const capped = motes.length > 1500
      ? motes.filter((_, i) => i % Math.ceil(motes.length / 1500) === 0)
      : motes

    motesRef.current = capped
    // Hand ownership of text rendering cleanly to canvas (no double-draw or flash)
    setTextMode('dissolving')

    const t0 = performance.now()
    let prev = t0
    let completed = false

    const tick = (now: number) => {
      const elapsed = now - t0
      const dt = Math.min(40, Math.max(1, now - prev)) / 1000
      prev = now

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Draw razor-sharp native anti-aliased untouched text strictly ahead of the erosion wave
      const waveX = minX + Math.min(1, elapsed / SWEEP_MS) * textSpan
      if (waveX < maxX + step && crctx) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(waveX, 0, canvas.width - waveX, canvas.height)
        ctx.clip()
        ctx.drawImage(crisp, 0, 0)
        ctx.restore()
      }

      let alive = waveX < maxX + step ? 1 : 0
      const list = motesRef.current
      for (let i = 0; i < list.length; i++) {
        const m = list[i]
        if (!m.detached && elapsed >= m.releaseAt) {
          m.detached = true
          m.age = elapsed - m.releaseAt
        } else if (m.detached) {
          m.age += dt * 1000
        }

        if (!m.detached) {
          alive++
          continue
        }
        if (m.age >= m.life) continue
        alive++

        // Detached mote drifting with soft curl turbulence, buoyancy, and drag
        const t = m.age / m.life
        const curlX = Math.cos(m.phase + t * m.freq) * 26 * dpr
        const curlY = Math.sin(m.phase * 1.3 + t * m.freq * 1.1) * 18 * dpr
        m.x += (m.vx + curlX) * dt
        m.y += (m.vy + curlY) * dt
        // Soft air drag & upward lift
        m.vx *= 0.976
        m.vy *= 0.978
        m.vy -= 12 * dpr * dt

        // Smooth fade + subtle shimmer for embers
        const shimmer = m.isEmber ? 0.8 + Math.sin(m.phase + t * 14) * 0.2 : 1
        const fade = Math.pow(1 - t, 1.65) * m.alpha * shimmer
        if (fade <= 0.01) continue

        // Shrink softly as motes evaporate
        const r = Math.max(0.45 * dpr, m.size * (1 - t * 0.42))
        ctx.fillStyle = `rgba(${m.color}, ${fade.toFixed(3)})`
        ctx.beginPath()
        ctx.arc(m.x, m.y, r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Let the next sentence start emerging smoothly right as the wave finishes eroding the old text
      if (!completed && elapsed >= SWEEP_MS + 320) {
        completed = true
        onComplete()
      }

      if (alive > 0) {
        dissolveRafRef.current = window.requestAnimationFrame(tick)
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        dissolveRafRef.current = null
      }
    }

    dissolveRafRef.current = window.requestAnimationFrame(tick)
  }, [theme])

  // Drive natural launch sequence & realistic erosion transitions (exits only once background is fully ready)
  useEffect(() => {
    if (reducedRef.current) return
    let cancelled = false
    let holdTimer = 0
    let exitTimer = 0

    const step = (current: number) => {
      holdTimer = window.setTimeout(() => {
        if (cancelled) return
        const isLast = current >= MESSAGES.length - 1
        // Exit smoothly only once the workspace + fonts + images + first paint are all ready behind us
        const canFinish = readyRef.current && (current >= 1 || isLast)

        runDissolve(MESSAGES[current], () => {
          if (cancelled) return
          if (canFinish) {
            setTextMode('hidden')
            setExiting(true)
            exitTimer = window.setTimeout(() => {
              if (!cancelled && !doneCalledRef.current) {
                doneCalledRef.current = true
                onDone()
              }
            }, 380)
          } else {
            const next = Math.min(MESSAGES.length - 1, current + 1)
            setIndex(next)
            setTextMode('showing')
            step(next)
          }
        })
      }, HOLD_MS)
    }

    step(0)
    return () => {
      cancelled = true
      window.clearTimeout(holdTimer)
      window.clearTimeout(exitTimer)
      stopCanvas()
    }
  }, [runDissolve, stopCanvas, onDone])

  // Reduced-motion clean exit once background is fully ready
  useEffect(() => {
    if (!reducedRef.current || !ready || doneCalledRef.current) return
    doneCalledRef.current = true
    const startExit = window.setTimeout(() => setExiting(true), 0)
    const finish = window.setTimeout(onDone, 200)
    return () => {
      window.clearTimeout(startExit)
      window.clearTimeout(finish)
    }
  }, [ready, onDone])

  return (
    <div
      data-tauri-drag-region
      data-theme={theme}
      data-exiting={exiting ? 'true' : 'false'}
      role="status"
      aria-live="polite"
      aria-label={MESSAGES[index]}
      className="launch-screen fixed inset-0 z-50 flex select-none flex-col items-center justify-center rounded-xl"
    >
      {/* Minimal circular loader (no inner icon) */}
      <svg
        viewBox="0 0 32 32"
        className="launch-ring pointer-events-none size-[28px] shrink-0"
        aria-hidden="true"
      >
        <circle
          cx="16"
          cy="16"
          r="13"
          fill="none"
          stroke="var(--launch-track)"
          strokeWidth="2"
        />
        <circle
          cx="16"
          cy="16"
          r="13"
          fill="none"
          stroke="var(--launch-accent)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="24 58"
        />
      </svg>

      {/* Pixel-matched canvas erosion overlay directly over the status sentence */}
      <div className="pointer-events-none relative mt-3.5 flex h-[48px] w-[420px] max-w-[92vw] items-center justify-center overflow-visible">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        />
        <p
          className="launch-text text-[13.5px] font-medium leading-none tracking-[-0.01em]"
          data-mode={textMode}
        >
          {MESSAGES[index]}
        </p>
      </div>
    </div>
  )
}
