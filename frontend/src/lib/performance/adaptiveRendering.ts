'use client'

import { useSpatialQualityStore } from '@/lib/stores/spatialQualityStore'

export type RenderTier = 'ultra' | 'balanced' | 'lite'
export type BrowserEngine = 'webkit' | 'chromium' | 'gecko' | 'other'

export interface AdaptiveRenderSnapshot {
  tier: RenderTier
  engine: BrowserEngine
  cores: number | null
  memoryGb: number | null
  saveData: boolean
  measuredFps: number | null
}

function detectBrowserEngine(): BrowserEngine {
  if (typeof navigator === 'undefined') return 'other'
  const ua = navigator.userAgent || ''
  if (/Chrome|Chromium|Edg|OPR|Brave/i.test(ua) && !/FxiOS/i.test(ua)) return 'chromium'
  if (/Safari|AppleWebKit/i.test(ua) && !/Chrome|Chromium|Android/i.test(ua)) return 'webkit'
  if (/Firefox|FxiOS/i.test(ua)) return 'gecko'
  return 'other'
}

function computeInitialTier(): {
  tier: RenderTier
  engine: BrowserEngine
  cores: number | null
  memoryGb: number | null
  saveData: boolean
} {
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
    return { tier: 'lite', engine, cores, memoryGb, saveData }
  }
  if ((cores !== null && cores <= 2) || (memoryGb !== null && memoryGb <= 2)) {
    return { tier: 'lite', engine, cores, memoryGb, saveData }
  }
  if ((cores !== null && cores <= 4) || (memoryGb !== null && memoryGb <= 4)) {
    return { tier: 'balanced', engine, cores, memoryGb, saveData }
  }
  return { tier: 'ultra', engine, cores, memoryGb, saveData }
}

function applyRenderAttributes(tier: RenderTier, engine: BrowserEngine) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.renderTier = tier
  root.dataset.engine = engine
}

/**
 * Adaptive Rendering Engine:
 * Probes device capabilities + browser engine on mount and runs a short
 * non-blocking 45-frame FPS probe to automatically tune backdrop blur,
 * specular effects, and spatial quality without hydration mismatches.
 */
export function startAdaptiveRenderingEngine(): () => void {
  if (typeof window === 'undefined') return () => {}

  const initial = computeInitialTier()
  let activeTier: RenderTier = initial.tier
  applyRenderAttributes(activeTier, initial.engine)

  let rafId: number | null = null
  let cancelled = false
  let frameCount = 0
  let startTs = 0

  const sampleFrames = (ts: number) => {
    if (cancelled || document.visibilityState !== 'visible') return
    if (startTs === 0) {
      startTs = ts
      rafId = window.requestAnimationFrame(sampleFrames)
      return
    }
    frameCount += 1
    if (frameCount < 45) {
      rafId = window.requestAnimationFrame(sampleFrames)
      return
    }

    const elapsed = Math.max(1, ts - startTs)
    const avgFrameMs = elapsed / frameCount
    const fps = Math.round(1000 / avgFrameMs)

    try {
      useSpatialQualityStore.getState().reportFrameBudget(avgFrameMs, fps)
    } catch {
      /* store optional */
    }

    if (fps < 32) {
      activeTier = 'lite'
    } else if (fps < 48 && activeTier === 'ultra') {
      activeTier = 'balanced'
    }
    applyRenderAttributes(activeTier, initial.engine)
  }

  // Defer FPS sampling slightly past initial paint so startup work isn't misread as jank
  const timer = window.setTimeout(() => {
    if (!cancelled && document.visibilityState === 'visible') {
      rafId = window.requestAnimationFrame(sampleFrames)
    }
  }, 1200)

  const mqMotion = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
  const onMediaChange = () => {
    const next = computeInitialTier()
    activeTier = next.tier
    applyRenderAttributes(activeTier, next.engine)
  }
  mqMotion?.addEventListener?.('change', onMediaChange)

  return () => {
    cancelled = true
    window.clearTimeout(timer)
    if (rafId !== null) window.cancelAnimationFrame(rafId)
    mqMotion?.removeEventListener?.('change', onMediaChange)
  }
}
