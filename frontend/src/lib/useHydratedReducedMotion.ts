'use client'

import { useSyncExternalStore } from 'react'

// Keep server and hydration renders identical; apply browser preferences
// immediately after hydration and subscribe to subsequent changes.
const query = '(prefers-reduced-motion: reduce)'
const subscribe = (notify: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const media = window.matchMedia(query)
  if (media.addEventListener) {
    media.addEventListener('change', notify)
    return () => media.removeEventListener('change', notify)
  }
  media.addListener(notify)
  return () => media.removeListener(notify)
}
const snapshot = () => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches
const serverSnapshot = () => false

export function useHydratedReducedMotion() {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot)
}
