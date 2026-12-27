import { afterEach, describe, expect, it, vi } from 'vitest'
import { isConfiguredEndpoint } from './endpoint'

describe('isConfiguredEndpoint', () => {
  it('rejects the placeholder and non-HTTPS values', () => {
    expect(isConfiguredEndpoint('<YOUR_WORKER_URL>')).toBe(false)
    expect(isConfiguredEndpoint('http://example.workers.dev')).toBe(false)
    expect(isConfiguredEndpoint('')).toBe(false)
  })

  it('accepts a deployed Worker URL', () => {
    expect(isConfiguredEndpoint('https://sidenote-feedback.example.workers.dev')).toBe(true)
  })
})

describe('restoring the feedback outbox', () => {
  const failed = {
    id: 'sample-1', text: 'Example feedback', category: 'idea', version: '1.0',
    platform: 'web', createdAt: 1700000000000, status: 'failed', attempts: 1,
  }

  async function restore(items: unknown[]) {
    vi.useFakeTimers()
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(items), setItem: vi.fn() })
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const { useFeedback } = await import('./outbox')
    return useFeedback.getState().items
  }

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it.each([undefined, null, -1, 'bad', 1.5])('restores %s attempts with a normal first retry', async attempts => {
    const items = await restore([{ ...failed, attempts }])
    expect(items).toEqual([{ ...failed, attempts: 0 }])
    await vi.advanceTimersByTimeAsync(29_999)
    expect(fetch).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('drops malformed entries without losing a good retry or a sent receipt', async () => {
    const receipt = { ...failed, id: 'sent-1', status: 'sent', text: '', issueNumber: 2 }
    const invalid = [
      { id: '' }, { id: 'bad id' }, { category: 'invalid' }, { category: undefined },
      { createdAt: -1 }, { createdAt: 'yesterday' }, { createdAt: 1e20 }, { text: ' ' },
      { platform: null }, { version: 123 }, { status: 'invalid' },
    ]
    const items = await restore([null, ...invalid.map(fields => ({ ...failed, ...fields })), failed, receipt])
    expect(items).toEqual([failed, receipt])
    await vi.advanceTimersByTimeAsync(59_999)
    expect(fetch).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('aborts a stalled browser fetch after 15 seconds, marks it failed, and schedules retry', async () => {
    vi.useFakeTimers()
    const queued = { ...failed, id: 'stalled-1', status: 'queued', attempts: 0 }
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify([queued]), setItem: vi.fn() })
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })),
    )
    const { useFeedback } = await import('./outbox')
    expect(useFeedback.getState().items[0].status).toBe('sending')
    expect(fetch).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(14_999)
    expect(useFeedback.getState().items[0].status).toBe('sending')

    await vi.advanceTimersByTimeAsync(1)
    expect(useFeedback.getState().items[0]).toMatchObject({
      status: 'failed',
      error: 'network',
      attempts: 1,
    })

    await vi.advanceTimersByTimeAsync(59_999)
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
