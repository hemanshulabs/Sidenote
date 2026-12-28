import { useEffect, useRef, useState } from 'react'

const stages = [
  {
    step: 'Step 01',
    title: 'Prepare brief',
    description:
      'Enter role details, required skills, and attach a TXT or PDF resume. Sidenote indexes everything locally on your device.',
    dotColor: 'var(--accent)',
    fillPct: 0,
  },
  {
    step: 'Step 02',
    title: 'Select audio',
    description:
      'Choose a Chrome Meet window or Zoom desktop app. Capture starts only when you approve it while your microphone stays off.',
    dotColor: '#f59e0b',
    fillPct: 33.333,
  },
  {
    step: 'Step 03',
    title: 'Activate overlay',
    description:
      'Use Local AI by default or explicitly opt into Groq for that meeting. Hide, focus, or scroll anytime with global shortcuts.',
    dotColor: '#84cc16',
    fillPct: 66.667,
  },
  {
    step: 'Step 04',
    title: 'End & clear',
    description:
      'Ending the session stops capture, wipes audio, transcripts, and draft answers from memory, and moves the brief to Past.',
    dotColor: 'var(--ready)',
    fillPct: 100,
  },
] as const

const GRADIENT_LINE =
  'linear-gradient(to right, var(--accent) 0%, #f59e0b 33.333%, #84cc16 66.667%, var(--ready) 100%)'

// One-time slow, calm continuous sweep duration (ms)
const SWEEP_DURATION_MS = 7800

function easeInOutSine(t: number) {
  return -(Math.cos(Math.PI * t) - 1) / 2
}

