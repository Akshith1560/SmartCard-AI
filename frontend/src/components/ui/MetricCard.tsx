'use client'

import React, { useEffect, useState } from 'react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { Card } from './Card'
import { cn, formatINR } from '@/lib/utils'

interface MetricCardProps {
  title: string
  value: number
  isCurrency?: boolean
  suffix?: string
  changeLabel?: string
  positive?: boolean
  icon?: React.ReactNode
  sparkline?: number[]
  accent?: 'primary' | 'emerald' | 'amber' | 'slate'
}

export function MetricCard({
  title,
  value,
  isCurrency = true,
  suffix = '',
  changeLabel,
  positive = true,
  icon,
  sparkline = [30, 45, 40, 62, 58, 78, 92],
  accent = 'primary',
}: MetricCardProps) {
  const [displayVal, setDisplayVal] = useState(value)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplayVal(value)
      return
    }
    const start = performance.now()
    const duration = 450
    let raf = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayVal(value * eased)
      if (progress < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])

  const maxSpark = Math.max(...sparkline, 1)
  const iconBg = {
    primary: 'bg-primary-500/12 text-primary-600 dark:text-primary-400',
    emerald: 'bg-accent-500/12 text-accent-700 dark:text-accent-400',
    amber: 'bg-warning-500/12 text-warning-700 dark:text-amber-300',
    slate: 'bg-black/[0.06] text-[rgb(var(--text-secondary))] dark:bg-white/[0.1]',
  }[accent]

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-caption font-semibold uppercase tracking-[0.04em] text-[rgb(var(--text-secondary))] truncate">
            {title}
          </p>
          <p className="mt-2 text-title-1 tabular-nums text-[rgb(var(--text-primary))]">
            {isCurrency
              ? formatINR(Math.round(displayVal * 100) / 100)
              : `${displayVal.toFixed(suffix ? 2 : 0)}${suffix}`}
          </p>
        </div>
        {icon && (
          <div className={cn('w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0', iconBg)}>
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-end justify-between gap-4">
        {changeLabel ? (
          <div className="flex items-center gap-1.5 text-xs font-medium min-w-0">
            {positive ? (
              <TrendingUp className="w-3.5 h-3.5 text-accent-600 dark:text-accent-400 shrink-0" aria-hidden="true" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-warning-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
            )}
            <span
              className={cn(
                'leading-snug',
                positive
                  ? 'text-accent-700 dark:text-accent-400'
                  : 'text-warning-700 dark:text-amber-300'
              )}
            >
              {changeLabel}
            </span>
          </div>
        ) : (
          <span />
        )}

        <div className="flex items-end gap-1 h-6 shrink-0" aria-hidden="true">
          {sparkline.map((pt, i) => (
            <div
              key={i}
              style={{ height: `${Math.max(20, (pt / maxSpark) * 100)}%` }}
              className={cn(
                'w-1 rounded-full transition-all',
                i === sparkline.length - 1
                  ? 'bg-primary-600 dark:bg-primary-400'
                  : 'bg-black/[0.08] dark:bg-white/[0.12]'
              )}
            />
          ))}
        </div>
      </div>
    </Card>
  )
}
