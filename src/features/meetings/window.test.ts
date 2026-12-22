import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true }))
vi.mock('@tauri-apps/plugin-global-shortcut', () => ({
  register: vi.fn(async () => {}),
  unregister: vi.fn(async () => {}),
}))
vi.mock('@tauri-apps/api/window', () => ({
  LogicalSize: class {
    constructor(public width: number, public height: number) {}
  },
  PhysicalPosition: class {
    constructor(public x: number, public y: number) {}
  },
  currentMonitor: vi.fn(),
  getCurrentWindow: vi.fn(),
}))

import { currentMonitor, getCurrentWindow, PhysicalPosition } from '@tauri-apps/api/window'
import { enterOverlay } from './window'

function createWindow() {
  const win = {
    isMaximized: vi.fn(async () => false),
    unmaximize: vi.fn(async () => {}),
    innerSize: vi.fn(async () => ({ width: 1200, height: 800 })),
    outerPosition: vi.fn(async () => ({ x: 40, y: 30 })),
    setSize: vi.fn(async () => {}),
    setPosition: vi.fn(async () => {}),
    maximize: vi.fn(async () => {}),
    setAlwaysOnTop: vi.fn(async () => {}),
    setSkipTaskbar: vi.fn(async () => {}),
    setShadow: vi.fn(async () => {}),
    setContentProtected: vi.fn(async () => {}),
    setMinSize: vi.fn(async () => {}),
    setFocus: vi.fn(async () => {}),
  }
  vi.mocked(getCurrentWindow).mockReturnValue(win as never)
  return win
}

async function startOverlay(maximized = false) {
  const win = createWindow()
  win.isMaximized.mockResolvedValue(maximized)
  const restore = await enterOverlay()
  win.setSize.mockClear()
  win.setPosition.mockClear()
  win.maximize.mockClear()
  win.setAlwaysOnTop.mockClear()
  return { win, restore }
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 0
  })
  vi.mocked(currentMonitor).mockResolvedValue({
    scaleFactor: 1,
    workArea: { position: { x: 0, y: 0 }, size: { width: 1920, height: 1080 } },
  } as never)
})

describe('overlay restore', () => {
  it('restores size and position when every step succeeds', async () => {
    const { win, restore } = await startOverlay()

    await restore()

    expect(win.setSize).toHaveBeenCalledWith({ width: 1200, height: 800 })
    expect(win.setPosition).toHaveBeenCalledWith(new PhysicalPosition(40, 30))
    expect(win.maximize).not.toHaveBeenCalled()
  })

  it('still restores position and maximized state when size fails', async () => {
    const { win, restore } = await startOverlay(true)
    win.setSize.mockRejectedValue(new Error('size unavailable'))

    await expect(restore()).rejects.toThrow('restore')

    expect(win.setPosition).toHaveBeenCalledWith(new PhysicalPosition(40, 30))
    expect(win.maximize).toHaveBeenCalledTimes(1)
  })

  it('still restores size and maximized state when position fails', async () => {
    const { win, restore } = await startOverlay(true)
    win.setPosition.mockRejectedValue(new Error('position unavailable'))

    await expect(restore()).rejects.toThrow('restore')

    expect(win.setSize).toHaveBeenCalledWith({ width: 1200, height: 800 })
    expect(win.maximize).toHaveBeenCalledTimes(1)
  })

  it('restores size and position when maximizing fails', async () => {
    const { win, restore } = await startOverlay(true)
    win.maximize.mockRejectedValue(new Error('maximize unavailable'))

    await expect(restore()).rejects.toThrow('restore')

    expect(win.setSize).toHaveBeenCalledWith({ width: 1200, height: 800 })
    expect(win.setPosition).toHaveBeenCalledWith(new PhysicalPosition(40, 30))
  })

  it('restores window geometry when a cleanup step fails', async () => {
    const { win, restore } = await startOverlay()
    win.setAlwaysOnTop.mockRejectedValue(new Error('always on top unavailable'))

    await expect(restore()).rejects.toThrow('restore')

    expect(win.setSize).toHaveBeenCalledWith({ width: 1200, height: 800 })
    expect(win.setPosition).toHaveBeenCalledWith(new PhysicalPosition(40, 30))
  })
})
