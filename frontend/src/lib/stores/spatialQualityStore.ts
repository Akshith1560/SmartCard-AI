'use client'

import { create } from 'zustand'
import { LIQUID_SURFACE_RESAMPLE_EVENT } from '@/lib/liquidGlass'

export type SpatialQualityMode = 'auto' | 'off' | 'balanced' | 'high'
export type ResolvedSpatialTier = 'off' | 'balanced' | 'high'

export interface SpatialCapabilities {
  webgpuSupported: boolean
  webgl2Supported: boolean
  webglSupported: boolean
  prefersReducedMotion: boolean
  reducedTransparency: boolean
  lowPowerHeuristic: boolean
  recommendedTier: ResolvedSpatialTier
  probeCompleted: boolean
}

interface SpatialQualityState {
  qualityMode: SpatialQualityMode
  capabilities: SpatialCapabilities
  downgradedTier: ResolvedSpatialTier | null
  measuredFps: number | null
  hydrated: boolean
  hydrate: () => void
  setQualityMode: (mode: SpatialQualityMode) => void
  reportFrameBudget: (avgFrameMs: number, fps: number) => void
  resetDowngrade: () => void
}

const STORAGE_KEY = 'smartcard-spatial-quality'

const DEFAULT_CAPABILITIES: SpatialCapabilities = {
  webgpuSupported: false,
  webgl2Supported: false,
  webglSupported: false,
  prefersReducedMotion: false,
  reducedTransparency: false,
  lowPowerHeuristic: false,
  recommendedTier: 'off',
  probeCompleted: false,
}

export function computeRecommendedSpatialTier(
  caps: Pick<
    SpatialCapabilities,
    'webgl2Supported' | 'lowPowerHeuristic' | 'prefersReducedMotion' | 'reducedTransparency'
  >
): ResolvedSpatialTier {
  if (!caps.webgl2Supported) return 'off'
  if (caps.lowPowerHeuristic && (caps.prefersReducedMotion || caps.reducedTransparency)) {
    return 'off'
  }
  if (caps.lowPowerHeuristic || caps.prefersReducedMotion || caps.reducedTransparency) {
    return 'balanced'
  }
  return 'high'
}

function readStoredMode(): SpatialQualityMode {
  if (typeof window === 'undefined') return 'auto'
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === 'auto' || raw === 'off' || raw === 'balanced' || raw === 'high') {
      return raw
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
  return 'auto'
}

function readAccessibilitySignals(): {
  prefersReducedMotion: boolean
  reducedTransparency: boolean
} {
  if (typeof window === 'undefined') {
    return { prefersReducedMotion: false, reducedTransparency: false }
  }
  const mm = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null
  const prefersReducedMotion = Boolean(mm?.('(prefers-reduced-motion: reduce)').matches)
  const osReducedTransparency = Boolean(mm?.('(prefers-reduced-transparency: reduce)').matches)

  let savedReducedTransparency = false
  try {
    savedReducedTransparency =
      window.localStorage.getItem('smartcard-reduced-transparency') === 'true'
  } catch {
    savedReducedTransparency = false
  }
  const reducedTransparency =
    osReducedTransparency ||
    savedReducedTransparency ||
    Boolean(
      typeof document !== 'undefined' &&
        document.documentElement?.classList?.contains('reduced-transparency')
    )

  return { prefersReducedMotion, reducedTransparency }
}

function probeSyncCapabilities(): SpatialCapabilities {
  if (typeof window === 'undefined') return DEFAULT_CAPABILITIES

  const { prefersReducedMotion, reducedTransparency } = readAccessibilitySignals()

  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & {
    connection?: { saveData?: boolean }
    deviceMemory?: number
  }
  const saveData = Boolean(nav.connection?.saveData)
  const lowCores = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2
  const lowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2
  const lowPowerHeuristic = saveData || lowCores || lowMemory

  let webgl2Supported = false
  let webglSupported = false
  try {
    const testCanvas = document.createElement('canvas')
    const gl2 = testCanvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      powerPreference: 'default',
    })
    if (gl2) {
      webgl2Supported = true
      webglSupported = true
      gl2.getExtension('WEBGL_lose_context')?.loseContext()
    } else {
      const gl1 =
        testCanvas.getContext('webgl', { alpha: true }) ||
        testCanvas.getContext('experimental-webgl', { alpha: true })
      if (gl1) {
        webglSupported = true
        ;(gl1 as WebGLRenderingContext).getExtension('WEBGL_lose_context')?.loseContext()
      }
    }
  } catch {
    webgl2Supported = false
    webglSupported = false
  }

  const recommendedTier = computeRecommendedSpatialTier({
    webgl2Supported,
    lowPowerHeuristic,
    prefersReducedMotion,
    reducedTransparency,
  })

  return {
    webgpuSupported: false,
    webgl2Supported,
    webglSupported,
    prefersReducedMotion,
    reducedTransparency,
    lowPowerHeuristic,
    recommendedTier,
    probeCompleted: false,
  }
}

