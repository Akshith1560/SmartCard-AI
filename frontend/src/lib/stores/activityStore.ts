import { create } from 'zustand'

export type ActivityStatus = 'running' | 'success' | 'warning' | 'error'

export interface Activity {
  id: string
  kind: string // e.g. "Price comparison", "SKU matching"
  status: ActivityStatus
  detail?: string
  startedAt: number
  finishedAt?: number
}

interface ActivityState {
  activities: Activity[]
  start: (kind: string, detail?: string) => string
  finish: (id: string, status: Exclude<ActivityStatus, 'running'>, detail?: string) => void
  dismiss: (id: string) => void
}

/**
 * Real application activity only: entries exist because an actual request was
 * started, and their status comes from that request's outcome. Nothing is seeded.
 */
export const useActivityStore = create<ActivityState>((set) => ({
  activities: [],
  start: (kind, detail) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    set((s) => ({
      activities: [{ id, kind, status: 'running' as const, detail, startedAt: Date.now() }, ...s.activities].slice(0, 6),
    }))
    return id
  },
  finish: (id, status, detail) =>
    set((s) => ({
      activities: s.activities.map((a) =>
        a.id === id ? { ...a, status, detail: detail ?? a.detail, finishedAt: Date.now() } : a
      ),
    })),
  dismiss: (id) => set((s) => ({ activities: s.activities.filter((a) => a.id !== id) })),
}))

/** Wrap an async call so its lifecycle is reported as an activity. */
export async function trackActivity<T>(
  kind: string,
  fn: () => Promise<T>,
  opts?: { detail?: string; successDetail?: (r: T) => string | undefined; warn?: (r: T) => boolean }
): Promise<T | undefined> {
  const { start, finish } = useActivityStore.getState()
  const id = start(kind, opts?.detail)
  try {
    const r = await fn()
    finish(id, opts?.warn?.(r) ? 'warning' : 'success', opts?.successDetail?.(r))
    return r
  } catch (e) {
    finish(id, 'error', e instanceof Error ? e.message : 'Request failed')
    return undefined
  }
}
