import { CircleHelp, GripVertical } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { fonts, loadAppearance, saveAppearance, type Appearance } from './appearance'
import { OverlaySettings } from './OverlaySettings'
import { CloudKeys } from './CloudKeys'

export function Preferences({ embedded = false }: { embedded?: boolean }) {
  const [style, setStyle] = useState(loadAppearance)

  function change(patch: Partial<Appearance>) {
    const next = { ...style, ...patch }
    setStyle(next)
    saveAppearance(next)
  }

  return (
    <section className={cn('space-y-6', !embedded && 'mx-auto max-w-3xl')}>
      {!embedded && (
        <h2 className="text-[23px] font-medium tracking-[-0.02em] text-foreground">Preferences</h2>
      )}
      <div className="space-y-6">
        <div className="section-tray">
          <div className="section-head">
            <span>Overlay</span>
            <span className="text-[11px] font-normal text-muted-foreground">
              Preview &amp; appearance
            </span>
          </div>
          <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
            <div className="preview-backdrop grid place-items-center p-5">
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
            <div className="preferences-panel p-4">
              <OverlaySettings value={style} update={change} />
            </div>
            <div className="bg-card-nested px-4 py-2.5 text-[11.5px] text-muted-foreground">
              Customize here before starting a call. Editing and settings stay out of the overlay.
            </div>
          </div>
        </div>
        <div id="models-section" className="scroll-mt-6">
          <CloudKeys />
        </div>
      </div>
    </section>
  )
}
