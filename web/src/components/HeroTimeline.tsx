import { useEffect, useMemo, useRef, useState } from 'react'

const DESKTOP_BAR_COUNT = 104
const MOBILE_BAR_COUNT = 52
const INTRO_DURATION_MS = 2200
const STAGE_GAP_PX = 6

type Stage = {
  id: string
  label: string
  detail: string
  showSubtitle: boolean
  subtitle?: string
  start: number // 0..1
  end: number   // 0..1
  pctStart: number
  pctEnd: number
}

// Proportional segments matching the reference timeline layout (Prepare & Detect have no subtitle)
const STAGES: Stage[] = [
  {
    id: 'prepare',
    label: 'Prepare',
    detail: 'Brief',
    showSubtitle: false,
    start: 0,
    end: 6 / 104,
    pctStart: 0,
    pctEnd: 6,
  },
  {
    id: 'capture',
    label: 'Capture',
    detail: 'Meet / Zoom',
    showSubtitle: true,
    subtitle: 'Meet / Zoom',
    start: 6 / 104,
    end: 17 / 104,
    pctStart: 6,
    pctEnd: 16,
  },
  {
    id: 'detect',
    label: 'Detect',
    detail: 'Local speech',
    showSubtitle: false,
    start: 17 / 104,
    end: 25 / 104,
    pctStart: 16,
    pctEnd: 24,
  },
  {
    id: 'match',
    label: 'Match',
    detail: 'Resume skills',
    showSubtitle: true,
    subtitle: 'Resume skills',
    start: 25 / 104,
    end: 48 / 104,
    pctStart: 24,
    pctEnd: 46,
  },
  {
    id: 'draft',
    label: 'Draft',
    detail: 'Local or Groq',
    showSubtitle: true,
    subtitle: 'Local or Groq',
    start: 48 / 104,
    end: 1,
    pctStart: 46,
    pctEnd: 100,
  },
]

type RGB = [number, number, number]

// Continuous full-width spectrum matching frames 008, 012, 031, 034, 051, 057, 058
const FULL_SPECTRUM: Array<[number, RGB]> = [
  [0.0, [20, 184, 166]],  // teal
  [0.09, [14, 165, 233]], // sky cyan
  [0.19, [99, 102, 241]], // indigo
  [0.31, [168, 85, 247]], // purple
  [0.44, [236, 72, 153]], // magenta
  [0.54, [244, 63, 94]],  // rose coral
  [0.78, [249, 115, 22]], // orange
  [1.0, [245, 158, 11]],  // amber
]

const FULL_SPECTRUM_CSS =
  'linear-gradient(to right, #14b8a6 0%, #0ea5e9 9%, #6366f1 19%, #a855f7 31%, #ec4899 44%, #f43f5e 54%, #f97316 78%, #f59e0b 100%)'

// Local cursor wave stops (left cool cyan → violet peak → warm rose/copper/amber tail)
const LEFT_WAVE_STOPS: Array<[number, RGB]> = [
  [0.0, [20, 184, 166]],  // teal
  [0.35, [14, 165, 233]], // cyan
  [0.72, [59, 130, 246]], // cobalt
  [1.0, [124, 92, 255]],  // electric violet
]

const RIGHT_WAVE_STOPS: Array<[number, RGB]> = [
  [0.0, [124, 92, 255]],  // electric violet
  [0.12, [168, 85, 247]], // purple
  [0.24, [225, 82, 132]], // rose
  [0.44, [249, 115, 22]], // orange
  [1.0, [217, 119, 6]],   // warm amber/copper tail
]

const VIOLET_DOT = 'rgb(124 92 255)'

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v))
}

function sampleStops(stops: Array<[number, RGB]>, t: number): RGB {
  const c = clamp01(t)
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i]
    const [b, cb] = stops[i + 1]
    if (c >= a && c <= b) {
      const f = (c - a) / (b - a)
      return [
        Math.round(ca[0] + (cb[0] - ca[0]) * f),
        Math.round(ca[1] + (cb[1] - ca[1]) * f),
        Math.round(ca[2] + (cb[2] - ca[2]) * f),
      ]
    }
  }
  return stops[stops.length - 1][1]
}

