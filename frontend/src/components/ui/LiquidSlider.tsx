'use client'

import React, { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { SPRING_SNAPPY } from '@/lib/motion'

interface LiquidSliderProps {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  ariaLabel: string
  className?: string
}

/**
 * Apple WWDC25/26 Liquid Glass Slider Bar:
 * Continuous refractive pill thumb with studio-light rim highlight that expands on press/drag.
 */
export function LiquidSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  ariaLabel,
  className,
}: LiquidSliderProps) {
  const reduceMotion = useReducedMotion()
  const [active, setActive] = useState(false)
  const pct = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0

  return (
    <div className={cn('relative flex items-center h-9 select-none touch-none', className)}>
      {/* Translucent recessed track */}
      <div className="relative w-full h-2 rounded-full bg-black/[0.08] dark:bg-white/[0.12] overflow-hidden backdrop-blur-md">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 transition-[width] duration-75"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Liquid Glass refractive thumb */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-6 w-9 rounded-full border border-white/70 dark:border-white/40 bg-white/75 dark:bg-white/25 backdrop-blur-xl shadow-[0_4px_14px_rgba(15,23,42,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]"
        style={{ left: `${pct}%` }}
        animate={{
          scaleX: active && !reduceMotion ? 1.18 : 1,
          scaleY: active && !reduceMotion ? 1.12 : 1,
        }}
        transition={reduceMotion ? { duration: 0 } : SPRING_SNAPPY}
      />

      {/* Native accessible range input overlay */}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        onPointerDown={() => setActive(true)}
        onPointerUp={() => setActive(false)}
        onPointerCancel={() => setActive(false)}
        onBlur={() => setActive(false)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      />
    </div>
  )
}
