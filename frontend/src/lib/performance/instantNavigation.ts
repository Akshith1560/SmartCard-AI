'use client'

import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'

const CORE_ROUTES = [
  '/dashboard',
  '/analyse',
  '/wallet',
  '/offers',
  '/price-intel',
  '/analytics',
]

function isDataSaverActive(): boolean {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
  }
  return Boolean(
    nav.connection?.saveData ||
      nav.connection?.effectiveType === '2g' ||
      nav.connection?.effectiveType === 'slow-2g'
  )
}

function normalizeInternalHref(anchor: HTMLAnchorElement | null): string | null {
  if (!anchor) return null
  const rawHref = anchor.getAttribute('href')
  if (!rawHref || !rawHref.startsWith('/') || rawHref.startsWith('//')) return null
  if (anchor.target && anchor.target !== '_self') return null
  if (anchor.hasAttribute('download')) return null
  const clean = rawHref.split('#')[0]
  return clean || null
}

/**
 * Instant Navigation Engine:
 * 1. Passive pointer/touch/focus intent prefetching on every internal link so
 *    Next.js route bundles are already warm before the click lands.
 * 2. Idle staggered prefetching of core workspaces (WebKit-safe fallback when
 *    requestIdleCallback is unavailable), automatically paused on Save-Data/2G.
 */
export function startInstantNavigationEngine(router: AppRouterInstance, currentPath: string): () => void {
  if (typeof window === 'undefined' || isDataSaverActive()) return () => {}

  const prefetched = new Set<string>([currentPath])

  const prefetchOnce = (href: string | null) => {
    if (!href || prefetched.has(href)) return
    prefetched.add(href)
    try {
      router.prefetch(href)
    } catch {
      /* ignore transient prefetch errors */
    }
  }

  const onIntent = (event: Event) => {
    const target = event.target as HTMLElement | null
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
    const href = normalizeInternalHref(anchor)
    if (href) prefetchOnce(href)
  }

  document.addEventListener('pointerenter', onIntent, { capture: true, passive: true })
  document.addEventListener('touchstart', onIntent, { capture: true, passive: true })
  document.addEventListener('focusin', onIntent, { capture: true, passive: true })

  // Staggered idle warmup of core workspaces (WebKit-compatible fallback)
  let cancelled = false
  const timers: number[] = []
  const scheduleIdle = (cb: () => void, delayMs: number) => {
    const w = window as Window & {
      requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number
    }
    const id = window.setTimeout(() => {
      if (cancelled) return
      if (typeof w.requestIdleCallback === 'function') {
        w.requestIdleCallback(() => {
          if (!cancelled) cb()
        }, { timeout: 2000 })
      } else {
        cb()
      }
    }, delayMs)
    timers.push(id)
  }

  CORE_ROUTES.filter((r) => r !== currentPath).forEach((route, idx) => {
    scheduleIdle(() => prefetchOnce(route), 900 + idx * 350)
  })

  return () => {
    cancelled = true
    timers.forEach((id) => window.clearTimeout(id))
    document.removeEventListener('pointerenter', onIntent, { capture: true })
    document.removeEventListener('touchstart', onIntent, { capture: true })
    document.removeEventListener('focusin', onIntent, { capture: true })
  }
}