function rgbCss([r, g, b]: RGB, alpha = 1) {
  return alpha >= 0.999 ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${alpha.toFixed(3)})`
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3)
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function getStage(ratio: number) {
  return STAGES.find(s => ratio >= s.start && ratio < s.end) ?? STAGES[STAGES.length - 1]
}

// Reference silhouette: flat low ticks across stages 1–4, crisp smooth ramp across Draft (46% → 100%)
function barHeightAt(t: number): number {
  const rampStart = 0.44
  if (t <= rampStart) {
    return 2.5 + Math.pow(t / rampStart, 1.8) * 5.5
  }
  const u = (t - rampStart) / (1 - rampStart)
  return 8 + Math.pow(u, 1.24) * 116
}

export function HeroTimeline() {
  const [isCompact, setIsCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches,
  )
  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  // Animation state driven cleanly inside a single rAF loop
  const [anim, setAnim] = useState(() => ({
    introT: reducedMotion ? 1 : 0, // 0..1 intro wave sweep
    pos: 1,                        // 0..1 current smoothed dot position
    hoverBlend: 0,                 // 0 (monochrome rest) .. 1 (active hover spectrum)
    hovering: false,
  }))

  const wrapperRef = useRef<HTMLDivElement>(null)
  const targetPosRef = useRef(1)
  const hoveringRef = useRef(false)
  const lockedRef = useRef(false) // tap-selected stage on compact/touch devices
  const posRef = useRef(1)
  const hoverBlendRef = useRef(0)
  const introStartRef = useRef<number | null>(null)
  const introDoneRef = useRef(reducedMotion)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mqCompact = window.matchMedia('(max-width: 639px)')
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onCompact = () => setIsCompact(mqCompact.matches)
    const onMotion = () => {
      setReducedMotion(mqMotion.matches)
      if (mqMotion.matches) introDoneRef.current = true
    }
    mqCompact.addEventListener('change', onCompact)
    mqMotion.addEventListener('change', onMotion)
    return () => {
      mqCompact.removeEventListener('change', onCompact)
      mqMotion.removeEventListener('change', onMotion)
    }
  }, [])

  // Single smooth rAF loop for intro sweep, hover spring, and return-to-rest glide
  useEffect(() => {
    let active = true
    let lastTs = performance.now()

    const step = (now: number) => {
      if (!active) return
      const dt = Math.min(48, Math.max(1, now - lastTs))
      lastTs = now

      let introT = 1
      if (!introDoneRef.current) {
        if (introStartRef.current === null) introStartRef.current = now
        introT = clamp01((now - introStartRef.current) / INTRO_DURATION_MS)
        if (introT >= 1) introDoneRef.current = true
      }

      const targetPos = hoveringRef.current || lockedRef.current ? targetPosRef.current : 1
      const targetBlend = hoveringRef.current || lockedRef.current ? 1 : 0

      // Smooth exponential damping (~60fps independent)
      const posFactor = 1 - Math.exp(-dt * 0.018)
      const blendFactor = 1 - Math.exp(-dt * (targetBlend > hoverBlendRef.current ? 0.022 : 0.008))

      posRef.current += (targetPos - posRef.current) * posFactor
      hoverBlendRef.current += (targetBlend - hoverBlendRef.current) * blendFactor

      // Snap close values so state settles cleanly
      if (Math.abs(targetPos - posRef.current) < 0.0006) posRef.current = targetPos
      if (Math.abs(targetBlend - hoverBlendRef.current) < 0.004) hoverBlendRef.current = targetBlend

      setAnim({
        introT,
        pos: posRef.current,
        hoverBlend: hoverBlendRef.current,
        hovering: hoveringRef.current || lockedRef.current,
      })

      const settled =
        introDoneRef.current &&
        posRef.current === targetPos &&
        hoverBlendRef.current === targetBlend

      if (!settled) {
        rafRef.current = window.requestAnimationFrame(step)
      } else {
        rafRef.current = null
      }
    }

    rafRef.current = window.requestAnimationFrame(step)
    return () => {
      active = false
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [reducedMotion])

  function ensureLoop() {
    if (rafRef.current !== null) return
    let lastTs = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(48, Math.max(1, now - lastTs))
      lastTs = now

      const targetPos = hoveringRef.current || lockedRef.current ? targetPosRef.current : 1
      const targetBlend = hoveringRef.current || lockedRef.current ? 1 : 0
      const posFactor = 1 - Math.exp(-dt * 0.018)
      const blendFactor = 1 - Math.exp(-dt * (targetBlend > hoverBlendRef.current ? 0.022 : 0.008))

      posRef.current += (targetPos - posRef.current) * posFactor
      hoverBlendRef.current += (targetBlend - hoverBlendRef.current) * blendFactor

      if (Math.abs(targetPos - posRef.current) < 0.0006) posRef.current = targetPos
      if (Math.abs(targetBlend - hoverBlendRef.current) < 0.004) hoverBlendRef.current = targetBlend

      setAnim(prev => ({
        introT: introDoneRef.current ? 1 : prev.introT,
        pos: posRef.current,
        hoverBlend: hoverBlendRef.current,
        hovering: hoveringRef.current || lockedRef.current,
      }))

      const settled =
        introDoneRef.current &&
        posRef.current === targetPos &&
        hoverBlendRef.current === targetBlend

      if (!settled) {
        rafRef.current = window.requestAnimationFrame(tick)
      } else {
        rafRef.current = null
      }
    }
    rafRef.current = window.requestAnimationFrame(tick)
  }

  function updatePointerFromClientX(clientX: number) {
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0) return
    const ratio = clamp01((clientX - rect.left) / rect.width)
    targetPosRef.current = ratio
    hoveringRef.current = true
    lockedRef.current = false
    ensureLoop()
  }

  function handlePointerLeave() {
    hoveringRef.current = false
    lockedRef.current = false
    ensureLoop()
  }

  function jumpToStage(stage: Stage) {
    const target = clamp01(stage.start + (stage.end - stage.start) * 0.52)
    targetPosRef.current = target
    lockedRef.current = true
    ensureLoop()
  }

  const barCount = isCompact ? MOBILE_BAR_COUNT : DESKTOP_BAR_COUNT
  const bars = useMemo(
    () => Array.from({ length: barCount }, (_, i) => barHeightAt(i / (barCount - 1))),
    [barCount],
  )

  const inIntro = anim.introT < 1
  const waveX = easeInOutCubic(anim.introT) * 1.24 - 0.12 // sweeps -0.12 → 1.12
  const activeIndex = Math.max(0, Math.min(barCount - 1, Math.round(anim.pos * (barCount - 1))))
  const activeRatio = activeIndex / (barCount - 1)
  const activeStage = getStage(activeRatio)
  const stageFraction = clamp01((activeRatio - activeStage.start) / Math.max(0.001, activeStage.end - activeStage.start))

  // During intro, readout counts up 0% → 100% pinned cleanly on the far right end (frames 005–016)
  const readoutPct = inIntro
    ? Math.round(easeOutCubic(anim.introT) * 100)
    : Math.round(activeStage.pctStart + stageFraction * (activeStage.pctEnd - activeStage.pctStart))
  const readoutStage = inIntro ? STAGES[STAGES.length - 1] : activeStage
  const readoutRatio = inIntro ? 1 : anim.pos
  const readoutBarHeight = inIntro ? bars[barCount - 1] : barHeightAt(anim.pos)

  // Left-aligned on left/mid, right-aligned on right edge (matches frames 022, 031, 034, 051, 057, 058)
  const rightAlignThreshold = isCompact ? 0.52 : 0.72
  const alignRight = readoutRatio >= rightAlignThreshold
  const readoutBottomPx = Math.max(46, readoutBarHeight + 22)

  // Active intro wave bounds (0..1) for slicing the continuous spectrum per segment
  const introLeftEdge = clamp01(waveX - 0.24)
  const introRightEdge = clamp01(waveX + 0.04)
  const introSegOpacity = inIntro && introRightEdge > introLeftEdge
    ? Math.min(1, Math.sin(clamp01(anim.introT) * Math.PI) * 0.95 + 0.15)
    : 0

  // Dot visibility & style (white resting dot on final bar; electric violet dot while scrubbing)
  const showDot = !inIntro || anim.introT > 0.92
  const dotOpacity = inIntro ? clamp01((anim.introT - 0.92) / 0.08) : 1
  const isDotColored = anim.hoverBlend > 0.2

  return (
    <div
      ref={wrapperRef}
      onPointerEnter={event => {
        if (event.pointerType === 'mouse') updatePointerFromClientX(event.clientX)
      }}
      onPointerMove={event => {
        if (event.pointerType === 'mouse' || event.buttons > 0) {
          updatePointerFromClientX(event.clientX)
        }
      }}
      onPointerDown={event => {
        if (event.pointerType !== 'mouse') updatePointerFromClientX(event.clientX)
      }}
      onPointerLeave={handlePointerLeave}
      className="w-full select-none pt-1 pb-1 touch-pan-y"
      aria-label="Interactive session progression timeline from brief preparation to drafted answers"
    >
      {/* Bar spectrum track */}
      <div className="relative flex h-[182px] cursor-crosshair items-end justify-between border-b border-[var(--hero-baseline)] px-[2px] sm:h-[192px] sm:px-0">
        {/* Readout callout (fixed right during intro & rest; glides smoothly above dot on hover) */}
        <div
          style={{
            left: `${readoutRatio * 100}%`,
            bottom: `${readoutBottomPx}px`,
            transform: alignRight ? 'translateX(-100%)' : 'translateX(0)',
          }}
          className={`pointer-events-none absolute z-20 whitespace-nowrap ${
            alignRight ? 'text-right' : 'text-left'
          }`}
        >
          <p className="text-[22px] font-semibold leading-none tracking-[-0.028em] tabular-nums text-foreground sm:text-[24px]">
            {readoutPct}%
          </p>
          <p className="mt-1.5 text-[11.5px] font-medium tabular-nums text-muted">
            {readoutStage.label} · {readoutStage.detail}
          </p>
        </div>

        {/* Bars */}
        {bars.map((fullHeight, i) => {
          const tx = i / (barCount - 1)
          let height = fullHeight
          let backgroundColor = 'var(--hero-bar-muted)'
          let opacity = 0.72

          if (inIntro) {
            // Reveal bars behind wave front
            const reveal = clamp01((waveX - tx + 0.14) / 0.16)
            height = fullHeight * easeOutCubic(reveal)
            // Brief spectrum glow as wave crosses each bar
            const distToWave = tx - waveX
            const waveGlow = Math.exp(-Math.pow(distToWave / 0.11, 2))
            if (waveGlow > 0.08 && reveal > 0) {
              const color = sampleStops(FULL_SPECTRUM, tx)
              backgroundColor = rgbCss(color, Math.min(1, 0.35 + waveGlow * 0.75))
              opacity = Math.min(1, 0.55 + waveGlow * 0.45)
            } else if (reveal <= 0.001) {
              opacity = 0
            } else {
              opacity = 0.72
            }
          } else if (anim.hoverBlend > 0.01) {
            const dist = tx - anim.pos
            if (i === activeIndex) {
              backgroundColor = VIOLET_DOT
              opacity = 0.96
            } else if (dist < 0 && dist >= -0.22) {
              // Cool teal → cyan → cobalt → violet fade to left of cursor
              const norm = 1 + dist / 0.22 // 0 far left → 1 at cursor
              const color = sampleStops(LEFT_WAVE_STOPS, norm)
              const strength = Math.pow(norm, 1.35) * anim.hoverBlend
              backgroundColor = rgbCss(color, Math.min(0.95, 0.25 + strength * 0.75))
              opacity = 0.58 + strength * 0.42
            } else if (dist > 0) {
              // Violet → rose → orange → subtle warm amber/copper whisper fading right
              const norm = dist / Math.max(0.01, 1 - anim.pos)
              const color = sampleStops(RIGHT_WAVE_STOPS, norm)
              const decay = Math.exp(-dist * 3.6) * 0.82 + 0.10
              const strength = decay * anim.hoverBlend
              backgroundColor = rgbCss(color, Math.min(0.95, 0.12 + strength * 0.82))
              opacity = 0.48 + strength * 0.52
            }
          }

          const isCurrentDotBar = !inIntro && i === activeIndex

          return (
            <span
              key={i}
              aria-hidden="true"
              className="relative flex h-full w-[1px] shrink-0 items-end justify-center sm:w-[1.25px]"
            >
              <span
                style={{
                  height: `${Math.max(0, height)}px`,
                  backgroundColor,
                  opacity,
                }}
                className="block w-full rounded-t-[1px]"
              />
              {showDot && isCurrentDotBar && (
                <span
                  style={{
                    bottom: `${Math.max(0, height) - 3.5}px`,
                    backgroundColor: isDotColored ? VIOLET_DOT : 'var(--hero-dot-rest)',
                    boxShadow: isDotColored
                      ? '0 0 0 2.5px var(--bg-workspace), 0 0 12px rgb(124 92 255 / 60%)'
                      : '0 0 0 2px var(--bg-workspace)',
                    opacity: dotOpacity,
                  }}
                  className="pointer-events-none absolute left-1/2 z-10 size-[7px] -translate-x-1/2 rounded-full transition-[background-color,box-shadow] duration-200"
                />
              )}
            </span>
          )
        })}

        {/* Resting white dot during the final 8% of intro sweep */}
        {inIntro && showDot && (
          <span
            aria-hidden="true"
            style={{
              right: '-3px',
              bottom: `${bars[barCount - 1] - 3.5}px`,
              backgroundColor: 'var(--hero-dot-rest)',
              boxShadow: '0 0 0 2px var(--bg-workspace)',
              opacity: dotOpacity,
            }}
            className="pointer-events-none absolute z-10 size-[7px] rounded-full"
          />
        )}
      </div>

      {/* Bottom proportional stage bar with exact per-segment slice of continuous spectrum */}
      <div
        className="mt-[6px] flex items-start"
        style={{ gap: `${STAGE_GAP_PX}px` }}
        role="tablist"
        aria-label="Session stages"
      >
        {STAGES.map(stage => {
          const span = stage.end - stage.start
          const isActive = !inIntro && anim.hoverBlend > 0.15 && stage.id === activeStage.id
          const bgSize = `${(1 / span) * 100}% 100%`
          const bgPos = `${(stage.start / Math.max(0.0001, 1 - span)) * 100}% 0`

          let overlayClip = 'inset(0 100% 0 0)'
          let overlayOpacity = 0

          if (inIntro) {
            const ovL = Math.max(stage.start, introLeftEdge)
            const ovR = Math.min(stage.end, introRightEdge)
            if (ovR > ovL) {
              const localL = ((ovL - stage.start) / span) * 100
              const localR = ((stage.end - ovR) / span) * 100
              overlayClip = `inset(0 ${localR.toFixed(2)}% 0 ${localL.toFixed(2)}%)`
              overlayOpacity = introSegOpacity
            }
          } else if (stage.id === activeStage.id && anim.hoverBlend > 0.01) {
            overlayClip = 'inset(0 0% 0 0%)'
            overlayOpacity = anim.hoverBlend
          }

          return (
            <button
              key={stage.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`${stage.label}: ${stage.detail}`}
              style={{ flex: span }}
              onClick={() => jumpToStage(stage)}
              className="group flex min-w-0 flex-col items-stretch justify-start text-left focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className="relative block h-[2px] w-full overflow-hidden"
                style={{ backgroundColor: 'var(--hero-baseline)' }}
              >
                <span
                  style={{
                    backgroundImage: FULL_SPECTRUM_CSS,
                    backgroundSize: bgSize,
                    backgroundPosition: bgPos,
                    clipPath: overlayClip,
                    opacity: overlayOpacity,
                  }}
                  className="absolute inset-0 block"
                />
              </span>
              <span
                className={`mt-2 hidden truncate text-[12.5px] font-medium leading-[1.3] transition-colors sm:block ${
                  isActive ? 'text-foreground' : 'text-muted group-hover:text-foreground'
                }`}
              >
                {stage.label}
              </span>
              {stage.showSubtitle && stage.subtitle && (
                <span className="mt-0.5 hidden truncate text-[11.5px] text-[var(--fg-subtle)] sm:block">
                  {stage.subtitle}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Mobile equal-width stage labels (no truncation) */}
      <div className="mt-2.5 flex items-center justify-between gap-1 sm:hidden">
        {STAGES.map(stage => {
          const isActive = !inIntro && anim.hoverBlend > 0.15 && stage.id === activeStage.id
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => jumpToStage(stage)}
              className={`rounded-md px-1 py-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-foreground' : 'text-muted'
              }`}
            >
              {stage.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
