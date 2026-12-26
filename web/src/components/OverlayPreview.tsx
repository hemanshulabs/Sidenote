import {
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  GripVertical,
  Headphones,
  MessageCircle,
  MicOff,
  Minus,
  Plus,
  Search,
} from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'

const scenarios = [
  {
    id: 'technical',
    label: 'Technical',
    role: 'Backend engineer',
    company: 'Northwind',
    initials: 'NO',
    source: 'Sample interview',
    question: 'How would you debug a slow API endpoint under load?',
    answer:
      'I’d compare slow traces against normal requests first to see whether time goes to serialization, network calls, or database queries. On my last service, inspecting the query plan surfaced a missing index and cut p95 latency.',
  },
  {
    id: 'behavioral',
    label: 'Behavioral',
    role: 'Platform engineer',
    company: 'Contoso',
    initials: 'CO',
    source: 'Sample interview',
    question: 'Tell me about a time you led an infrastructure rollout.',
    answer:
      'I led zero-downtime cluster upgrades across staging and production by automating pre-flight checks and rolling out one availability zone at a time.',
  },
  {
    id: 'design',
    label: 'System design',
    role: 'Data engineer',
    company: 'Databricks',
    initials: 'DA',
    source: 'Sample interview',
    question: 'How do you keep a pipeline accurate when events arrive late?',
    answer:
      'I built idempotent SQL stages keyed by event timestamp so late arrivals re-aggregate cleanly without duplicating downstream metrics.',
  },
] as const

