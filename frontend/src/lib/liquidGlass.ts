/**
 * Canonical Liquid Glass optical policy and accessibility preference helpers.
 *
 * Mobile 120 FPS Update (2026-12-23):
 * - Detects coarse-pointer touch devices in BOTH portrait and landscape so phones
 *   never trigger main-thread SVG feDisplacementMap normal-map canvas loops.
 * - Shared by `OpticalModeProvider`, `LiquidSurface`, `LiquidGlassDefinitions`,
 *   `Providers`, and Settings.
 */

export const REDUCED_TRANSPARENCY_STORAGE_KEY = 'smartcard-reduced-transparency'
export const HIGH_CONTRAST_STORAGE_KEY = 'smartcard-high-contrast'
export const LIQUID_SURFACE_RESAMPLE_EVENT = 'liquid-surface-resample'

export type OpticalMode = 'refraction' | 'frosted' | 'solid'

export interface OpticalEnvironment {
  supportsBackdropUrlFilter: boolean
  constrainedDevice: boolean
  reducedTransparency: boolean
  highContrast: boolean
  forcedColors?: boolean
}

export interface AccessibilitySurfacePreferences {
  reducedTransparency: boolean
  highContrast: boolean
  forcedColors: boolean
}

export interface LensBevelGeometry {
  width: number
  height: number
  radius: number
  bevel: number
  resolution: number
  canvasWidth: number
  canvasHeight: number
}

/**
 * Resolves the active optical rendering mode for a Liquid Glass surface:
 * - `solid`: reduced transparency, high contrast, or forced colors is active.
 * - `refraction`: SVG displacement refraction is supported and device is unconstrained.
 * - `frosted`: standard CSS backdrop-filter blur/saturation fallback (e.g., WebKit/mobile).
 */
export function resolveOpticalMode(env: OpticalEnvironment): OpticalMode {
  if (env.reducedTransparency || env.highContrast || env.forcedColors) {
    return 'solid'
  }
  if (env.supportsBackdropUrlFilter && !env.constrainedDevice) {
    return 'refraction'
  }
  return 'frosted'
}

/**
 * Computes clamped bevel geometry and downsampled normal-map canvas dimensions
 * for SVG `feDisplacementMap` refraction lenses.
 */
export function computeLensBevelGeometry(
  width: number,
  height: number,
  rawRadius: string | number
): LensBevelGeometry | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null
  }
  let parsedRadius = 0
  if (typeof rawRadius === 'number') {
    parsedRadius = Number.isFinite(rawRadius) ? rawRadius : 0
  } else if (typeof rawRadius === 'string') {
    const trimmed = rawRadius.trim()
    if (trimmed.endsWith('%')) {
      const pct = parseFloat(trimmed)
      parsedRadius = Number.isFinite(pct) ? Math.min(width, height) * (pct / 100) : 0
    } else {
      const px = parseFloat(trimmed)
      parsedRadius = Number.isFinite(px) ? px : 0
    }
  }

  const radius = Math.max(0, Math.min(parsedRadius, width / 2, height / 2))
  const bevel = Math.min(12, width / 4, height / 4)
  const resolution = Math.min(1, 384 / Math.max(width, height))
  const canvasWidth = Math.max(1, Math.round(width * resolution))
  const canvasHeight = Math.max(1, Math.round(height * resolution))

  return {
    width,
    height,
    radius,
    bevel,
    resolution,
    canvasWidth,
    canvasHeight,
  }
}

export function supportsBackdropUrlFilter(): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false
  try {
    return CSS.supports('backdrop-filter', 'url("#lens")')
  } catch {
    return false
  }
}

export function detectConstrainedGlassDevice(): boolean {
  if (typeof window === 'undefined') return true
  const mm = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null
  // Any primary touch device (portrait OR landscape phones/tablets) stays on fast frosted/solid glass
  // to preserve locked 60-120fps scrolling without main-thread feDisplacementMap canvas loops.
  const coarseTouch = Boolean(mm?.('(pointer: coarse)').matches) || Boolean(mm?.('(hover: none)').matches)
  const narrowViewport = window.innerWidth < 900
  const lowCores =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4
  const lowMem =
    typeof navigator !== 'undefined' &&
    typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number' &&
    ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4
  const reducedMotion = Boolean(mm?.('(prefers-reduced-motion: reduce)').matches)
  const saveData =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)
  return coarseTouch || narrowViewport || lowCores || lowMem || reducedMotion || saveData
}

export function detectAccessibilitySurfacePreferences(): AccessibilitySurfacePreferences {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { reducedTransparency: false, highContrast: false, forcedColors: false }
  }
  const mm = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null
  const root = document.documentElement
  const reducedTransparency =
    Boolean(mm?.('(prefers-reduced-transparency: reduce)').matches) ||
    Boolean(root?.classList?.contains('reduced-transparency'))
  const highContrast =
    Boolean(mm?.('(prefers-contrast: more)').matches) ||
    Boolean(root?.classList?.contains('high-contrast'))
  const forcedColors = Boolean(mm?.('(forced-colors: active)').matches)

  return { reducedTransparency, highContrast, forcedColors }
}

export function detectCurrentOpticalMode(): OpticalMode {
  const prefs = detectAccessibilitySurfacePreferences()
  return resolveOpticalMode({
    supportsBackdropUrlFilter: supportsBackdropUrlFilter(),
    constrainedDevice: detectConstrainedGlassDevice(),
    reducedTransparency: prefs.reducedTransparency,
    highContrast: prefs.highContrast,
    forcedColors: prefs.forcedColors,
  })
}

export function dispatchLiquidSurfaceResample(): void {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return
  try {
    window.dispatchEvent(new Event(LIQUID_SURFACE_RESAMPLE_EVENT))
  } catch {
    // Ignore environments without Event constructor support
  }
}

export function hydrateAccessibilitySurfacePreferences(): {
  reducedTransparency: boolean
  highContrast: boolean
} {
  let reducedTransparency = false
  let highContrast = false
  if (typeof window !== 'undefined') {
    try {
      reducedTransparency = window.localStorage.getItem(REDUCED_TRANSPARENCY_STORAGE_KEY) === 'true'
      highContrast = window.localStorage.getItem(HIGH_CONTRAST_STORAGE_KEY) === 'true'
    } catch {
      // Restricted storage context; rely on OS media queries.
    }
  }
  if (typeof document !== 'undefined' && document.documentElement?.classList) {
    document.documentElement.classList.toggle('reduced-transparency', reducedTransparency)
    document.documentElement.classList.toggle('high-contrast', highContrast)
  }
  dispatchLiquidSurfaceResample()
  return { reducedTransparency, highContrast }
}

export function setAccessibilitySurfacePreference(
  kind: 'reduced-transparency' | 'high-contrast',
  enabled: boolean
): void {
  if (typeof document !== 'undefined' && document.documentElement?.classList) {
    document.documentElement.classList.toggle(kind, enabled)
  }
  if (typeof window !== 'undefined') {
    const key =
      kind === 'reduced-transparency'
        ? REDUCED_TRANSPARENCY_STORAGE_KEY
        : HIGH_CONTRAST_STORAGE_KEY
    try {
      window.localStorage.setItem(key, String(enabled))
    } catch {
      // In-memory class remains active.
    }
  }
  dispatchLiquidSurfaceResample()
}
