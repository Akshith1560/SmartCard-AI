'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { APPLE_SPRING_BOUNCE, APPLE_SPRING_SNAPPY } from '@/lib/applePrinciples'

export type SFSymbolWeight = 'ultralight' | 'regular' | 'medium' | 'semibold'
export type SFSymbolScale = 'small' | 'medium' | 'large'
export type SFSymbolRenderingMode = 'monochrome' | 'hierarchical' | 'palette' | 'multicolor'
export type SFSymbolEffect = 'none' | 'bounce' | 'pulse' | 'scale' | 'wiggle'

interface SFSymbolProps {
  icon: LucideIcon
  weight?: SFSymbolWeight
  scale?: SFSymbolScale
  renderingMode?: SFSymbolRenderingMode
  effect?: SFSymbolEffect
  tintClassName?: string
  className?: string
  label?: string
}

const STROKE_MAP: Record<SFSymbolWeight, number> = {
  ultralight: 1.35,
  regular: 1.75,
  medium: 2.0,
  semibold: 2.25,
}

const SIZE_MAP: Record<SFSymbolScale, number> = {
  small: 15,
  medium: 18,
  large: 22,
}

/**
 * Web implementation modeled on Apple's SF Symbols HIG:
 * - Optical stroke-weight matching to adjacent typography
 * - Monochrome, Hierarchical, Palette, and Multicolor rendering modes
 * - Tactile SF Symbol Effects (bounce, pulse, scale, wiggle) honoring prefers-reduced-motion
 */
export function SFSymbol({
  icon: Icon,
  weight = 'medium',
  scale = 'medium',
  renderingMode = 'monochrome',
  effect = 'none',
  tintClassName,
  className,
  label,
}: SFSymbolProps) {
  const reduceMotion = useReducedMotion()
  const px = SIZE_MAP[scale]
  const strokeWidth = STROKE_MAP[weight]

  const motionProps = reduceMotion
    ? {}
    : effect === 'bounce'
      ? {
          whileHover: { scale: 1.14, y: -1.5 },
          whileTap: { scale: 0.92 },
          transition: APPLE_SPRING_BOUNCE,
        }
      : effect === 'scale'
        ? {
            whileHover: { scale: 1.1 },
            whileTap: { scale: 0.94 },
            transition: APPLE_SPRING_SNAPPY,
          }
        : effect === 'wiggle'
          ? {
              whileHover: { x: [0, 3, -1, 2, 0] },
              transition: { duration: 0.42, ease: 'easeInOut' as const },
            }
          : effect === 'pulse'
            ? {
                animate: { opacity: [1, 0.55, 1], scale: [1, 1.05, 1] },
                transition: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' as const },
              }
            : {}

  const modeClasses =
    renderingMode === 'hierarchical'
      ? 'rounded-[12px] p-2 bg-current/[0.1] ring-1 ring-inset ring-current/[0.12]'
      : renderingMode === 'palette'
        ? 'rounded-[12px] p-2 bg-primary-500/12 text-primary-600 dark:text-primary-300 ring-1 ring-inset ring-primary-500/20'
        : renderingMode === 'multicolor'
          ? 'rounded-[12px] p-2.5 bg-gradient-to-br shadow-sm ring-1 ring-inset ring-white/25'
          : ''

  return (
    <motion.span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      className={cn(
        'inline-flex items-center justify-center shrink-0 align-middle select-none',
        modeClasses,
        tintClassName,
        className,
      )}
      {...motionProps}
    >
      <Icon width={px} height={px} strokeWidth={strokeWidth} aria-hidden="true" />
    </motion.span>
  )
}
