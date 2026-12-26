import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { Copy, Minus, Square, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Tooltip } from './ui/tooltip'

export function WindowControls() {
  const [maximized, setMaximized] = useState(false)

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

  return (
    <div className="flex h-full items-center">
      <Tooltip label="Minimize" side="bottom">
        <button
          type="button"
          aria-label="Minimize window"
          onClick={() => void appWindow.minimize().catch(() => {})}
          className="flex h-10 w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
        >
          <Minus size={14} strokeWidth={1.5} />
        </button>
      </Tooltip>
      <Tooltip label={maximized ? 'Restore' : 'Maximize'} side="bottom">
        <button
          type="button"
          aria-label={maximized ? 'Restore window' : 'Maximize window'}
          onClick={() => void appWindow.toggleMaximize().catch(() => {})}
          className="flex h-10 w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-[var(--bg-hover)] hover:text-foreground"
        >
          {maximized ? <Copy size={12} strokeWidth={1.5} /> : <Square size={12} strokeWidth={1.5} />}
        </button>
      </Tooltip>
      <Tooltip label="Close" side="bottom">
        <button
          type="button"
          aria-label="Close window"
          onClick={() => void appWindow.close().catch(() => {})}
          className="flex h-10 w-11 items-center justify-center text-muted-foreground transition-colors hover:bg-red-500/20 hover:text-red-400"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      </Tooltip>
    </div>
  )
}