export function resolveEffectiveSpatialTier(
  qualityMode: SpatialQualityMode,
  capabilities: SpatialCapabilities,
  downgradedTier: ResolvedSpatialTier | null
): ResolvedSpatialTier {
  if (!capabilities.webgl2Supported || qualityMode === 'off') {
    return 'off'
  }
  if (qualityMode === 'balanced') {
    return 'balanced'
  }
  if (qualityMode === 'high') {
    return 'high'
  }
  const baseTier = capabilities.recommendedTier
  if (baseTier === 'off' || downgradedTier === 'off') return 'off'
  if (downgradedTier === 'balanced' && baseTier === 'high') return 'balanced'
  return baseTier
}

let asyncProbeStarted = false
let preferenceListenersBound = false

export function __resetSpatialProbeForTests(): void {
  asyncProbeStarted = false
  preferenceListenersBound = false
}

export const useSpatialQualityStore = create<SpatialQualityState>((set, get) => ({
  qualityMode: 'auto',
  capabilities: DEFAULT_CAPABILITIES,
  downgradedTier: null,
  measuredFps: null,
  hydrated: false,

  hydrate: () => {
    if (typeof window === 'undefined') return
    const qualityMode = readStoredMode()
    const syncCaps = probeSyncCapabilities()
    set({
      qualityMode,
      capabilities: syncCaps,
      hydrated: true,
    })

    if (!preferenceListenersBound && typeof window.matchMedia === 'function') {
      preferenceListenersBound = true
      const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
      const transparencyQuery = window.matchMedia('(prefers-reduced-transparency: reduce)')
      const syncPreferences = () => {
        const nextSignals = readAccessibilitySignals()
        set((state) => {
          const nextCaps: SpatialCapabilities = {
            ...state.capabilities,
            prefersReducedMotion: nextSignals.prefersReducedMotion,
            reducedTransparency: nextSignals.reducedTransparency,
          }
          nextCaps.recommendedTier = computeRecommendedSpatialTier(nextCaps)
          return { capabilities: nextCaps }
        })
      }
      motionQuery.addEventListener?.('change', syncPreferences)
      transparencyQuery.addEventListener?.('change', syncPreferences)
      window.addEventListener?.(LIQUID_SURFACE_RESAMPLE_EVENT, syncPreferences)
    }

    if (!asyncProbeStarted) {
      asyncProbeStarted = true
      const gpuNav = (typeof navigator !== 'undefined' ? navigator : {}) as Navigator & {
        gpu?: { requestAdapter?: () => Promise<unknown | null> }
      }
      if (gpuNav.gpu?.requestAdapter) {
        gpuNav.gpu
          .requestAdapter()
          .then((adapter) => {
            set((state) => ({
              capabilities: {
                ...state.capabilities,
                webgpuSupported: Boolean(adapter),
                probeCompleted: true,
              },
            }))
          })
          .catch(() => {
            set((state) => ({
              capabilities: {
                ...state.capabilities,
                webgpuSupported: false,
                probeCompleted: true,
              },
            }))
          })
      } else {
        set((state) => ({
          capabilities: {
            ...state.capabilities,
            webgpuSupported: false,
            probeCompleted: true,
          },
        }))
      }
    }
  },

  setQualityMode: (mode) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, mode)
      } catch {
        // Ignore storage errors when persisting in memory only.
      }
    }
    set({
      qualityMode: mode,
      downgradedTier: mode === 'auto' ? get().downgradedTier : null,
    })
  },

  reportFrameBudget: (avgFrameMs, fps) => {
    const state = get()
    const roundedFps = Math.max(1, Math.round(fps))
    if (state.qualityMode !== 'auto') {
      if (state.measuredFps !== roundedFps) {
        set({ measuredFps: roundedFps })
      }
      return
    }
    const currentEffective = resolveEffectiveSpatialTier(
      state.qualityMode,
      state.capabilities,
      state.downgradedTier
    )
    let nextDowngrade = state.downgradedTier
    if (avgFrameMs > 28) {
      if (currentEffective === 'high') {
        nextDowngrade = 'balanced'
      } else if (currentEffective === 'balanced') {
        nextDowngrade = 'off'
      }
    }
    set({
      measuredFps: roundedFps,
      downgradedTier: nextDowngrade,
    })
  },

  resetDowngrade: () => set({ downgradedTier: null }),
}))
