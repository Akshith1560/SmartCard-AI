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

export const EASE_APPLE = [0.22, 1, 0.36, 1] as const
