'use client'

import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'

/**
 * Route-adjacency transition graph: prioritizes only the most likely next
 * destinations from the user's current workspace instead of blindly warming
 * every route in the app.
 */
const NEXT_LIKELY_ROUTES: Record<string, string[]> = {
  '/': ['/dashboard', '/analyse', '/wallet'],
  '/dashboard': ['/analyse', '/wallet', '/offers'],
  '/analyse': ['/offers', '/checkout-lab', '/wallet'],
  '/wallet': ['/wallet/add', '/analyse', '/rewards'],
  '/offers': ['/analyse', '/price-intel', '/wallet'],
  '/price-intel': ['/analyse', '/offers'],
  '/analytics': ['/analytics/missed', '/rewards', '/dashboard'],
  '/emi': ['/analyse', '/financial-lab'],
  '/card-catalog': ['/wallet/add', '/analyse'],
  '/settings': ['/settings/privacy', '/dashboard'],
}

const DEFAULT_FALLBACK_ROUTES = ['/dashboard', '/analyse']
const MAX_SESSION_PREFETCH_BUDGET = 18

// Shared across route changes in the same tab session so routes aren't re-fetched
const sessionPrefetched = new Set<string>()

function resolveIdlePrefetchBudget(): number {
  if (typeof navigator === 'undefined') return 0
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
  }
  if (nav.connection?.saveData) return 0
  const net = nav.connection?.effectiveType
  if (net === '2g' || net === 'slow-2g') return 0
  if (net === '3g') return 2
  return 3
}

function normalizeInternalHref(anchor: HTMLAnchorElement | null): string | null {
  if (!anchor) return null
  const rawHref = anchor.getAttribute('href')
  if (!rawHref || !rawHref.startsWith('/') || rawHref.startsWith('//')) return null
  if (anchor.target && anchor.target !== '_self') return null
  if (anchor.hasAttribute('download')) return null
  const clean = rawHref.split('#')[0].split('?')[0]
  return clean || null
}

/**
 * Intelligent Prefetch Budgeting & Instant Navigation Engine:
 * 1. Passive hover/touch/focus intent prefetching for any targeted link,
 *    bounded by a strict session budget (MAX_SESSION_PREFETCH_BUDGET).
 * 2. Network-aware idle warming of only the top 2–3 likely next destinations
 *    from the current route adjacency graph (0 on Save-Data / 2G).
 */
export function startInstantNavigationEngine(router: AppRouterInstance, currentPath: string): () => void {
  if (typeof window === 'undefined') return () => {}
  // Touching a link to scroll shouldn't start extra route downloads.
  if (window.matchMedia?.('(hover: none) and (pointer: coarse)').matches) return () => {}
  const idleBudget = resolveIdlePrefetchBudget()
  sessionPrefetched.add(currentPath)

  const prefetchWithBudget = (href: string | null) => {
    if (!href || sessionPrefetched.has(href)) return
    if (sessionPrefetched.size >= MAX_SESSION_PREFETCH_BUDGET) return
    sessionPrefetched.add(href)
    try {
      router.prefetch(href)
    } catch {
      /* ignore transient prefetch errors */
    }
  }

  const onIntent = (event: Event) => {
    if (idleBudget === 0) return
    const target = event.target as HTMLElement | null
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null
    const href = normalizeInternalHref(anchor)
    if (href) prefetchWithBudget(href)
  }

  document.addEventListener('pointerenter', onIntent, { capture: true, passive: true })
  document.addEventListener('touchstart', onIntent, { capture: true, passive: true })
  document.addEventListener('focusin', onIntent, { capture: true, passive: true })

  let cancelled = false
  const timers: number[] = []
  const candidates = (NEXT_LIKELY_ROUTES[currentPath] || DEFAULT_FALLBACK_ROUTES)
    .filter((r) => r !== currentPath && !sessionPrefetched.has(r))
    .slice(0, idleBudget)

  const scheduleIdle = (cb: () => void, delayMs: number) => {
    const w = window as Window & {
      requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number
    }
    const id = window.setTimeout(() => {
      if (cancelled) return
      if (typeof w.requestIdleCallback === 'function') {
        w.requestIdleCallback(
          () => {
            if (!cancelled) cb()
          },
          { timeout: 2000 }
        )
      } else {
        cb()
      }
    }, delayMs)
    timers.push(id)
  }

  candidates.forEach((route, idx) => {
    scheduleIdle(() => prefetchWithBudget(route), 900 + idx * 400)
  })

  return () => {
    cancelled = true
    timers.forEach((id) => window.clearTimeout(id))
    document.removeEventListener('pointerenter', onIntent, { capture: true })
    document.removeEventListener('touchstart', onIntent, { capture: true })
    document.removeEventListener('focusin', onIntent, { capture: true })
  }
}
