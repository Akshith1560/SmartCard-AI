/**
 * WCAG 2.1 contrast calculation and responsive accessibility contract utilities.
 *
 * Used by automated contrast audits and responsive layout checks across
 * 320px (small mobile) through 1440px (wide desktop) viewports.
 */

export type RgbTriplet = readonly [number, number, number]

export const MIN_TOUCH_TARGET_PX = 44
export const WCAG_AA_NORMAL_TEXT_RATIO = 4.5
export const WCAG_AA_LARGE_TEXT_RATIO = 3.0
export const WCAG_AAA_NORMAL_TEXT_RATIO = 7.0

export const RESPONSIVE_VIEWPORTS = [
  { name: 'mobile-xs', width: 320, height: 568 },
  { name: 'mobile-sm', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'desktop', width: 1440, height: 900 },
] as const

/**
 * Parses a space-separated CSS channel triplet (e.g. `"29 29 31"`) into an RGB tuple.
 */
export function parseRgbTriplet(raw: string): RgbTriplet | null {
  const parts = raw
    .trim()
    .split(/\s+/)
    .map((v) => Number(v))
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) {
    return null
  }
  return [parts[0], parts[1], parts[2]] as const
}

function linearizeChannel(channel8Bit: number): number {
  const srgb = channel8Bit / 255
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
}

/**
 * Computes WCAG 2.1 relative luminance in `[0, 1]`.
 */
export function computeRelativeLuminance([r, g, b]: RgbTriplet): number {
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  )
}

/**
 * Computes the WCAG 2.1 contrast ratio between two RGB triplets in `[1, 21]`.
 */
export function computeContrastRatio(fg: RgbTriplet, bg: RgbTriplet): number {
  const l1 = computeRelativeLuminance(fg)
  const l2 = computeRelativeLuminance(bg)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function meetsWcagAA(
  fg: RgbTriplet,
  bg: RgbTriplet,
  largeText = false
): boolean {
  const threshold = largeText ? WCAG_AA_LARGE_TEXT_RATIO : WCAG_AA_NORMAL_TEXT_RATIO
  return computeContrastRatio(fg, bg) >= threshold
}

export function meetsWcagAAA(fg: RgbTriplet, bg: RgbTriplet): boolean {
  return computeContrastRatio(fg, bg) >= WCAG_AAA_NORMAL_TEXT_RATIO
}