export function OverlayPreview() {
  const [scenarioIdx, setScenarioIdx] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [answerOnly, setAnswerOnly] = useState(false)
  const [fontSize, setFontSize] = useState(15)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  const item = scenarios[scenarioIdx]

  useLayoutEffect(() => {
    const update = () => {
      const btn = tabRefs.current[scenarioIdx]
      if (!btn) return
      setIndicator(prev => ({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: prev.width > 0 || prev.ready,
      }))
    }
    update()
    let active = true
    void document.fonts?.ready.then(() => {
      if (active) update()
    })
    window.addEventListener('resize', update)
    return () => {
      active = false
      window.removeEventListener('resize', update)
    }
  }, [scenarioIdx])

  return (
    <div>
      <div
        className="window-frame overflow-hidden rounded-[10px] bg-workspace"
        aria-label="Interactive Sidenote desktop preview"
      >
        <div className="flex h-9 items-center justify-between border-b border-[var(--border-strong)] bg-background px-2.5 select-none">
          <div className="flex items-center gap-1.5">
            <span className="surface-btn inline-flex h-[24px] items-center gap-1.5 rounded-[6px] px-2 text-[11.5px] font-medium text-foreground">
              <CalendarDays size={12} className="text-muted" />
              Meetings
            </span>
            <span className="grid size-6 place-items-center rounded-[5px] text-muted">
              <Plus size={12} />
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-[var(--ready)]" />
              <span className="text-foreground">{item.source}</span>
            </span>
            <span className="hidden items-center gap-1 border-l border-[var(--border-subtle)] pl-2 sm:inline-flex">
              <MicOff size={11} />
              Mic off
            </span>
          </div>
        </div>

        <div className="grid md:grid-cols-[216px_minmax(0,1fr)]">
          <aside className="hidden flex-col justify-between border-r border-[var(--border-strong)] bg-background p-3 select-none md:flex">
            <div className="space-y-3">
              <div className="flex h-6 items-center gap-2 px-0.5">
                <img src="/sidenote.svg" alt="" width={20} height={20} className="size-5 shrink-0" />
                <span className="text-[12px] font-medium tracking-tight text-foreground">Sidenote</span>
              </div>

              <div className="flex h-7 items-center gap-2 rounded-[6px] bg-muted-bg px-2 text-[11.5px] text-muted">
                <Search size={12} />
                <span>Search</span>
                <span className="ml-auto text-[10px]">Ctrl+F</span>
              </div>

              <div className="space-y-0.5">
                <div className="flex h-7 items-center gap-2 rounded-[6px] bg-muted-bg px-2 text-[11.5px] font-medium text-foreground">
                  <CalendarDays size={13} />
                  <span>Meetings</span>
                </div>
                <div className="flex h-7 items-center gap-2 rounded-[6px] px-2 text-[11.5px] text-muted">
                  <Headphones size={13} />
                  <span>Audio sources</span>
                  <span className="ml-auto size-[5px] rounded-full bg-[var(--accent-dot)]" />
                </div>
              </div>

              <div className="border-t border-[var(--border-strong)] pt-3">
                <div className="mb-1.5 flex items-center gap-1.5 px-1">
                  <span className="text-[11px] font-medium text-muted">Scenarios</span>
                  <span className="rounded-[4px] border border-[var(--border-popover)] px-1 text-[9.5px] font-medium text-muted">
                    Local
                  </span>
                </div>
                <div className="space-y-0.5">
                  {scenarios.map((sc, idx) => {
                    const active = idx === scenarioIdx
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setScenarioIdx(idx)}
                        className={
                          active
                            ? 'flex w-full items-center gap-2 rounded-[6px] border border-[var(--accent-select-border)] bg-[var(--accent-select-bg)] px-2 py-1.5 text-left text-[var(--accent-select-fg)] transition-colors'
                            : 'flex w-full items-center gap-2 rounded-[6px] border border-transparent px-2 py-1.5 text-left text-muted transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground'
                        }
                      >
                        <span
                          aria-hidden="true"
                          className={
                            active
                              ? 'grid size-5 shrink-0 place-items-center rounded-[4px] bg-[var(--accent)] text-[9.5px] font-semibold text-white'
                              : 'grid size-5 shrink-0 place-items-center rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-thumb-list)] text-[9.5px] font-semibold text-foreground/75'
                          }
                        >
                          {sc.initials}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11.5px] font-medium leading-[14px]">{sc.label}</span>
                          <span className={active ? 'block truncate text-[10px] leading-[13px] opacity-80' : 'block truncate text-[10px] leading-[13px] text-muted'}>
                            {sc.company}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-[8px] border border-[var(--border-strong)] p-2.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-foreground">
                <span>Setup checklist</span>
                <span className="tabular-nums text-[10px] font-normal text-muted">3/3</span>
              </div>
              <div className="mt-2 space-y-1 text-[10.5px] text-muted">
                {['Privacy reviewed', 'Audio verified', 'Overlay tested'].map(step => (
                  <div key={step} className="flex items-center gap-1.5">
                    <Check size={10} className="shrink-0 text-[var(--ready)]" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          <div className="flex flex-col p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] md:hidden">
              <div className="relative inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  style={{
                    transform: `translateX(${indicator.left}px)`,
                    width: indicator.width || undefined,
                  }}
                  className={
                    indicator.ready
                      ? 'pointer-events-none absolute bottom-0 left-0 h-[2px] bg-foreground motion-safe:transition-[transform,width] motion-safe:duration-180 motion-safe:ease-[var(--ease-out)]'
                      : 'pointer-events-none absolute bottom-0 left-0 h-[2px] bg-foreground'
                  }
                />
                {scenarios.map((sc, idx) => (
                  <button
                    key={sc.id}
                    ref={el => { tabRefs.current[idx] = el }}
                    type="button"
                    aria-pressed={idx === scenarioIdx}
                    onClick={() => setScenarioIdx(idx)}
                    className={
                      idx === scenarioIdx
                        ? 'relative mb-[6px] rounded-[6px] px-2.5 py-1 text-[12px] font-medium text-foreground'
                        : 'relative mb-[6px] rounded-[6px] px-2.5 py-1 text-[12px] font-medium text-muted hover:bg-[var(--bg-tab-hover)] hover:text-foreground'
                    }
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-4 hidden items-center justify-between border-b border-[var(--border-subtle)] pb-2.5 md:flex">
              <div>
                <p className="text-[14px] font-medium tracking-[-0.01em] text-foreground">{item.role}</p>
                <p className="text-[11.5px] text-muted">{item.company} · Active overlay preview</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--border-popover)] px-2 py-0.5 text-[10.5px] font-medium text-foreground/90">
                <span className="size-1.5 rounded-full bg-[var(--ready)]" />
                Ready
              </span>
            </div>

            <div className="flex flex-1 flex-col justify-start pt-1">
              <div
                className="overflow-hidden rounded-[8px] border border-[#353535] bg-[#141414] text-[#f2f2f2]"
                aria-label="Interactive Sidenote overlay preview"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2 text-[11.5px]">
                  <div className="flex min-w-0 items-center gap-1.5 text-[#dcdbd8]">
                    <GripVertical size={13} className="shrink-0 text-[#8a8a8a]" />
                    <span className="truncate font-medium">
                      {hidden ? 'Overlay hidden' : item.role}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!hidden && (
                      <>
                        <button
                          type="button"
                          onClick={() => setAnswerOnly(prev => !prev)}
                          className={
                            answerOnly
                              ? 'rounded-[5px] bg-[#2563eb] px-2 py-1 text-[11px] font-semibold text-white transition-colors'
                              : 'rounded-[5px] border border-white/15 px-2 py-1 text-[11px] font-medium text-[#d4d4d4] transition-colors hover:bg-white/5 hover:text-white'
                          }
                        >
                          Answer only
                        </button>
                        <div className="hidden items-center rounded-[5px] border border-white/15 sm:inline-flex">
                          <button
                            type="button"
                            aria-label="Decrease preview text size"
                            onClick={() => setFontSize(s => Math.max(13, s - 1))}
                            className="grid size-6 place-items-center text-[#d4d4d4] transition-colors hover:bg-white/5 hover:text-white"
                          >
                            <Minus size={11} />
                          </button>
                          <span className="w-[34px] text-center font-sans text-[10.5px] tabular-nums text-[#9e9e9e]">
                            {fontSize}px
                          </span>
                          <button
                            type="button"
                            aria-label="Increase preview text size"
                            onClick={() => setFontSize(s => Math.min(20, s + 1))}
                            className="grid size-6 place-items-center text-[#d4d4d4] transition-colors hover:bg-white/5 hover:text-white"
                          >
                            <Plus size={11} />
                          </button>
                        </div>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setHidden(prev => !prev)}
                      className="inline-flex items-center gap-1 rounded-[5px] border border-white/18 px-2 py-1 text-[11px] font-medium text-[#f2f2f2] transition-colors hover:bg-white/8"
                    >
                      {hidden ? <Eye size={12} /> : <EyeOff size={12} />}
                      {hidden ? 'Show' : 'Hide'}
                    </button>
                  </div>
                </div>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none ${
                    hidden ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
                  }`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div key={`${item.id}-${answerOnly}`} className="results-enter space-y-3 p-4 sm:p-5">
                      {!answerOnly && (
                        <div className="flex items-start gap-2 text-[13px] leading-relaxed text-[#b8b8b8]">
                          <MessageCircle size={14} className="mt-0.5 shrink-0 text-[#8e8e8e]" />
                          <p>{item.question}</p>
                        </div>
                      )}

                      <p
                        style={{ fontSize: `${fontSize}px` }}
                        className="border-l-[2px] border-[#3b82f6] pl-3.5 leading-[1.6] font-normal text-white transition-[font-size] duration-150 motion-reduce:transition-none"
                      >
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <p className="mt-auto pt-4 text-center text-[11.5px] text-muted">
                Try a sample question, adjust the text size or hide the overlay. This demo uses no audio.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
