import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultAppearance } from './appearance'

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  isTauri: vi.fn(() => true),
}))

vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke, isTauri: mocks.isTauri }))

const key = 'sidenote.overlay.appearance.v1'
const storedPreferences = {
  theme: 'dark', sidebarOpen: true, tab: 'today', privacyReviewed: false,
  audioTested: false, shareVerified: false, appearance: defaultAppearance,
}

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  return {
    getItem: (name: string) => values.get(name) ?? null,
    setItem: (name: string, value: string) => void values.set(name, value),
    removeItem: (name: string) => void values.delete(name),
    clear: () => values.clear(),
  }
}

async function loadAppearanceModule() {
  vi.resetModules()
  return import('./appearance')
}

beforeEach(() => {
  mocks.invoke.mockReset()
  vi.stubGlobal('window', { innerWidth: 1024 })
})

describe('legacy appearance migration', () => {
  it('writes a legacy appearance over existing preferences before removing it', async () => {
    const legacy = { ...defaultAppearance, opacity: 41, accent: '#123456' }
    vi.stubGlobal('localStorage', memoryStorage({ [key]: JSON.stringify(legacy) }))
    mocks.invoke.mockImplementation((command: string) => {
      if (command === 'workspace_load') {
        return Promise.resolve({ meetings: [], preferences: storedPreferences })
      }
      return Promise.resolve()
    })

    const appearance = await loadAppearanceModule()
    await (await import('@/lib/storage')).readWorkspace()
    await appearance.migrateAppearance()

    expect(mocks.invoke).toHaveBeenCalledWith('workspace_write', {
      change: {
        kind: 'preferences',
        value: expect.objectContaining({
          appearance: expect.objectContaining({ opacity: 41, accent: '#123456' }),
        }),
      },
    })
    expect(localStorage.getItem(key)).toBeNull()
    expect(appearance.loadAppearance()).toMatchObject({ opacity: 41, accent: '#123456' })
  })

  it('keeps the migrated value after a restart without local storage', async () => {
    const legacy = { ...defaultAppearance, opacity: 41 }
    vi.stubGlobal('localStorage', memoryStorage({ [key]: JSON.stringify(legacy) }))
    mocks.invoke.mockImplementation((command: string) => {
      if (command === 'workspace_load') {
        return Promise.resolve({ meetings: [], preferences: storedPreferences })
      }
      return Promise.resolve()
    })
    const first = await loadAppearanceModule()
    await (await import('@/lib/storage')).readWorkspace()
    await first.migrateAppearance()
    const saved = mocks.invoke.mock.calls.find(([command]) => command === 'workspace_write')![1].change.value

    vi.resetModules()
    mocks.invoke.mockReset()
    mocks.invoke.mockImplementation((command: string) => {
      if (command === 'workspace_load') return Promise.resolve({ meetings: [], preferences: saved })
      return Promise.resolve()
    })
    vi.stubGlobal('localStorage', memoryStorage())
    const storage = await import('@/lib/storage')
    await storage.readWorkspace()
    const restarted = await import('./appearance')
    await restarted.migrateAppearance()

    expect(mocks.invoke).not.toHaveBeenCalledWith('workspace_write', expect.anything())
    expect(restarted.loadAppearance().opacity).toBe(41)
  })

  it('creates the preferences row on a fresh install', async () => {
    vi.stubGlobal('localStorage', memoryStorage())
    mocks.invoke.mockImplementation((command: string) => {
      if (command === 'workspace_load') return Promise.resolve({ meetings: [], preferences: null })
      return Promise.resolve()
    })

    const appearance = await loadAppearanceModule()
    await appearance.migrateAppearance()

    expect(mocks.invoke).toHaveBeenCalledWith('workspace_write', {
      change: {
        kind: 'preferences',
        value: expect.objectContaining({ appearance: defaultAppearance }),
      },
    })
  })

  it('leaves the legacy value in place when the write fails', async () => {
    const legacy = { ...defaultAppearance, opacity: 41 }
    vi.stubGlobal('localStorage', memoryStorage({ [key]: JSON.stringify(legacy) }))
    mocks.invoke.mockImplementation((command: string) => {
      if (command === 'workspace_load') {
        return Promise.resolve({ meetings: [], preferences: storedPreferences })
      }
      return Promise.reject(new Error('storage_unavailable'))
    })

    const appearance = await loadAppearanceModule()
    await (await import('@/lib/storage')).readWorkspace()
    await appearance.migrateAppearance()

    expect(localStorage.getItem(key)).toBe(JSON.stringify(legacy))
  })
})
