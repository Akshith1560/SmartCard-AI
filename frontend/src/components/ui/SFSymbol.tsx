'use client'

import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'

import React, { useId } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { APPLE_SPRING_BOUNCE, APPLE_SPRING_SNAPPY } from '@/lib/applePrinciples'

export type SFSymbolWeight = 'ultralight' | 'regular' | 'medium' | 'semibold'
export type SFSymbolScale = 'small' | 'medium' | 'large'
export type SFSymbolRenderingMode = 'monochrome' | 'hierarchical' | 'palette' | 'multicolor' | 'gradient'
export type SFSymbolEffect =
  | 'none'
  | 'bounce'
  | 'pulse'
  | 'scale'
  | 'wiggle'
  | 'rotate'
  | 'breathe'
  | 'draw'
  | 'tilt'
  | 'swing'

interface SFSymbolProps {
  icon: LucideIcon
  /** Optional alternate icon for SF Symbols Magic Replace morphing */
  replaceIcon?: LucideIcon
  replaced?: boolean
  weight?: SFSymbolWeight
  scale?: SFSymbolScale
  renderingMode?: SFSymbolRenderingMode
  effect?: SFSymbolEffect
  /** Variable rendering intensity 0..1 (SF Symbols Variable Color) */
  variableValue?: number
  /** Gradient stop colours when renderingMode='gradient' */
  gradientStops?: [string, string]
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
 * Web implementation of Apple's SF Symbols 7 system:
 * - Optical stroke-weight matching to adjacent typography
 * - Monochrome, Hierarchical, Palette, Multicolor, and SVG Gradient rendering modes
 * - Full SF Symbol Effects: Draw On, Bounce, Wiggle, Rotate, Breathe, Pulse, Scale & Magic Replace
 * - Variable rendering support (0..1) and strict prefers-reduced-motion compliance
 */
export function SFSymbol({
  icon: Icon,
  replaceIcon: ReplaceIcon,
  replaced = false,
  weight = 'medium',
  scale = 'medium',
  renderingMode = 'monochrome',
  effect = 'none',
  variableValue,
  gradientStops = ['rgb(var(--accent-primary))', 'rgb(var(--accent-indigo))'],
  tintClassName,
  className,
  label,
}: SFSymbolProps) {
  const reduceMotion = useHydratedReducedMotion()
  const gradId = 'sf-grad-' + useId().replace(/:/g, '')
  const px = SIZE_MAP[scale]
  const strokeWidth = STROKE_MAP[weight]
  const clampedVar =
    typeof variableValue === 'number' && Number.isFinite(variableValue)
      ? Math.max(0.18, Math.min(1, variableValue))
      : undefined

  const motionProps = reduceMotion
    ? {}
    : effect === 'bounce'
      ? {
          whileHover: { scale: 1.16, y: -2 },
          whileTap: { scale: 0.9 },
          transition: APPLE_SPRING_BOUNCE,
        }
      : effect === 'scale'
        ? {
            whileHover: { scale: 1.14 },
            whileTap: { scale: 0.93 },
            transition: APPLE_SPRING_SNAPPY,
          }
        : effect === 'wiggle'
          ? {
              whileHover: { rotate: [0, -12, 11, -7, 4, 0], scale: [1, 1.08, 1.08, 1.04, 1, 1] },
              transition: { duration: 0.52, ease: 'easeInOut' as const },
            }
          : effect === 'rotate'
            ? {
                whileHover: { rotate: 180 },
                whileTap: { rotate: 360 },
                transition: { type: 'spring' as const, stiffness: 220, damping: 18 },
              }
            : effect === 'breathe'
              ? {
                  animate: { scale: [1, 1.07, 1], opacity: [0.92, 1, 0.92] },
                  transition: { duration: 3.0, repeat: Infinity, ease: 'easeInOut' as const },
                }
              : effect === 'pulse'
                ? {
                    animate: { opacity: [1, 0.5, 1], scale: [1, 1.06, 1] },
                    transition: { duration: 2.0, repeat: Infinity, ease: 'easeInOut' as const },
                  }
                : effect === 'draw'
                  ? {
                      initial: { opacity: 0.3, scale: 0.9 },
                      animate: { opacity: 1, scale: 1 },
                      whileHover: { scale: 1.12 },
                      transition: APPLE_SPRING_SNAPPY,
                    }
                  : effect === 'tilt'
                    ? {
                        whileHover: { rotateY: -18, rotateX: 10, scale: 1.12, y: -2 },
                        whileTap: { scale: 0.93 },
                        transition: APPLE_SPRING_BOUNCE,
                      }
                    : effect === 'swing'
                      ? {
                          whileHover: { rotate: [0, 14, -12, 8, -4, 0] },
                          transition: { duration: 0.6, ease: 'easeInOut' as const },
                        }
                      : {}

  const modeClasses =
    renderingMode === 'hierarchical'
      ? 'rounded-[12px] p-2 bg-current/[0.1] ring-1 ring-inset ring-current/[0.12]'
      : renderingMode === 'palette'
        ? 'rounded-[12px] p-2 bg-primary-500/12 text-primary-600 dark:text-primary-300 ring-1 ring-inset ring-primary-500/20'
        : renderingMode === 'multicolor'
          ? 'rounded-[12px] p-2.5 bg-gradient-to-br shadow-sm ring-1 ring-inset ring-white/25'
          : renderingMode === 'gradient'
            ? 'sf-symbol-gradient'
            : ''

  const ActiveIcon = replaced && ReplaceIcon ? ReplaceIcon : Icon
  const strokeColor = renderingMode === 'gradient' ? `url(#${gradId})` : 'currentColor'

  return (
    <motion.span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      style={clampedVar !== undefined ? { opacity: clampedVar } : undefined}
      className={cn(
        'relative inline-flex items-center justify-center shrink-0 align-middle select-none',
        effect === 'draw' && !reduceMotion && 'sf-draw-on',
        effect === 'swing' && 'origin-top',
        modeClasses,
        tintClassName,
        className,
      )}
      {...motionProps}
    >
      {renderingMode === 'gradient' && (
        <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradientStops[0]} />
              <stop offset="100%" stopColor={gradientStops[1]} />
            </linearGradient>
          </defs>
        </svg>
      )}
      {ReplaceIcon ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={replaced ? 'replaced' : 'base'}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.65, rotate: -24 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.65, rotate: 24 }}
            transition={reduceMotion ? { duration: 0 } : APPLE_SPRING_SNAPPY}
            className="inline-flex items-center justify-center"
          >
            <ActiveIcon
              width={px}
              height={px}
              strokeWidth={strokeWidth}
              color={strokeColor}
              aria-hidden="true"
            />
          </motion.span>
        </AnimatePresence>
      ) : (
        <ActiveIcon
          width={px}
          height={px}
          strokeWidth={strokeWidth}
          color={strokeColor}
          aria-hidden="true"
        />
      )}
    </motion.span>
  )
}
