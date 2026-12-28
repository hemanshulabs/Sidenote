import { isTauri } from '@tauri-apps/api/core'
import { persist, readWorkspace, updatePreferences } from '@/lib/storage'
import { migrateAppearance } from './appearance'
import { create } from 'zustand'
import { prepareAgent, type Agent, type Brief } from './agent'
import { buildVectors, restoreVectors, type VectorIndex } from './vectors'

export interface Meeting {
  id: string
  brief: Brief
  agent: Agent
  ended: boolean
  revision?: string
  preparation: 'processing' | 'ready' | 'failed'
  vectors?: VectorIndex
  localAI?: boolean
  cloudSlots?: number[]
  cloudModel?: '20b' | '120b'
}

interface Workspace {
  meetings: Meeting[]
  tab: 'today' | 'past'
  selectTab: (tab: Workspace['tab']) => void
  prepare: (brief: Brief, id?: string) => Promise<Meeting>
  retry: (meeting: Meeting) => void
  remove: (id: string) => Promise<void>
  finish: (id: string) => Promise<void>
}

async function indexMeeting(meeting: Meeting) {
  const current = () => useMeetings.getState().meetings.includes(meeting)
  function replace(next: Meeting) {
    useMeetings.setState(state => ({ meetings: state.meetings.map(m => m === meeting ? next : m) }))
  }
  try {
    const encoded = await buildVectors(meeting.brief, current)
    if (!current()) return
    const vectors = restoreVectors(meeting.brief, encoded)
    if (!vectors) throw Error('invalid_index')
    await persist({ kind: 'index', id: meeting.id, revision: meeting.revision, vectors: encoded })
    if (current()) replace({ ...meeting, vectors, preparation: 'ready' })
  } catch {
    if (current()) replace({ ...meeting, preparation: 'failed' })
  }
}

export async function initializeWorkspace() {
  if (!isTauri()) return
  const data = await readWorkspace()
  const meetings = data.meetings.map<Meeting>(({ id, brief, ended, profile, version }) => {
    // Rebuild the callable retrieval index. Recompute stale profile versions.
    const agent = prepareAgent(brief)
    if (version === 1) {
      agent.skills = profile.skills
      agent.highlights = profile.highlights
    }
    const vectors = restoreVectors(brief, profile.vectors)
    return { id, brief, ended, agent, revision: profile.revision, vectors, preparation: vectors ? 'ready' : 'processing' }
  })
  await migrateAppearance()
  useMeetings.setState({ meetings, tab: data.preferences?.tab ?? 'today' })
  for (const meeting of meetings) if (!meeting.vectors) void indexMeeting(meeting)
}

export const useMeetings = create<Workspace>((set, get) => ({
  meetings: [],
  tab: 'today',
  selectTab: tab => {
    if (get().tab === tab) return
    set({ tab })
    updatePreferences({ tab })
  },
  prepare: async (brief, id) => {
    const meeting: Meeting = { id: id ?? crypto.randomUUID(), revision: crypto.randomUUID(), brief, agent: prepareAgent(brief), ended: false, preparation: 'processing' }
    const { skills, highlights } = meeting.agent
    await persist({ kind: 'prepare', id: meeting.id, brief, profile: { skills, highlights, revision: meeting.revision } })
    updatePreferences({ tab: 'today' })
    set(state => ({
      meetings: [meeting, ...state.meetings.filter(item => item.id !== meeting.id)],
      tab: 'today',
    }))
    void indexMeeting(meeting)
    return meeting
  },
  retry: meeting => {
    if (meeting.preparation !== 'failed' || !useMeetings.getState().meetings.includes(meeting)) return
    const next: Meeting = { ...meeting, preparation: 'processing' }
    set(state => ({ meetings: state.meetings.map(m => m === meeting ? next : m) }))
    void indexMeeting(next)
  },
  remove: async id => {
    await persist({ kind: 'delete', id })
    set(state => ({ meetings: state.meetings.filter(item => item.id !== id) }))
  },
  finish: async id => {
    await persist({ kind: 'finish', id })
    updatePreferences({ tab: 'past' })
    set(state => ({
      meetings: state.meetings.map(item => item.id === id ? { ...item, ended: true } : item),
      tab: 'past',
    }))
  },
}))
