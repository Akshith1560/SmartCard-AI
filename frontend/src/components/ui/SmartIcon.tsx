'use client'

import React from 'react'
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'
import { motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type SymbolRenderingMode = 'monochrome' | 'hierarchical' | 'palette' | 'multicolor'
export type SymbolEffect = 'none' | 'bounce' | 'pulse' | 'pop'

interface SmartIconProps {
  icon: LucideIcon
  mode?: SymbolRenderingMode
  tone?: 'primary' | 'accent' | 'warning' | 'danger' | 'neutral'
  weight?: 'regular' | 'medium' | 'semibold' | 'bold'
  effect?: SymbolEffect
  triggerKey?: string | number | boolean
  className?: string
  iconClassName?: string
  enclosed?: boolean
}

const STROKE_MAP = {
  regular: 1.75,
  medium: 2,
  semibold: 2.25,
  bold: 2.5,
} as const

const ENCLOSURE_STYLES = {
  primary: 'bg-primary-500/12 text-primary-600 dark:bg-primary-400/18 dark:text-primary-300 border-primary-500/20',
  accent: 'bg-accent-500/12 text-accent-700 dark:bg-accent-400/18 dark:text-accent-300 border-accent-500/20',
  warning: 'bg-warning-500/14 text-warning-700 dark:bg-warning-400/18 dark:text-amber-300 border-warning-500/20',
  danger: 'bg-danger-500/12 text-danger-700 dark:bg-danger-400/18 dark:text-red-300 border-danger-500/20',
  neutral: 'bg-black/[0.05] text-[rgb(var(--text-primary))] dark:bg-white/[0.10] border-black/[0.06] dark:border-white/[0.10]',
} as const

const ICON_COLORS = {
  primary: 'text-primary-600 dark:text-primary-400',
  accent: 'text-accent-600 dark:text-accent-400',
  warning: 'text-warning-600 dark:text-amber-400',
  danger: 'text-danger-600 dark:text-red-400',
  neutral: 'text-[rgb(var(--text-secondary))]',
} as const

/**
 * Apple SF Symbols-inspired vector wrapper providing hierarchical/palette tonal layers,
 * explicit stroke weights, and spring state micro-animations (honors MotionConfig reducedMotion).
 */
export function SmartIcon({
  icon: Icon,
  mode = 'hierarchical',
  tone = 'primary',
  weight = 'medium',
  effect = 'none',
  triggerKey,
  className,
  iconClassName,
  enclosed = false,
}: SmartIconProps) {
  const reduceMotion = useHydratedReducedMotion()
  const strokeWidth = STROKE_MAP[weight]

  const animateProps =
    effect === 'bounce'
      ? { scale: [1, 1.18, 0.96, 1], y: [0, -2, 0] }
      : effect === 'pop'
      ? { scale: [0.88, 1.12, 1] }
      : effect === 'pulse'
      ? { opacity: [1, 0.65, 1] }
      : undefined

  const transitionProps =
    effect === 'pulse'
      ? { duration: 2.2, repeat: 0, ease: 'easeInOut' as const }
      : { duration: 0.36, ease: 'easeOut' as const }

  const iconEl = (
    <Icon
      className={cn(
        'w-4 h-4 shrink-0',
        mode === 'monochrome' ? 'text-current' : !enclosed && ICON_COLORS[tone],
        mode === 'hierarchical' && 'opacity-95',
        iconClassName
      )}
      strokeWidth={strokeWidth}
      aria-hidden={true}
    />
  )

  return (
    <motion.span
      key={triggerKey !== undefined ? String(triggerKey) : undefined}
      animate={reduceMotion ? undefined : animateProps}
      transition={transitionProps}
      className={cn(
        'inline-flex items-center justify-center shrink-0',
        enclosed && 'w-8 h-8 rounded-[10px] border',
        enclosed && mode === 'multicolor' && 'bg-gradient-to-br from-primary-500/20 via-indigo-500/15 to-accent-500/20 border-white/25 text-primary-600 dark:text-primary-300',
        enclosed && mode !== 'multicolor' && ENCLOSURE_STYLES[tone],
        className
      )}
    >
      {iconEl}
    </motion.span>
  )
}
