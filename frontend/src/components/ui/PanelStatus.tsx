'use client'

import React, { useCallback, useRef, useState } from 'react'
import { AlertCircle, Inbox, Loader2 } from 'lucide-react'
import { ApiError } from '@/lib/api/client'

export type PanelRequestState = { phase: 'loading' | 'success' | 'error'; message?: string; auth?: boolean; notFound?: boolean }

export function usePanelRequests() {
  const [states, setStates] = useState<Record<string, PanelRequestState>>({})
  const versions = useRef<Record<string, number>>({})
  const run = useCallback(async <T,>(key: string, request: () => Promise<T>, apply: (data: T) => void, clear?: () => void) => {
    const version = (versions.current[key] || 0) + 1
    versions.current[key] = version
    clear?.()
    setStates(prev => ({ ...prev, [key]: { phase: 'loading' } }))
    try {
      const result = await request()
      if (versions.current[key] !== version) return
      apply(result)
      setStates(prev => ({ ...prev, [key]: { phase: 'success' } }))
    } catch (error) {
      if (versions.current[key] !== version) return
      const auth = error instanceof ApiError && (error.status === 401 || error.status === 403)
      // A 404 is a definitive answer from the server, not an outage: say so and don't offer a retry.
      const notFound = error instanceof ApiError && error.status === 404
      const message = auth ? 'Sign in or check your access to this information.'
        : notFound ? 'It may have been removed, expired, or the link may be wrong.'
        : error instanceof ApiError && error.status === 408 ? 'The service took too long to respond.'
        : 'Live information could not be loaded. Please try again.'
      setStates(prev => ({ ...prev, [key]: { phase: 'error', message, auth, notFound } }))
    }
  }, [])
  return { states, run }
}

export function PanelStatus({ state, empty = false, onRetry, idle = 'Results will appear here.' }: {
  state?: PanelRequestState
  empty?: boolean
  onRetry?: () => void
  idle?: string
}) {
  if (state?.phase === 'success' && !empty) return null
  const loading = state?.phase === 'loading'
  const failed = state?.phase === 'error'
  const Icon = loading ? Loader2 : failed ? AlertCircle : Inbox
  return (
    <div role={failed ? 'alert' : 'status'} aria-live="polite" aria-busy={loading}
      className="flex flex-col items-center justify-center gap-2 min-h-[112px] rounded-2xl border border-[rgb(var(--separator)/.15)] bg-[rgb(var(--bg-surface-sub))] p-4 text-center">
      <Icon aria-hidden="true" className={'w-5 h-5 text-[rgb(var(--text-secondary))] ' + (loading ? 'motion-safe:animate-spin' : '')} />
      <p className="text-sm font-medium">{loading ? 'Loading live information…' : failed ? (state.notFound ? 'Not found' : 'Information unavailable') : state ? 'No records available' : idle}</p>
      {failed && <p className="text-xs text-[rgb(var(--text-secondary))]">{state.message}</p>}
      {failed && state.auth && <a className="text-xs font-semibold underline focus-ring" href="/auth">Sign in</a>}
      {failed && !state.notFound && onRetry && <button type="button" className="min-h-[40px] px-4 rounded-full control-border focus-ring text-xs font-semibold" onClick={onRetry}>Try again</button>}
    </div>
  )
}
