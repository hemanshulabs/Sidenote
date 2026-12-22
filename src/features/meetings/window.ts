import { loadAppearance } from './appearance'
import { isTauri } from '@tauri-apps/api/core'
import { register, unregister } from '@tauri-apps/plugin-global-shortcut'
import { currentMonitor, getCurrentWindow, LogicalSize, PhysicalPosition } from '@tauri-apps/api/window'

const MIN_OVERLAY_WIDTH = 360
const MIN_OVERLAY_HEIGHT = 56
const MIN_OPEN_HEIGHT = 120
const SCREEN_MARGIN = 24

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

// Reuse the main window so the resume never crosses into a second webview.
export async function enterOverlay() {
  if (!isTauri()) return async () => {}
  const window = getCurrentWindow()
  let shadowDisabled = false
  let skipped = false
  const keys: string[] = []
  let closing = false
  const maximized = await window.isMaximized()
  if (maximized) {
    await window.unmaximize()
    // Let Windows finish restoring the window frame before reading its bounds.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  }
  const [size, position, monitor] = await Promise.all([
    window.innerSize(), window.outerPosition(), currentMonitor(),
  ]).catch(async error => {
    if (maximized) await window.maximize()
    throw error
  })

  async function restore() {
    closing = true
    // Attempt every cleanup step even if a display has been disconnected.
    const cleanupResults = await Promise.allSettled([
      window.setAlwaysOnTop(false),
      ...(skipped ? [window.setSkipTaskbar(false)] : []),
      ...keys.map(key => unregister(key)),
      shadowDisabled ? window.setShadow(true) : Promise.resolve(),
      window.setContentProtected(false),
      window.setMinSize(new LogicalSize(760, 560)),
    ])
    // Size, position and maximized state are independent, so a transient
    // failure in one must not skip the others.
    const geometryResults = await Promise.allSettled([
      window.setSize(size),
      window.setPosition(position),
      ...(maximized ? [window.maximize()] : []),
    ])
    if ([...cleanupResults, ...geometryResults].some(result => result.status === 'rejected')) {
      throw new Error('restore')
    }
  }

  try {
    const appearance = loadAppearance()
    await window.setContentProtected(true)
    // On Windows the undecorated window shadow also draws an outer frame.
    // Older running desktop builds may lack this capability until restarted.
    shadowDisabled = await window.setShadow(false).then(() => true, () => false)
    await window.setMinSize(new LogicalSize(MIN_OVERLAY_WIDTH, MIN_OVERLAY_HEIGHT))
    const scale = monitor?.scaleFactor ?? 1
    const maxLogicalWidth = monitor
      ? Math.max(MIN_OVERLAY_WIDTH, Math.floor(monitor.workArea.size.width / scale) - SCREEN_MARGIN * 2)
      : 900
    const maxLogicalHeight = monitor
      ? Math.max(MIN_OPEN_HEIGHT, Math.floor(monitor.workArea.size.height / scale) - SCREEN_MARGIN * 2)
      : 600
    const targetWidth = clamp(Math.round(appearance.width), MIN_OVERLAY_WIDTH, maxLogicalWidth)
    const targetHeight = clamp(Math.round(Math.min(appearance.maxHeight, 220)), MIN_OPEN_HEIGHT, maxLogicalHeight)
    await window.setSize(new LogicalSize(targetWidth, targetHeight))
    if (monitor) {
      const { position: areaPos, size: areaSize } = monitor.workArea
      const margin = Math.round(SCREEN_MARGIN * scale)
      const physWidth = Math.round(targetWidth * scale)
      const physHeight = Math.round(targetHeight * scale)
      const x = clamp(areaPos.x + areaSize.width - physWidth - margin, areaPos.x, Math.max(areaPos.x, areaPos.x + areaSize.width - physWidth))
      const y = clamp(areaPos.y + margin, areaPos.y, Math.max(areaPos.y, areaPos.y + areaSize.height - physHeight))
      await window.setPosition(new PhysicalPosition(x, y))
    }
    await window.setAlwaysOnTop(true)
    // Keep the taskbar fallback when the keyboard entry point is unavailable.
    for (const action of ['focus', 'toggle', 'up', 'down'] as const) {
      const key = 'Ctrl+Shift+' + { focus: 'F8', toggle: 'F9', up: 'F10', down: 'F11' }[action]
      try {
        await register(key, event => {
          if (closing || event.state !== 'Pressed') return
          if (action === 'focus') void window.setFocus().catch(() => {})
          else globalThis.dispatchEvent(new CustomEvent('overlay-control', { detail: action }))
        })
        keys.push(key)
        if (action === 'focus') {
          await window.setSkipTaskbar(true)
          skipped = true
        }
      } catch {
        // An occupied shortcut must not block other controls.
      }
    }
    return restore
  } catch (error) {
    await restore()
    throw error
  }
}
