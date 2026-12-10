'use client'

import React, { useEffect, useState } from 'react'
import {
  type ConnectionState,
  getConnectionState,
  subscribeConnectionState,
} from '@/lib/api/client'

/**
 * Non-blocking Liquid Glass status pill shown only when the backend is waking from
 * Railway App Sleeping or experiencing a transient connection interruption.
 * Renders null during normal online operation (zero DOM/layout impact).
 */
export function ConnectionStatusBanner() {
  const [state, setState] = useState<ConnectionState>('online')

  useEffect(() => {
    setState(getConnectionState())
    return subscribeConnectionState(setState)
  }, [])

  if (state === 'online') return null

  const isWaking = state === 'waking'
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 pointer-events-none px-4"
    >
      <div className="liquid-surface pointer-events-auto flex items-center gap-2.5 rounded-full border border-white/25 bg-white/80 px-4 py-2 text-xs font-medium text-neutral-900 shadow-lg backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/80 dark:text-neutral-100">
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${
            isWaking ? 'bg-amber-500 animate-pulse' : 'bg-rose-500'
          }`}
        />
        <span>
          {isWaking
            ? 'Waking SmartCard service…'
            : 'Connection interrupted — please retry in a moment.'}
        </span>
      </div>
    </div>
  )
}
