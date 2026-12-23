import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  SPRING_SNAPPY,
  TRANSITION_INSTANT,
  computeSpatialTiltAngles,
  resolveMotionTransition,
} from '@/lib/motion'
import {
  __resetSpatialProbeForTests,
  computeRecommendedSpatialTier,
  resolveEffectiveSpatialTier,
  useSpatialQualityStore,
  type SpatialCapabilities,
} from './spatialQualityStore'

const ORIGINAL_WINDOW = globalThis.window
const ORIGINAL_DOCUMENT = globalThis.document
const ORIGINAL_NAVIGATOR = globalThis.navigator

afterEach(() => {
  globalThis.window = ORIGINAL_WINDOW
  globalThis.document = ORIGINAL_DOCUMENT
  Object.defineProperty(globalThis, 'navigator', {
    value: ORIGINAL_NAVIGATOR,
    configurable: true,
    writable: true,
  })
  __resetSpatialProbeForTests()
  useSpatialQualityStore.setState({
    qualityMode: 'auto',
    downgradedTier: null,
    measuredFps: null,
    hydrated: false,
  })
})

function makeCaps(overrides: Partial<SpatialCapabilities> = {}): SpatialCapabilities {
  const base: SpatialCapabilities = {
    webgpuSupported: false,
    webgl2Supported: true,
    webglSupported: true,
    prefersReducedMotion: false,
    reducedTransparency: false,
    lowPowerHeuristic: false,
    recommendedTier: 'high',
    probeCompleted: true,
    ...overrides,
  }
  if (overrides.recommendedTier === undefined) {
    base.recommendedTier = computeRecommendedSpatialTier(base)
  }
  return base
}

