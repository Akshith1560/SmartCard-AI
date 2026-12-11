'use client'

import React, { useEffect, useState } from 'react'
import {
  type ConnectionState,
  getConnectionState,
  subscribeConnectionState,
} from '@/lib/api/client'

/**
 * Transient, non-blocking Liquid Glass status pill shown ONLY while an active
 * Railway cold-start retry (HTTP 502/503/504) is in flight.
 * Uses pointer-events-none so it never obscures interactive controls or triggers
 * overlap regressions in cross-device browser checks.
 */
export function ConnectionStatusBanner() {
  const [state, setState] = useState<ConnectionState>('online')

  useEffect(() => {
    setState(getConnectionState())
    return subscribeConnectionState(setState)
  }, [])

  if (state !== 'waking') return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 left-1/2 z-40 -translate-x-1/2 pointer-events-none px-4"
    >
      <div className="liquid-surface pointer-events-none flex items-center gap-2.5 rounded-full border border-white/25 bg-white/80 px-4 py-2 text-xs font-medium text-neutral-900 shadow-lg backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/80 dark:text-neutral-100">
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-amber-500 animate-pulse"
        />
        <span>Waking SmartCard service…</span>
      </div>
    </div>
  )
}
