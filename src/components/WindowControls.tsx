import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { Copy, Minus, Square, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Tooltip } from './ui/tooltip'
import './window-controls.css'

// Windows supplies these caption glyphs in Segoe Fluent Icons and Segoe MDL2 Assets.
const windowsGlyphs = {
  Minimize: '\uE921',
  Maximize: '\uE922',
  Restore: '\uE923',
  Close: '\uE8BB',
}

export function WindowControls() {
  const [maximized, setMaximized] = useState(false)
  const [focused, setFocused] = useState(() => document.hasFocus())
  const windows = navigator.userAgent.includes('Windows NT')

  useEffect(() => {
    if (!windows || !isTauri()) return
    const onFocus = () => setFocused(true)
    const onBlur = () => setFocused(false)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
    }
  }, [windows])

  useEffect(() => {
    if (!isTauri()) return
    const appWindow = getCurrentWindow()
    let active = true
    let unlisten: (() => void) | undefined
    let latestRequest = 0

    const refreshMaximized = () => {
      const request = ++latestRequest
      appWindow.isMaximized().then((value) => {
        if (active && request === latestRequest) setMaximized(value)
      }).catch(() => {})
    }

    refreshMaximized()

    appWindow.onResized(refreshMaximized).then((fn) => {
      if (active) {
        unlisten = fn
      } else {
        fn()
      }
    }).catch(() => {})

    return () => {
      active = false
      unlisten?.()
    }
  }, [])

  if (!isTauri()) return null

  const appWindow = getCurrentWindow()
  const controls = [
    { label: 'Minimize', Icon: Minus, run: () => appWindow.minimize() },
    { label: maximized ? 'Restore' : 'Maximize', Icon: maximized ? Copy : Square, run: () => appWindow.toggleMaximize() },
    { label: 'Close', Icon: X, run: () => appWindow.close() },
  ] as const

  return (
    <div className="flex h-full shrink-0 items-center" data-windows-caption={windows ? (focused ? 'active' : 'inactive') : undefined}>
      {controls.map(({ label, Icon, run }) => (
        <Tooltip key={label === 'Restore' ? 'Maximize' : label} label={label} side="bottom">
          <button
            type="button"
            aria-label={label + ' window'}
            onClick={() => void run().catch(() => {})}
            className={windows
              ? label === 'Close' ? 'caption-button caption-close' : 'caption-button'
              : 'flex h-10 w-11 items-center justify-center text-muted-foreground transition-colors ' +
                (label === 'Close' ? 'hover:bg-red-500/20 hover:text-red-400' : 'hover:bg-[var(--bg-hover)] hover:text-foreground')}
          >
            {windows
              ? <span aria-hidden="true">{windowsGlyphs[label]}</span>
              : <Icon size={label === 'Restore' ? 12 : 14} strokeWidth={1.5} />}
          </button>
        </Tooltip>
      ))}
    </div>
  )
}
