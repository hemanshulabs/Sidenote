export type ReleaseState<T> = { release?: T; failed: boolean }

/** A failed refresh keeps the last known release: only report failure without one. */
export function failedRefresh<T>(state: ReleaseState<T>): ReleaseState<T> {
  return { ...state, failed: !state.release }
}
