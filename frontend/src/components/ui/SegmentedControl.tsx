'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { SPRING_SNAPPY } from '@/lib/motion'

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
  const autoId = React.useId()
  const indicatorId = layoutId || `seg-${autoId}`

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap max-w-full items-center gap-1 rounded-[14px] p-1 bg-[rgb(var(--bg-control))]',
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
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 font-medium rounded-[10px] transition-colors select-none focus-ring whitespace-nowrap cursor-pointer',
              size === 'sm' ? 'min-h-[34px] px-3 text-xs' : 'min-h-[38px] px-3.5 text-xs sm:text-sm',
              selected
                ? 'text-[rgb(var(--text-primary))] font-semibold'
                : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
            )}
          >
            {selected && (
              <motion.span
                layoutId={indicatorId}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 z-0 rounded-[10px] bg-[rgb(var(--bg-surface))] shadow-card"
              />
            )}
            {opt.icon && <span className="relative z-10 shrink-0">{opt.icon}</span>}
            <span className="relative z-10">{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}