export function SessionFlow() {
  const sectionRef = useRef<HTMLElement>(null)
  const hasPlayedRef = useRef(false)
  const startTimeRef = useRef<number | null>(null)

  const [reducedMotion, setReducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [started, setStarted] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [progressPct, setProgressPct] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 100
      : 0,
  )
  const [sweepDone, setSweepDone] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => {
      setReducedMotion(mq.matches)
      if (mq.matches) {
        hasPlayedRef.current = true
        setStarted(true)
        setProgressPct(100)
        setSweepDone(true)
      }
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Trigger strictly once when the user reaches Workflow
  useEffect(() => {
    if (reducedMotion || started) return
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      hasPlayedRef.current = true
      setStarted(true)
      setProgressPct(100)
      setSweepDone(true)
      return
    }

    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(e => e.isIntersecting) || hasPlayedRef.current) return
        hasPlayedRef.current = true
        observer.disconnect()
        setStarted(true)
      },
      { threshold: 0.45 },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [reducedMotion, started])

  // Single rAF clock drives BOTH the line tip AND dot/text highlights with zero drift
  useEffect(() => {
    if (!started || sweepDone || reducedMotion) return
    let rafId = 0
    if (startTimeRef.current === null) startTimeRef.current = performance.now()

    const tick = (now: number) => {
      const elapsed = now - (startTimeRef.current ?? now)
      const raw = Math.max(0, Math.min(1, elapsed / SWEEP_DURATION_MS))
      const eased = easeInOutSine(raw) * 100
      setProgressPct(eased)
      if (raw >= 1) {
        setProgressPct(100)
        setSweepDone(true)
      } else {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [started, sweepDone, reducedMotion])

  // Compute exact reached step straight from the live line position (zero drift!)
  const reachedStep = !started
    ? -1
    : progressPct >= 99.6
      ? 3
      : progressPct >= 66.667
        ? 2
        : progressPct >= 33.333
          ? 1
          : 0

  const lineFillPct = hoveredIndex !== null ? stages[hoveredIndex].fillPct : progressPct
  const clipRightPct = Math.max(0, Math.min(100, 100 - lineFillPct))
  const lineTransition =
    !reducedMotion && (sweepDone || hoveredIndex !== null)
      ? 'clip-path 700ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'none'

  return (
    <section
      ref={sectionRef}
      id="session-flow"
      className="flex scroll-mt-[60px] flex-col justify-center bg-workspace md:min-h-[calc(100svh-60px)]"
    >
      <div className="mx-auto w-full max-w-[1180px] px-5 py-12 sm:px-8 sm:py-14">
        <div className="max-w-[560px]">
          <h2 className="text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-foreground sm:text-[36px]">
            Workflow
          </h2>
          <p className="mt-2.5 text-[15px] leading-[1.55] text-muted">
            Four deliberate stages from brief preparation to automatic memory cleanup.
          </p>
        </div>

        {/* Horizontal 4-step timeline ending cleanly at Step 04's dot center */}
        <div className="relative mt-10 sm:mt-12">
          {/* Exact span from Step 01 dot center (6px) to Step 04 dot center (calc(25% - 36px)) in 4-col gap-10 grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[5px] hidden h-[2px] bg-[var(--border-subtle)] lg:block"
            style={{ left: '6px', right: 'calc(25% - 36px)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[5px] hidden h-[2px] lg:block"
            style={{
              left: '6px',
              right: 'calc(25% - 36px)',
              background: GRADIENT_LINE,
              clipPath: `inset(0 ${clipRightPct.toFixed(3)}% 0 0)`,
              transition: lineTransition,
            }}
          />

          <ol
            className="grid gap-9 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10"
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {stages.map((stage, index) => {
              const isBlurred = hoveredIndex !== null && hoveredIndex !== index
              const isFocused = hoveredIndex === index
              const isCurrentSweep = hoveredIndex === null && !sweepDone && index === reachedStep
              const isHighlighted = isFocused || isCurrentSweep
              const isReached = reducedMotion || sweepDone || (hoveredIndex !== null ? index <= hoveredIndex : index <= reachedStep)

              return (
                <li
                  key={stage.step}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onFocus={() => setHoveredIndex(index)}
                  onBlur={() => setHoveredIndex(null)}
                  tabIndex={0}
                  style={{
                    filter: isBlurred ? 'blur(2.5px)' : 'blur(0px)',
                    opacity: isBlurred ? 0.34 : isReached ? 1 : 0.42,
                    transition: reducedMotion
                      ? 'none'
                      : 'filter 260ms ease, opacity 280ms ease',
                  }}
                  className="relative flex cursor-default flex-col rounded-[8px] focus-visible:outline-none"
                >
                  <span
                    aria-hidden="true"
                    className="relative z-10 mb-6 block size-3 shrink-0 rounded-full ring-4 ring-[var(--bg-workspace)]"
                    style={{
                      backgroundColor: isReached ? stage.dotColor : 'var(--border-strong)',
                      transform: isHighlighted ? 'scale(1.22)' : 'scale(1)',
                      boxShadow: isHighlighted
                        ? `0 0 0 4px color-mix(in srgb, ${stage.dotColor} 22%, transparent)`
                        : 'none',
                      transition: reducedMotion
                        ? 'none'
                        : 'background-color 220ms ease, transform 280ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease',
                    }}
                  />
                  <span
                    className="text-[12.5px] font-medium tabular-nums transition-colors duration-200"
                    style={{
                      color: isHighlighted ? stage.dotColor : 'var(--fg-muted)',
                    }}
                  >
                    {stage.step}
                  </span>
                  <h3
                    className={`mt-2 text-[20px] leading-[1.25] tracking-[-0.02em] transition-colors duration-200 ${
                      isHighlighted
                        ? 'font-semibold text-foreground'
                        : isReached
                          ? 'font-medium text-foreground'
                          : 'font-medium text-muted'
                    }`}
                  >
                    {stage.title}
                  </h3>
                  <p
                    className={`mt-2.5 max-w-[260px] text-[14px] leading-[1.6] transition-colors duration-200 ${
                      isHighlighted ? 'text-[var(--fg-secondary)]' : 'text-muted'
                    }`}
                  >
                    {stage.description}
                  </p>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
