'use client'

import { useSpatialQualityStore } from '@/lib/stores/spatialQualityStore'

export type RenderTier = 'ultra' | 'balanced' | 'lite'
export type BrowserEngine = 'webkit' | 'chromium' | 'gecko' | 'other'

const TIER_ORDER: RenderTier[] = ['lite', 'balanced', 'ultra']
const SAMPLE_FRAMES = 45
const EVAL_INTERVAL_MS = 15_000
const TRANSITION_COOLDOWN_MS = 30_000
const CONSECUTIVE_REQUIRED = 2

// Hysteresis thresholds prevent rapid oscillation around a single FPS boundary
const DOWNGRADE_FROM_ULTRA_FPS = 46
const DOWNGRADE_FROM_BALANCED_FPS = 32
const UPGRADE_TO_BALANCED_FPS = 54
const UPGRADE_TO_ULTRA_FPS = 58

function detectBrowserEngine(): BrowserEngine {
  if (typeof navigator === 'undefined') return 'other'
  const ua = navigator.userAgent || ''
  if (/Chrome|Chromium|Edg|OPR|Brave/i.test(ua) && !/FxiOS/i.test(ua)) return 'chromium'
  if (/Safari|AppleWebKit/i.test(ua) && !/Chrome|Chromium|Android/i.test(ua)) return 'webkit'
  if (/Firefox|FxiOS/i.test(ua)) return 'gecko'
  return 'other'
}

function computeHardwareCeiling(): { tier: RenderTier; engine: BrowserEngine } {
  const engine = detectBrowserEngine()
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
    deviceMemory?: number
  }
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null
  const memoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null
  const saveData = Boolean(nav.connection?.saveData)
  const slowNet = nav.connection?.effectiveType === '2g' || nav.connection?.effectiveType === 'slow-2g'
  const reducedMotion =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const reducedTransparency =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-transparency: reduce)').matches

  if (saveData || slowNet || reducedMotion || reducedTransparency) {
    return { tier: 'lite', engine }
  }
  if ((cores !== null && cores <= 2) || (memoryGb !== null && memoryGb <= 2)) {
    return { tier: 'lite', engine }
  }
  if ((cores !== null && cores <= 4) || (memoryGb !== null && memoryGb <= 4)) {
    return { tier: 'balanced', engine }
  }
  return { tier: 'ultra', engine }
}

function applyRenderAttributes(tier: RenderTier, engine: BrowserEngine) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.renderTier = tier
  root.dataset.engine = engine
}

/**
 * Continuous Adaptive Rendering Engine with Hysteresis & Cooldown Safeguards:
 * - Periodically probes live frame budget (every 15s while tab is visible).
 * - Requires 2 consecutive samples beyond hysteresis thresholds before changing tier.
 * - Enforces a 30s cooldown between transitions and never exceeds hardware ceiling.
 */
export function startAdaptiveRenderingEngine(): () => void {
  if (typeof window === 'undefined') return () => {}

  let { tier: ceilingTier, engine } = computeHardwareCeiling()
  let activeTier: RenderTier = ceilingTier
  let lastTransitionAt = 0
  let pendingDirection: 'up' | 'down' | null = null
  let consecutiveCount = 0

  applyRenderAttributes(activeTier, engine)

  let rafId: number | null = null
  let intervalId: number | null = null
  let initialTimerId: number | null = null
  let cancelled = false
  let sampling = false

  const evaluateFps = (avgFrameMs: number, fps: number) => {
    try {
      useSpatialQualityStore.getState().reportFrameBudget(avgFrameMs, fps)
    } catch {
      /* store optional */
    }

    const now = performance.now()
    if (lastTransitionAt > 0 && now - lastTransitionAt < TRANSITION_COOLDOWN_MS) {
      pendingDirection = null
      consecutiveCount = 0
      return
    }

    const activeIdx = TIER_ORDER.indexOf(activeTier)
    const ceilingIdx = TIER_ORDER.indexOf(ceilingTier)

    let desiredDirection: 'up' | 'down' | null = null
    if (activeTier === 'ultra' && fps < DOWNGRADE_FROM_ULTRA_FPS) {
      desiredDirection = 'down'
    } else if (activeTier === 'balanced' && fps < DOWNGRADE_FROM_BALANCED_FPS) {
      desiredDirection = 'down'
    } else if (activeTier === 'lite' && activeIdx < ceilingIdx && fps >= UPGRADE_TO_BALANCED_FPS) {
      desiredDirection = 'up'
    } else if (activeTier === 'balanced' && activeIdx < ceilingIdx && fps >= UPGRADE_TO_ULTRA_FPS) {
      desiredDirection = 'up'
    }

    if (!desiredDirection) {
      pendingDirection = null
      consecutiveCount = 0
      return
    }

    if (desiredDirection === pendingDirection) {
      consecutiveCount += 1
    } else {
      pendingDirection = desiredDirection
      consecutiveCount = 1
    }

    if (consecutiveCount >= CONSECUTIVE_REQUIRED) {
      const nextIdx =
        desiredDirection === 'down'
          ? Math.max(0, activeIdx - 1)
          : Math.min(ceilingIdx, activeIdx + 1)
      if (nextIdx !== activeIdx) {
        activeTier = TIER_ORDER[nextIdx]
        lastTransitionAt = now
        applyRenderAttributes(activeTier, engine)
      }
      pendingDirection = null
      consecutiveCount = 0
    }
  }

  const runProbe = () => {
    if (cancelled || sampling || document.visibilityState !== 'visible') return
    sampling = true
    let frames = 0
    let startTs = 0

    const step = (ts: number) => {
      if (cancelled || document.visibilityState !== 'visible') {
        sampling = false
        return
      }
      if (startTs === 0) {
        startTs = ts
        rafId = window.requestAnimationFrame(step)
        return
      }
      frames += 1
      if (frames < SAMPLE_FRAMES) {
        rafId = window.requestAnimationFrame(step)
        return
      }
      sampling = false
      const elapsed = Math.max(1, ts - startTs)
      const avgFrameMs = elapsed / frames
      const fps = Math.round(1000 / avgFrameMs)
      evaluateFps(avgFrameMs, fps)
    }

    rafId = window.requestAnimationFrame(step)
  }

  initialTimerId = window.setTimeout(() => {
    runProbe()
    intervalId = window.setInterval(runProbe, EVAL_INTERVAL_MS)
  }, 1500)

  const mqMotion = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
  const onMediaChange = () => {
    const next = computeHardwareCeiling()
    ceilingTier = next.tier
    engine = next.engine
    if (TIER_ORDER.indexOf(activeTier) > TIER_ORDER.indexOf(ceilingTier)) {
      activeTier = ceilingTier
      applyRenderAttributes(activeTier, engine)
    }
  }
  mqMotion?.addEventListener?.('change', onMediaChange)

  return () => {
    cancelled = true
    if (initialTimerId !== null) window.clearTimeout(initialTimerId)
    if (intervalId !== null) window.clearInterval(intervalId)
    if (rafId !== null) window.cancelAnimationFrame(rafId)
    mqMotion?.removeEventListener?.('change', onMediaChange)
  }
}