describe('Bundle #61: Spatial quality, 2.5D fallback & motion safety', () => {
  it('caps auto recommended tier to balanced under reduced motion/transparency and off on low-power + reduced motion', () => {
    expect(
      computeRecommendedSpatialTier({
        webgl2Supported: true,
        lowPowerHeuristic: false,
        prefersReducedMotion: false,
        reducedTransparency: false,
      })
    ).toBe('high')

    expect(
      computeRecommendedSpatialTier({
        webgl2Supported: true,
        lowPowerHeuristic: false,
        prefersReducedMotion: true,
        reducedTransparency: false,
      })
    ).toBe('balanced')

    expect(
      computeRecommendedSpatialTier({
        webgl2Supported: true,
        lowPowerHeuristic: true,
        prefersReducedMotion: true,
        reducedTransparency: false,
      })
    ).toBe('off')

    expect(
      computeRecommendedSpatialTier({
        webgl2Supported: false,
        lowPowerHeuristic: false,
        prefersReducedMotion: false,
        reducedTransparency: false,
      })
    ).toBe('off')
  })

  it('resolves effective spatial tier across auto, explicit overrides, and thermal downgrade', () => {
    const caps = makeCaps()
    expect(resolveEffectiveSpatialTier('auto', caps, null)).toBe('high')
    expect(resolveEffectiveSpatialTier('auto', caps, 'balanced')).toBe('balanced')
    expect(resolveEffectiveSpatialTier('auto', caps, 'off')).toBe('off')
    expect(resolveEffectiveSpatialTier('off', caps, null)).toBe('off')
    expect(resolveEffectiveSpatialTier('high', caps, 'off')).toBe('high')

    const noWebGl2 = makeCaps({ webgl2Supported: false })
    expect(resolveEffectiveSpatialTier('high', noWebGl2, null)).toBe('off')
  })

  it('downgrades auto tier step-by-step (high -> balanced -> off) when frame budget exceeds 28ms', () => {
    useSpatialQualityStore.setState({
      qualityMode: 'auto',
      capabilities: makeCaps(),
      downgradedTier: null,
      measuredFps: null,
      hydrated: true,
    })

    // First thermal breach: high -> balanced
    useSpatialQualityStore.getState().reportFrameBudget(34, 29.4)
    expect(useSpatialQualityStore.getState().downgradedTier).toBe('balanced')
    expect(useSpatialQualityStore.getState().measuredFps).toBe(29)

    // Second thermal breach: balanced -> off (2.5D WalletArtwork fallback)
    useSpatialQualityStore.getState().reportFrameBudget(42, 23.8)
    expect(useSpatialQualityStore.getState().downgradedTier).toBe('off')

    // Reset restores clean auto state
    useSpatialQualityStore.getState().resetDowngrade()
    expect(useSpatialQualityStore.getState().downgradedTier).toBeNull()
  })

  it('reacts to live OS prefers-reduced-motion media query changes without reload', () => {
    let reducedMotionMatches = false
    const listeners = new Map<string, Array<() => void>>()

    const mockWindow = {
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
      matchMedia: (query: string) => ({
        matches: query.includes('reduced-motion') ? reducedMotionMatches : false,
        addEventListener: (_evt: string, cb: () => void) => {
          const list = listeners.get(query) ?? []
          list.push(cb)
          listeners.set(query, list)
        },
      }),
      addEventListener: () => {},
    }

    const mockDocument = {
      documentElement: { classList: { contains: () => false } },
      createElement: () => ({
        getContext: (kind: string) =>
          kind === 'webgl2'
            ? { getExtension: () => ({ loseContext: () => {} }) }
            : null,
      }),
    }

    globalThis.window = mockWindow as unknown as Window & typeof globalThis
    globalThis.document = mockDocument as unknown as Document
    Object.defineProperty(globalThis, 'navigator', {
      value: { hardwareConcurrency: 8, deviceMemory: 8 },
      configurable: true,
      writable: true,
    })

    useSpatialQualityStore.getState().hydrate()
    expect(useSpatialQualityStore.getState().capabilities.prefersReducedMotion).toBe(false)
    expect(useSpatialQualityStore.getState().capabilities.recommendedTier).toBe('high')

    // Simulate OS toggling Reduce Motion ON live
    reducedMotionMatches = true
    for (const cb of listeners.get('(prefers-reduced-motion: reduce)') ?? []) {
      cb()
    }
    expect(useSpatialQualityStore.getState().capabilities.prefersReducedMotion).toBe(true)
    expect(useSpatialQualityStore.getState().capabilities.recommendedTier).toBe('balanced')
  })

  it('resolves instant transitions under reduced motion and computes NaN-safe tilt angles', () => {
    expect(resolveMotionTransition(SPRING_SNAPPY, true)).toEqual(TRANSITION_INSTANT)
    expect(resolveMotionTransition(SPRING_SNAPPY, false)).toEqual(SPRING_SNAPPY)

    expect(
      computeSpatialTiltAngles(50, 50, { left: 0, top: 0, width: 0, height: 100 }, 9)
    ).toBeNull()

    const center = computeSpatialTiltAngles(100, 50, { left: 0, top: 0, width: 200, height: 100 }, 9)
    expect(center).toEqual({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 })

    const clamped = computeSpatialTiltAngles(999, -50, { left: 0, top: 0, width: 200, height: 100 }, 9)
    expect(clamped).toEqual({ rotateX: 9, rotateY: 9, glareX: 100, glareY: 0 })
  })

  it('preserves 2.5D WalletArtwork fallback wiring and reduced-motion CSS in spatial modules', () => {
    const walletCss = fs.readFileSync(
      path.resolve(__dirname, '../../components/layout/WalletArtwork.module.css'),
      'utf-8'
    )
    const stageSrc = fs.readFileSync(
      path.resolve(__dirname, '../../components/spatial/SpatialWalletStage.tsx'),
      'utf-8'
    )
    const canvasSrc = fs.readFileSync(
      path.resolve(__dirname, '../../components/spatial/SpatialCardCanvas.tsx'),
      'utf-8'
    )

    expect(walletCss).toContain('@media (prefers-reduced-motion: reduce)')
    expect(stageSrc).toContain('data-spatial-renderer=')
    expect(stageSrc).toContain('label={palette.label}')
    expect(canvasSrc).toContain('data-reduced-motion=')
    expect(canvasSrc).toContain('label={palette.label}')
  })
})
