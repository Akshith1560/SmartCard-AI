'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Inbox, Loader2 } from 'lucide-react'
import { ApiError } from '@/lib/api/client'

export type PanelRequestState = {
  phase: 'loading' | 'success' | 'error'
  message?: string
  auth?: boolean
  notFound?: boolean
  validation?: boolean
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  return (error as { name?: string }).name === 'AbortError'
}

export function usePanelRequests() {
  const [states, setStates] = useState<Record<string, PanelRequestState>>({})
  const versions = useRef<Record<string, number>>({})
  const controllers = useRef<Record<string, AbortController>>({})

  useEffect(() => {
    const active = controllers.current
    return () => {
      Object.values(active).forEach((c) => c.abort())
    }
  }, [])

  const run = useCallback(
    async <T,>(
      key: string,
      request: (signal: AbortSignal) => Promise<T>,
      apply: (data: T) => void,
      clear?: () => void
    ) => {
      controllers.current[key]?.abort()
      const controller = new AbortController()
      controllers.current[key] = controller

      const version = (versions.current[key] || 0) + 1
      versions.current[key] = version
      clear?.()
      setStates((prev) => ({ ...prev, [key]: { phase: 'loading' } }))
      try {
        const result = await request(controller.signal)
        if (versions.current[key] !== version || controller.signal.aborted) return
        apply(result)
        setStates((prev) => ({ ...prev, [key]: { phase: 'success' } }))
      } catch (error) {
        if (versions.current[key] !== version || controller.signal.aborted || isAbortError(error)) return
        const auth = error instanceof ApiError && (error.status === 401 || error.status === 403)
        // A 404 is a definitive answer from the server, not an outage: say so and don't offer a retry.
        const notFound = error instanceof ApiError && error.status === 404
        const validation = error instanceof ApiError && (error.status === 400 || error.status === 422)
        const rateLimited = error instanceof ApiError && error.status === 429
        const message = auth
          ? 'Sign in or check your access to this information.'
          : notFound
          ? 'It may have been removed, expired, or the link may be wrong.'
          : validation
          ? error.detail
          : rateLimited
          ? 'Too many requests right now. Please wait a moment and try again.'
          : error instanceof ApiError && error.status === 408
          ? 'The service took too long to respond.'
          : error instanceof ApiError && error.status === 0
          ? error.detail
          : 'Live information could not be loaded. Please try again.'
        setStates((prev) => ({ ...prev, [key]: { phase: 'error', message, auth, notFound, validation } }))
      }
    },
    []
  )

  const setValidationError = useCallback((key: string, message: string) => {
    controllers.current[key]?.abort()
    versions.current[key] = (versions.current[key] || 0) + 1
    setStates((prev) => ({ ...prev, [key]: { phase: 'error', message, validation: true } }))
  }, [])

  const reset = useCallback((key: string) => {
    controllers.current[key]?.abort()
    versions.current[key] = (versions.current[key] || 0) + 1
    setStates((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }, [])

  return { states, run, setValidationError, reset }
}

export function PanelStatus({
  state,
  empty = false,
  onRetry,
  idle = 'Results will appear here.',
  emptyMessage = 'No records available',
}: {
  state?: PanelRequestState
  empty?: boolean
  onRetry?: () => void
  idle?: string
  emptyMessage?: string
}) {
  if (state?.phase === 'success' && !empty) return null
  const loading = state?.phase === 'loading'
  const failed = state?.phase === 'error'
  const Icon = loading ? Loader2 : failed ? AlertCircle : Inbox
  const heading = loading
    ? 'Loading live information…'
    : failed
    ? state.notFound
      ? 'Not found'
      : state.validation
      ? 'Check your inputs'
      : 'Information unavailable'
    : state
    ? emptyMessage
    : idle
  return (
    <div
      role={failed ? 'alert' : 'status'}
      aria-live="polite"
      aria-busy={loading}
      className="flex flex-col items-center justify-center gap-2 min-h-[112px] rounded-2xl border border-[rgb(var(--separator)/.15)] bg-[rgb(var(--bg-surface-sub))] p-4 text-center"
    >
      <Icon
        aria-hidden="true"
        className={'w-5 h-5 text-[rgb(var(--text-secondary))] ' + (loading ? 'motion-safe:animate-spin' : '')}
      />
      <p className="text-sm font-medium">{heading}</p>
      {failed && <p className="text-xs text-[rgb(var(--text-secondary))]">{state.message}</p>}
      {failed && state.auth && (
        <a className="text-xs font-semibold underline focus-ring" href="/auth">
          Sign in
        </a>
      )}
      {failed && !state.notFound && !state.validation && onRetry && (
        <button
          type="button"
          className="min-h-[40px] px-4 rounded-full control-border focus-ring text-xs font-semibold"
          onClick={onRetry}
        >
          Try again
        </button>
      )}
    </div>
  )
}
