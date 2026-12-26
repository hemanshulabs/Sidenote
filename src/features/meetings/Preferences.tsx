import { CircleHelp, GripVertical } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { fonts, loadAppearance, saveAppearance, type Appearance } from './appearance'
import { OverlaySettings } from './OverlaySettings'
import { CloudKeys } from './CloudKeys'

export function Preferences() {
  const [models, setModels] = useState(false)
  const [style, setStyle] = useState(loadAppearance)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  useLayoutEffect(() => {
    const update = () => {
      const btn = tabRefs.current[models ? 1 : 0]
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
  }, [models])

  function change(patch: Partial<Appearance>) {
    const next = { ...style, ...patch }
    setStyle(next)
    saveAppearance(next)
  }
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-[23px] font-medium tracking-[-0.02em] text-foreground">Preferences</h2>
        <div className="mt-4 border-b border-[var(--border-subtle)]">
          <div className="relative inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              style={{
                transform: `translateX(${indicator.left}px)`,
                width: indicator.width || undefined,
              }}
              className={cn(
                'pointer-events-none absolute bottom-0 left-0 h-[2px] bg-foreground',
                indicator.width === 0 && 'opacity-0',
                indicator.ready && 'motion-safe:transition-[transform,width] motion-safe:duration-180 motion-safe:ease-[var(--ease-out)] motion-reduce:transition-none',
              )}
            />
            {['Overlay', 'Models'].map((label, i) => {
              const active = models === !!i
              return (
                <button
                  key={label}
                  ref={el => { tabRefs.current[i] = el }}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setModels(!!i)}
                  className={cn(
                    'relative mb-[6px] rounded-[6px] px-2.5 py-1 text-[12px] font-medium hover:bg-[var(--bg-tab-hover)] focus-visible:outline-[1.5px] focus-visible:outline-offset-0 motion-safe:transition-colors',
                    active
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <div key={models ? 'models' : 'overlay'} className="meeting-results space-y-6">
        {models ? <CloudKeys /> : <>
        <div className="preview-backdrop grid place-items-center rounded-[10px] p-5">
          <div
            aria-label="Overlay preview"
            className="overlay-preview-card"
            style={{
              maxWidth: style.width,
              maxHeight: style.maxHeight,
              borderRadius: style.radius,
              borderColor: style.border ? 'rgb(255 255 255 / 16%)' : 'transparent',
              backgroundColor: style.background + Math.round(style.opacity * 2.55).toString(16).padStart(2, '0'),
              fontFamily: fonts[style.font],
              color: style.answer,
            }}
          >
            <div
              aria-hidden="true"
              className="overlay-preview-bar"
              style={{
                background: style.opacity < 60 || style.background !== '#0d0e10'
                  ? 'rgb(15 16 18 / 86%)'
                  : undefined,
              }}
            >
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <GripVertical size={14} className="shrink-0 text-white/60" />
                {style.showRole && <span className="truncate">Overlay preview</span>}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded-[5px] border border-white/12 bg-white/5 px-1.5 py-[2px] text-[10.5px] leading-none text-white/75">
                  Preview
                </span>
                <span className="inline-flex h-6 items-center rounded-[5px] px-2 text-[11px] font-medium text-white/75">
                  Hide
                </span>
                <span className="inline-flex h-6 items-center rounded-[5px] border border-white/14 bg-white/8 px-2 text-[11px] font-medium text-white">
                  End
                </span>
              </div>
            </div>
            <div className="overlay-preview-body" style={{ padding: `${Math.round(style.padding * 0.75)}px ${style.padding}px ${style.padding}px` }}>
              {!style.answerOnly && (
                <div
                  className="mb-2.5 flex items-start gap-2 font-medium leading-[1.45]"
                  style={{ color: style.question, fontSize: style.questionSize }}
                >
                  <CircleHelp size={13} className="mt-[3px] shrink-0 opacity-70" />
                  <span>What do you enjoy about your work?</span>
                </div>
              )}
              <p
                style={{
                  fontSize: style.textSize,
                  lineHeight: style.lineHeight,
                  fontWeight: style.weight,
                  borderLeft: style.marker ? '2.5px solid ' + style.accent : 'none',
                  paddingLeft: style.marker ? 14 : 0,
                  textAlign: style.centered ? 'center' : 'left',
                }}
              >
                I enjoy turning a difficult problem into something simple that my team can use every day.
              </p>
            </div>
          </div>
        </div>
        <p className="text-[11.5px] text-muted-foreground">
          Customize here before starting a call. Editing and settings stay out of the overlay.
        </p>
        <div className="preferences-panel">
          <OverlaySettings value={style} update={change} />
        </div>
        </> }
      </div>
    </section>
  )
}
