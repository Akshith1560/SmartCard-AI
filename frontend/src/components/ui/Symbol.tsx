'use client'

import React from 'react'
import type { LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/lib/utils'

export type SymbolMode = 'monochrome' | 'hierarchical' | 'palette' | 'multicolor'
export type SymbolEffect = 'none' | 'bounce' | 'pulse' | 'scale' | 'appear' | 'variable'
export type SymbolWeight = 'ultralight' | 'thin' | 'light' | 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy' | 'black'

const WEIGHT: Record<SymbolWeight, number> = {
  ultralight: 0.9, thin: 1.1, light: 1.4, regular: 1.75, medium: 2, semibold: 2.2, bold: 2.5, heavy: 2.8, black: 3.1,
}

export type SymbolTone = 'blue' | 'green' | 'orange' | 'red' | 'indigo' | 'teal' | 'gray'
const TONES: Record<SymbolTone, [string, string]> = {
  blue: ['var(--sym-blue-a)', 'var(--sym-blue-b)'],
  green: ['var(--sym-green-a)', 'var(--sym-green-b)'],
  orange: ['var(--sym-orange-a)', 'var(--sym-orange-b)'],
  red: ['var(--sym-red-a)', 'var(--sym-red-b)'],
  indigo: ['var(--sym-indigo-a)', 'var(--sym-indigo-b)'],
  teal: ['var(--sym-teal-a)', 'var(--sym-teal-b)'],
  gray: ['var(--sym-gray-a)', 'var(--sym-gray-b)'],
}

interface SymbolProps {
  icon: LucideIcon
  mode?: SymbolMode
  tone?: SymbolTone
  weight?: SymbolWeight
  size?: number
  /** Variable rendering: 0..1 fills the symbol left to right (e.g. progress, confidence). */
  variable?: number
  /** Retrigger an effect by changing this value. Use real event counters, not timers. */
  effect?: SymbolEffect
  effectKey?: string | number
  /** Enclose in an app-icon style tile with the tone gradient. */
  tile?: boolean
  label?: string
  className?: string
}

/**
 * SF Symbols-style rendering on top of the app's single icon set (lucide).
 *  monochrome   one colour
 *  hierarchical primary stroke plus a lighter secondary fill of the same hue
 *  palette      stroke and fill take two explicit tone colours
 *  multicolor   gradient stroke from the tone pair
 * Variable mode clips a full-strength copy over a dim base, like variable-value symbols.
 */
export function Symbol({
  icon: Icon, mode = 'monochrome', tone = 'blue', weight = 'regular', size = 18, variable,
  effect = 'none', effectKey, tile, label, className,
}: SymbolProps) {
  const gid = React.useId().replace(/:/g, '')
  const [a, b] = TONES[tone]
  const sw = WEIGHT[weight]
  const common = { width: size, height: size, strokeWidth: sw, 'aria-hidden': true as const }

  const stroke =
    mode === 'multicolor' ? `url(#${gid})` : mode === 'monochrome' ? 'currentColor' : `rgb(${a})`
  const fill =
    mode === 'hierarchical' ? `rgb(${a} / 0.22)` : mode === 'palette' ? `rgb(${b} / 0.45)` : mode === 'multicolor' ? `rgb(${b} / 0.18)` : 'none'

  const glyph = (extra?: React.CSSProperties) => (
    <Icon {...common} stroke={stroke} fill={fill} style={extra} />
  )

  const body = (
    <span
      key={effectKey}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        'relative inline-grid place-items-center shrink-0 align-middle',
        effect !== 'none' && effect !== 'variable' && `sym-${effect}`,
        !tile && className
      )}
      style={{ width: size, height: size }}
    >
      {mode === 'multicolor' && (
        <svg width="0" height="0" className="absolute" aria-hidden>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={`rgb(${a})`} />
              <stop offset="1" stopColor={`rgb(${b})`} />
            </linearGradient>
          </defs>
        </svg>
      )}
      {variable === undefined ? (
        glyph()
      ) : (
        <>
          <span className="absolute inset-0 grid place-items-center opacity-30">{glyph()}</span>
          <span
            className="absolute inset-0 grid place-items-center sym-variable"
            style={{ clipPath: `inset(0 ${(1 - Math.min(1, Math.max(0, variable))) * 100}% 0 0)` }}
          >
            {glyph()}
          </span>
        </>
      )}
    </span>
  )

  if (!tile) return body
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('sym-tile inline-grid place-items-center rounded-[10px] shrink-0', className)}
      style={{
        width: size * 1.7,
        height: size * 1.7,
        background: `linear-gradient(160deg, rgb(${a} / 0.95), rgb(${b} / 0.95))`,
        color: '#fff',
      }}
    >
      <Icon {...common} stroke="#fff" fill="rgb(255 255 255 / 0.2)" />
    </span>
  )
}

/** Replace transition between two symbols (state change), e.g. spinner -> check. */
export function SymbolReplace({ stateKey, children }: { stateKey: string; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={stateKey}
        initial={{ opacity: 0, scale: 0.6, filter: 'blur(3px)' }}
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, scale: 0.6, filter: 'blur(3px)' }}
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        className="inline-grid"
      >
        {children}
      </motion.span>
    </AnimatePresence>
  )
}
