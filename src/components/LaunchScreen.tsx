import { useEffect, useRef, useState } from 'react'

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

export function LaunchScreen({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [theme] = useState(detectInitialTheme)
  const screen = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    if (!ready || !screen.current) return
    // Only wait for the backdrop. The ring spins indefinitely inside it.
    const fades = screen.current.getAnimations()
    let cancelled = false
    void Promise.allSettled(fades.map(fade => fade.finished)).then(() => {
      if (!cancelled) onDone()
    })
    return () => { cancelled = true }
  }, [ready, onDone])

  return (
    <div
      ref={screen}
      data-tauri-drag-region
      data-theme={theme}
      data-exiting={ready}
      role="status"
      className="launch-screen fixed inset-0 z-50 flex select-none items-center justify-center rounded-xl"
    >
      <div className="launch-content pointer-events-none flex max-w-[92vw] flex-col items-center">
        <svg
          viewBox="0 0 28 28"
          className="launch-ring size-7 shrink-0"
          fill="none"
          strokeWidth="2.25"
          aria-hidden="true"
        >
          <circle cx="14" cy="14" r="12" stroke="var(--launch-track)" />
          <circle
            cx="14" cy="14" r="12"
            stroke="var(--launch-accent)"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray="30 70"
          />
        </svg>
        <p className="launch-text mt-3.5 flex h-12 items-center text-[13.5px] font-medium leading-none tracking-[-0.01em]">
          Launching Sidenote…
        </p>
      </div>
    </div>
  )
}
