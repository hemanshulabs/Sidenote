import { describe, expect, it, vi } from 'vitest'
import { CREDENTIAL_MANAGER_ERROR, loadGroqSlots } from './useSlots'

describe('loadGroqSlots', () => {
  it('clears a previous credential-access error after a subsequent successful refresh', async () => {
    let slots: number[] = []
    let error = ''
    const setSlots = (next: number[]) => {
      slots = next
    }
    const setError = (next: string) => {
      error = next
    }

    const invokeMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('credential manager unavailable'))
      .mockResolvedValueOnce([1, 2])

    await loadGroqSlots(invokeMock, setSlots, setError)
    expect(error).toBe(CREDENTIAL_MANAGER_ERROR)
    expect(slots).toEqual([])

    await loadGroqSlots(invokeMock, setSlots, setError)
    expect(error).toBe('')
    expect(slots).toEqual([1, 2])
  })

  it('normalizes non-array results to an empty list and clears error', async () => {
    let slots: number[] = [0]
    let error = CREDENTIAL_MANAGER_ERROR
    const invokeMock = vi.fn().mockResolvedValueOnce(null)

    await loadGroqSlots(
      invokeMock,
      next => {
        slots = next
      },
      next => {
        error = next
      },
    )

    expect(slots).toEqual([])
    expect(error).toBe('')
  })
})

  it('ignores a result that arrives after a newer refresh', async () => {
    let slots: number[] = []
    let current = 1
    let resolveFirst!: (value: number[]) => void
    let resolveSecond!: (value: number[]) => void
    const invokeMock = vi
      .fn()
      .mockImplementationOnce(() => new Promise<number[]>(resolve => { resolveFirst = resolve }))
      .mockImplementationOnce(() => new Promise<number[]>(resolve => { resolveSecond = resolve }))
    const setSlots = (next: number[]) => { slots = next }

    const first = loadGroqSlots(invokeMock, setSlots, () => {}, () => current === 1)
    current = 2
    const second = loadGroqSlots(invokeMock, setSlots, () => {}, () => current === 2)

    resolveFirst([9])
    await first
    expect(slots).toEqual([])
    resolveSecond([1, 3])
    await second
    expect(slots).toEqual([1, 3])
  })
