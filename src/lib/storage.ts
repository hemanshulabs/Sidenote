import { invoke, isTauri } from '@tauri-apps/api/core'
import { create } from 'zustand'
import type { Appearance } from '@/features/meetings/appearance'
import type { Agent, Brief } from '@/features/meetings/agent'

type RecordData = { id: string; brief: Brief; profile: Pick<Agent, 'skills' | 'highlights'> & { revision?: string; vectors?: string } }
type Preferences = {
  theme: 'dark' | 'light'
  sidebarOpen: boolean
  tab: 'today' | 'past'
  privacyReviewed: boolean
  audioTested: boolean
  shareVerified: boolean
  appearance: Appearance
}
type WorkspaceData = {
  meetings: (RecordData & { ended: boolean; version: number })[]
  preferences: Preferences | null
}
type Change =
  | ({ kind: 'prepare' } & RecordData)
  | { kind: 'index'; id: string; revision?: string; vectors: string }
  | { kind: 'delete' | 'finish'; id: string }
  | { kind: 'preferences'; value: Preferences }

export const useStorage = create<{ failed: boolean }>(() => ({ failed: false }))
export let preferences: Preferences | null = null

export async function readWorkspace() {
  const data = await invoke<WorkspaceData>('workspace_load')
  preferences = data.preferences
  return data
}

// Serialize mutations without letting one failed write block subsequent retries.
let pending = Promise.resolve()
export function persist(change: Change) {
  if (!isTauri()) return Promise.resolve()
  const result = pending.then(() => invoke<void>('workspace_write', { change }))
  pending = result.catch(() => {})
  return result
}

let saving = false
export function updatePreferences(patch: Partial<Preferences>) {
  if (!preferences) return
  preferences = { ...preferences, ...patch }
  if (!saving) void flushPreferences()
}

// Keep only the latest snapshot when sliders move faster than SQLite commits.
async function flushPreferences() {
  saving = true
  while (preferences) {
    const value: Preferences = preferences
    try {
      await persist({ kind: 'preferences', value })
      useStorage.setState({ failed: false })
    } catch {
      useStorage.setState({ failed: true })
    }
    if (value === preferences) break
  }
  saving = false
}

export async function initializePreferences(appearance: Appearance) {
  if (preferences) {
    // Preferences loaded from SQLite already have a row. Persist the merged
    // appearance instead of mutating only the in-memory copy.
    preferences = { ...preferences, appearance }
    await persist({ kind: 'preferences', value: preferences })
    return
  }
  const initial: Preferences = {
    appearance, theme: 'dark', sidebarOpen: window.innerWidth >= 900, tab: 'today',
    privacyReviewed: false, audioTested: false, shareVerified: false,
  }
  await persist({ kind: 'preferences', value: initial })
  preferences = initial
}
