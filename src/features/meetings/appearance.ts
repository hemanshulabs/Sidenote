import { preferences, updatePreferences, initializePreferences } from '@/lib/storage'

export const fonts = {
  'DM Sans': '"DM Sans Variable", sans-serif',
  Newsreader: '"Newsreader Variable", Georgia, serif',
  'Segoe UI': '"Segoe UI", sans-serif',
  Consolas: 'Consolas, monospace',
}

export const defaultAppearance = {
  opacity: 74, textSize: 19, questionSize: 14, weight: 500, lineHeight: 1.5,
  font: 'DM Sans' as keyof typeof fonts,
  background: '#0d0e10', answer: '#ffffff', question: '#e5e5e4', accent: '#f5f3ee',
  width: 540, padding: 20, radius: 14, maxHeight: 360,
  answerOnly: false, showRole: true, marker: true, border: true, centered: false,
}

export type Appearance = typeof defaultAppearance
export const limits = {
  opacity: [0, 100, 1], textSize: [13, 35, 2], questionSize: [12, 24, 1],
  weight: [400, 700, 100], lineHeight: [1.2, 2, 0.1],
  width: [360, 900, 20], padding: [10, 36, 2], radius: [0, 28, 2], maxHeight: [200, 600, 20],
} as const

const storageKey = 'sidenote.overlay.appearance.v1'

// Only the known appearance fields may cross the storage boundary.
export function parseAppearance(value: unknown): Appearance {
  const result = { ...defaultAppearance }
  if (!value || typeof value !== 'object') return result
  for (const key of Object.keys(result) as (keyof Appearance)[]) {
    const next: unknown = Reflect.get(value, key)
    if (typeof next !== typeof result[key]) continue
    if (typeof next === 'number') {
      const [min, max] = limits[key as keyof typeof limits]
      if (!Number.isFinite(next) || next < min || next > max) continue
    } else if (typeof next === 'string') {
      if (key === 'font' ? !Object.hasOwn(fonts, next) : !/^#[0-9a-f]{6}$/i.test(next)) continue
    }
    Reflect.set(result, key, next)
  }
  return result
}

function loadLegacyAppearance(): Appearance | null {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw === null) return null
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    return parseAppearance(value)
  } catch {
    return null
  }
}

export async function migrateAppearance() {
  const legacy = loadLegacyAppearance()
  if (!legacy) {
    // A fresh install still needs a persisted preferences row.
    if (!preferences) await initializePreferences(loadAppearance())
    return
  }
  // Keep the legacy copy until SQLite accepts the migrated value. If the write
  // fails, the next launch can retry instead of losing the custom appearance.
  try {
    await initializePreferences(legacy)
  } catch {
    return
  }
  try {
    localStorage.removeItem(storageKey)
  } catch {
    // The SQLite copy is authoritative even with browser storage disabled.
  }
}

export function loadAppearance(): Appearance {
  if (preferences) return parseAppearance(preferences.appearance)
  try {
    return parseAppearance(JSON.parse(localStorage.getItem(storageKey) ?? 'null'))
  } catch {
    return { ...defaultAppearance }
  }
}

export function saveAppearance(value: Appearance) {
  if (preferences) {
    updatePreferences({ appearance: parseAppearance(value) })
    return
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(parseAppearance(value)))
  } catch {
    // A restricted webview can still apply changes for this session.
  }
}
