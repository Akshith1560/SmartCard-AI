/**
 * Apple Human Interface Guidelines (HIG) Core Foundation Tokens for SmartCard AI Web.
 *
 * Principles enforced:
 * 1. Clarity & Optical Symmetry — balanced 8pt spatial rhythm, >= 44px touch targets, crisp Layer 1 typography.
 * 2. Concentricity — nested corner radii obey `innerRadius = max(6, outerRadius - padding)`.
 * 3. Deference & Depth — content stays flat/legible (Layer 1); Liquid Glass floats only on navigation & controls (Layer 2).
 * 4. Tactile Motion — spring-driven micro-interactions modeled on Apple's SF Symbol Effects, honoring prefers-reduced-motion.
 */

export const APPLE_SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.8,
}

export const APPLE_SPRING_BOUNCE = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 18,
  mass: 0.7,
}

export const APPLE_SPRING_SMOOTH = {
  type: 'spring' as const,
  stiffness: 280,
  damping: 30,
  mass: 1,
}

export const APPLE_CONCENTRIC_RADII = {
  outerCard: 24,
  innerPadding: 10,
  innerElement: 14, // outerCard (24) - innerPadding (10)
  controlPill: 9999,
} as const

export function concentricRadius(outerPx: number, paddingPx: number): number {
  return Math.max(6, outerPx - paddingPx)
}
