import { invoke, isTauri } from '@tauri-apps/api/core'
import { create } from 'zustand'
import { shallow } from 'zustand/vanilla/shallow'

type Status = { speech: boolean; answers: boolean; running: boolean; progress: number | null }
type Setup = { status?: Status; starting: boolean; error: boolean }

export const useModelSetup = create<Setup>(() => ({ starting: false, error: false }))

export function observeModels() {
  if (!isTauri()) return
  let active = true
  let timer: number
  async function refresh() {
    try {
      const status = await invoke<Status>('model_status')
      if (!active || !status) return
      useModelSetup.setState(current =>
        !current.error && shallow(current.status, status) ? current : { status, error: false },
      )
      if (status.answers && status.speech) return
    } catch {
      if (active && !useModelSetup.getState().error) useModelSetup.setState({ error: true })
    }
    if (active) timer = window.setTimeout(refresh, 1200)
  }
  void refresh()
  return () => { active = false; window.clearTimeout(timer) }
}

export async function retrySetup() {
  if (useModelSetup.getState().starting) return
  useModelSetup.setState({ starting: true })
  try {
    await invoke('setup_models')
    await new Promise(resolve => window.setTimeout(resolve, 1600))
  } catch {
    useModelSetup.setState({ error: true })
  } finally {
    useModelSetup.setState({ starting: false })
  }
}
