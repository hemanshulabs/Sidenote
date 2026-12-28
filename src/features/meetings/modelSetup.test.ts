import { invoke } from '@tauri-apps/api/core'
import { expect, it, vi } from 'vitest'
import { observeModels, useModelSetup } from './modelSetup'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(), isTauri: () => true }))

it('only publishes changes to model progress, failure and recovery', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
  const pending = { answers: false, speech: true, running: true, progress: 10 }
  vi.mocked(invoke).mockResolvedValueOnce(pending)
    .mockResolvedValueOnce({ ...pending })
    .mockResolvedValueOnce({ ...pending, progress: 20 })
    .mockRejectedValueOnce('unavailable')
    .mockRejectedValueOnce('unavailable')
    .mockResolvedValueOnce({ ...pending, progress: 20 })
  const changed = vi.fn()
  const unsubscribe = useModelSetup.subscribe(changed)
  const dispose = observeModels()
  try {
    await vi.advanceTimersByTimeAsync(1200)
    expect(changed).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1200)
    expect(useModelSetup.getState().status?.progress).toBe(20)
    await vi.advanceTimersByTimeAsync(2400)
    expect(changed).toHaveBeenCalledTimes(3)
    expect(useModelSetup.getState().error).toBe(true)
    await vi.advanceTimersByTimeAsync(1200)
    expect(changed).toHaveBeenCalledTimes(4)
    expect(useModelSetup.getState().error).toBe(false)
  } finally {
    dispose?.()
    unsubscribe()
    useModelSetup.setState(useModelSetup.getInitialState(), true)
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
