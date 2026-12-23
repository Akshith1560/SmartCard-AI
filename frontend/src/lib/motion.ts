import type { Transition } from 'framer-motion'

/**
 * Apple-calibrated motion presets inspired by SwiftUI Animation personalities.
 * Respects <MotionConfig reducedMotion="user"> globally in Providers.tsx.
 */
export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 440,
  damping: 34,
  mass: 0.85,
}

export const SPRING_SMOOTH: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 30,
  mass: 0.9,
}

export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 220,
  damping: 28,
  mass: 1,
}

export const TRANSITION_INSTANT: Transition = {
  duration: 0,
}

export const EASE_APPLE = [0.22, 1, 0.36, 1] as const

/**
 * Returns an instant zero-duration transition when reduced motion is active,
 * otherwise preserves the calibrated spring/easing transition.
 */
export function resolveMotionTransition(
  transition: Transition,
  prefersReducedMotion: boolean | null | undefined
): Transition {
  return prefersReducedMotion ? TRANSITION_INSTANT : transition
}

export interface SpatialTiltSample {
  rotateX: number
  rotateY: number
  glareX: number
  glareY: number
}

/**
 * Computes clamped 3D tilt angles and specular glare coordinates for pointer hover.
 * Guards against zero-width/height rects so spring values never become NaN.
 */
export function computeSpatialTiltAngles(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  maxTilt = 9
): SpatialTiltSample | null {
  if (
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0
  ) {
    return null
  }
  const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
  const clampedMax = Math.max(0, Number.isFinite(maxTilt) ? maxTilt : 0)
  return {
    rotateY: (px - 0.5) * clampedMax * 2,
    rotateX: (0.5 - py) * clampedMax * 2,
    glareX: px * 100,
    glareY: py * 100,
  }
}
