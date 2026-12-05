'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { SPRING_SNAPPY } from '@/lib/motion'
import { LiquidSurface } from '@/components/ui/LiquidSurface'

export interface SegmentOption<T extends string> {
  value: T
  label: string
  icon?: React.ReactNode
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[]
  value: T
  onChange: (val: T) => void
  layoutId?: string
  size?: 'sm' | 'md'
  className?: string
  ariaLabel?: string
}

/**
 * Apple HIG Segmented Control with shared-layout spring pill slider.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  className,
  ariaLabel = 'Segmented options',
}: SegmentedControlProps<T>) {
  const reduceMotion = useReducedMotion()
  const autoId = React.useId()
  const indicatorId = layoutId || `seg-${autoId}`

  return (
    <LiquidSurface
      size="compact"
      fluid
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={(e) => {
        const i = options.findIndex((o) => o.value === value)
        let n = -1
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % options.length
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + options.length) % options.length
        else if (e.key === 'Home') n = 0
        else if (e.key === 'End') n = options.length - 1
        if (n >= 0) {
          e.preventDefault()
          onChange(options[n].value)
          ;(e.currentTarget.querySelectorAll('[role=tab]')[n] as HTMLElement | undefined)?.focus()
        }
      }}
      className={cn(
        'segment-track inline-flex max-w-full flex-wrap sm:flex-nowrap items-center gap-0.5 rounded-[22px] sm:rounded-full p-1',
        className
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value
        return (
          <button
            key={opt.value}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(opt.value)}
            className={cn(
              'segment-tab relative inline-flex min-w-0 items-center justify-center gap-1.5 font-medium rounded-full transition-colors select-none focus-ring text-center leading-tight whitespace-normal sm:whitespace-nowrap cursor-pointer',
              size === 'sm' ? 'min-h-[36px] px-2.5 sm:px-3.5 text-[11px] sm:text-xs' : 'min-h-[38px] px-2.5 sm:px-3.5 text-xs sm:text-sm',
              selected
                ? 'text-[rgb(var(--text-primary))] font-semibold'
                : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
            )}
          >
            {selected && (
              <motion.span
                layoutId={indicatorId}
                aria-hidden="true"
                transition={reduceMotion ? { duration: 0 } : SPRING_SNAPPY}
                className="absolute inset-0 z-0 rounded-full liquid-segment-indicator"
              />
            )}
            {opt.icon && <span className="relative z-10 shrink-0" aria-hidden="true">{opt.icon}</span>}
            <span className="relative z-10">{opt.label}</span>
          </button>
        )
      })}
    </LiquidSurface>
  )
}
