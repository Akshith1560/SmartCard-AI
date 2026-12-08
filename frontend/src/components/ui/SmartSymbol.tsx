'use client'

import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'

import React, { useId } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { APPLE_SPRING_BOUNCE } from '@/lib/applePrinciples'

export type SmartSymbolName = 'home' | 'intelligence' | 'wallet' | 'offers' | 'search' | 'workspaces'
export type SmartSymbolMode = 'monochrome' | 'hierarchical' | 'palette' | 'gradient'

interface Props {
  name: SmartSymbolName
  mode?: SmartSymbolMode
  active?: boolean
  value?: number
  className?: string
}

/**
 * Multi-layer SF Symbols 7-inspired vector glyphs with:
 * - Hierarchical, Palette, and multi-stop Gradient rendering
 * - Progressive Variable Rendering (value: 0..1)
 * - Tactile Spring Bounce + Draw-On stroke animation when active
 */
export function SmartSymbol({ name, mode = 'hierarchical', active = false, value = 1, className }: Props) {
  const id = 'smart-symbol-' + useId().replace(/:/g, '')
  const reduceMotion = useHydratedReducedMotion()
  const primary = mode === 'gradient' ? `url(#${id})` : 'currentColor'
  const secondary = mode === 'palette' ? 'rgb(var(--accent-indigo))' : primary
  const opacity = mode === 'hierarchical' ? 0.46 : 1
  const progress = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
  const strokeWidth = active ? 2.1 : 1.65

  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      animate={
        reduceMotion
          ? undefined
          : active
            ? { scale: [1, 1.14, 1], y: [0, -1.5, 0] }
            : { scale: 1, y: 0 }
      }
      whileHover={reduceMotion ? undefined : { scale: 1.12 }}
      whileTap={reduceMotion ? undefined : { scale: 0.92 }}
      transition={APPLE_SPRING_BOUNCE}
      className={cn('smart-symbol', active && !reduceMotion && 'sf-draw-on', className)}
      data-active={active || undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={strokeWidth}
    >
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgb(var(--accent-primary))" />
          <stop offset="55%" stopColor="rgb(var(--accent-indigo))" />
          <stop offset="100%" stopColor="rgb(236 72 153)" />
        </linearGradient>
      </defs>
      <g stroke={secondary} opacity={opacity * progress} className="smart-symbol-secondary">
        {name === 'home' && <path d="M5 10.5v9a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-9" />}
        {name === 'intelligence' && <><path d="M19 3v6m-3-3h6"/><path d="M5 16v5m-2.5-2.5h5"/></>}
        {name === 'wallet' && <path d="M5 7V5.8A1.8 1.8 0 0 1 6.8 4h11.4A1.8 1.8 0 0 1 20 5.8V8" />}
        {name === 'offers' && <path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5A8.5 8.5 0 0 1 12 3.5Z" />}
        {name === 'search' && <path d="m16.5 16.5 4 4" />}
        {name === 'workspaces' && <><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/></>}
      </g>
      <g stroke={primary} className="smart-symbol-primary">
        {name === 'home' && <><path d="m3 11 8.2-7.1a1.2 1.2 0 0 1 1.6 0L21 11"/><path d="M10 21v-6h4v6"/></>}
        {name === 'intelligence' && <path d="M12 4.5c1.1 4.6 2.9 6.4 7.5 7.5-4.6 1.1-6.4 2.9-7.5 7.5-1.1-4.6-2.9-6.4-7.5-7.5C9.1 10.9 10.9 9.1 12 4.5Z"/>}
        {name === 'wallet' && <><rect x="3" y="8" width="18" height="12" rx="3"/><path d="M3 12h18m-14 4h4"/></>}
        {name === 'offers' && <><path d="m15.8 8.2-7.6 7.6"/><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/></>}
        {name === 'search' && <circle cx="10.5" cy="10.5" r="6.8"/>}
        {name === 'workspaces' && <><rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/></>}
      </g>
    </motion.svg>
  )
}
