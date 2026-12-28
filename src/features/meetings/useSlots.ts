import { invoke, isTauri } from '@tauri-apps/api/core'
import { useEffect, useRef, useState } from 'react'

export const CREDENTIAL_MANAGER_ERROR = 'Could not access Windows Credential Manager.'

export async function loadGroqSlots(
  invokeFn: <T>(cmd: string) => Promise<T>,
  setSlots: (slots: number[]) => void,
  setError: (error: string) => void,
  isCurrent: () => boolean = () => true,
) {
  try {
    const result = await invokeFn<number[]>('groq_slots')
    if (!isCurrent()) return
    setSlots(Array.isArray(result) ? result : [])
    setError('')
  } catch {
    if (isCurrent()) {
      setSlots([])
      setError(CREDENTIAL_MANAGER_ERROR)
    }
  }
}

export function useSlots() {
  const [slots, setSlots] = useState<number[]>([])
  const [error, setError] = useState('')
  const latest = useRef(0)
  function reload() {
    const request = ++latest.current
    return loadGroqSlots(invoke, setSlots, setError, () => request === latest.current)
  }
  async function refresh() {
    if (!isTauri()) return
    await reload()
  }
  useEffect(() => {
    if (!isTauri()) return
    void reload()
  }, [])
  return { slots, error, setError, refresh }
}
