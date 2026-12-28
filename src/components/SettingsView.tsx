import { Settings2, SlidersHorizontal } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Preferences } from '@/features/meetings/Preferences'

export type SettingsTab = 'preferences' | 'shortcuts'

const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Settings2 }> = [
  { id: 'preferences', label: 'Preferences', icon: Settings2 },
  { id: 'shortcuts', label: 'Shortcuts', icon: SlidersHorizontal },
]

export function SettingsView({
  tab,
  onTabChange,
}: {
  tab: SettingsTab
  onTabChange: (tab: SettingsTab) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Partial<Record<SettingsTab, HTMLButtonElement | null>>>({})
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  })

  const measureThumb = useCallback(() => {
    const track = trackRef.current
    const active = buttonRefs.current[tab]
    if (!track || !active) return
    const left = active.offsetLeft
    const width = active.offsetWidth
    setThumb(prev =>
      prev.left === left && prev.width === width && prev.ready
        ? prev
        : { left, width, ready: true },
    )
  }, [tab])

  useLayoutEffect(() => {
    measureThumb()
  }, [measureThumb])

  useEffect(() => {
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measureThumb)
    observer.observe(track)
    window.addEventListener('resize', measureThumb)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measureThumb)
    }
  }, [measureThumb])

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex(item => item.id === tab)
    if (index < 0) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      const next = tabs[(index + 1) % tabs.length]
      onTabChange(next.id)
      buttonRefs.current[next.id]?.focus()
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      const prev = tabs[(index - 1 + tabs.length) % tabs.length]
      onTabChange(prev.id)
      buttonRefs.current[prev.id]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      onTabChange(tabs[0].id)
      buttonRefs.current[tabs[0].id]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      const last = tabs[tabs.length - 1]
      onTabChange(last.id)
      buttonRefs.current[last.id]?.focus()
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-4">
        <div>
          <h2 className="text-[23px] font-medium tracking-[-0.02em] text-foreground">Settings</h2>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Manage overlay preferences, models and keyboard shortcuts.
          </p>
        </div>

        <div
          ref={trackRef}
          role="tablist"
          aria-label="Settings sections"
          onKeyDown={handleKeyDown}
          className="settings-tab-track"
        >
          <span
            aria-hidden="true"
            className="settings-tab-thumb"
            style={{
              transform: `translateX(${thumb.left}px)`,
              width: thumb.width,
              opacity: thumb.ready ? 1 : 0,
            }}
          />
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id
            return (
              <button
                key={id}
                ref={el => {
                  buttonRefs.current[id] = el
                }}
                type="button"
                role="tab"
                id={`settings-tab-${id}`}
                aria-selected={active}
                aria-controls={`settings-panel-${id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => onTabChange(id)}
                className="settings-tab-btn"
              >
                <Icon size={14} className={active ? 'text-foreground' : undefined} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div
        key={tab}
        role="tabpanel"
        id={`settings-panel-${tab}`}
        aria-labelledby={`settings-tab-${tab}`}
        className="meeting-results"
      >
        {tab === 'preferences' && <Preferences embedded />}

        {tab === 'shortcuts' && (
          <div className="space-y-4">
            <p className="text-[12px] text-muted-foreground">
              On Windows, you can use the overlay shortcuts while you’re in another app. For other shortcuts, switch to Sidenote.
            </p>
            <div className="section-tray">
              <div className="section-head">
                <span>Shortcuts</span>
                <span className="tabular-nums">9</span>
              </div>
              <div className="section-body divide-y divide-[var(--border-subtle)] overflow-hidden">
                {[
                  ['Ctrl + Shift + F8', 'Switch to the overlay'],
                  ['Ctrl + Shift + F9', 'Hide or show the overlay content'],
                  ['Ctrl + Shift + F10 / F11', 'Scroll the overlay up or down'],
                  ['Ctrl + B', 'Toggle sidebar'],
                  ['Ctrl + F', 'Search meetings'],
                  ['Ctrl + 1 / 2 / 3', 'Switch between Meetings, Audio sources and Settings'],
                  ['Ctrl + 4 / 5', 'Open account settings or preferences'],
                  ['Tab / Shift + Tab', 'Move between controls'],
                  ['Escape', 'Dismiss a dialog, cancel an edit or hide the overlay'],
                ].map(([keys, desc]) => (
                  <div key={keys} className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-[var(--bg-hover)]">
                    <span className="text-[12px] text-foreground/90">{desc}</span>
                    <kbd className="rounded-[5px] border border-[var(--border-strong)] bg-secondary px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground">{keys}</kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
