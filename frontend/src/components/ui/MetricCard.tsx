'use client'

import React, { useEffect, useMemo, useState } from 'react'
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
  const [activeIdx, setActiveIdx] = useState<number | null>(null)

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReduced) {
      setDisplayVal(value)
      return
    }

    const start = performance.now()
    const duration = 420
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

  const maxSpark = useMemo(() => Math.max(...sparkline, 1), [sparkline])

  const accentStyles = {
    primary: {
      iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-500/20',
      barActive: 'bg-indigo-500 dark:bg-indigo-400',
      barPeak: 'bg-indigo-500/80 dark:bg-indigo-400/85',
    },
    emerald: {
      iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-500/20',
      barActive: 'bg-emerald-500 dark:bg-emerald-400',
      barPeak: 'bg-emerald-500/80 dark:bg-emerald-400/85',
    },
    amber: {
      iconBg: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-500/20',
      barActive: 'bg-amber-500 dark:bg-amber-400',
      barPeak: 'bg-amber-500/80 dark:bg-amber-400/85',
    },
    slate: {
      iconBg: 'bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300 border border-slate-300/40 dark:border-white/10',
      barActive: 'bg-slate-600 dark:bg-zinc-300',
      barPeak: 'bg-slate-500 dark:bg-zinc-400',
    },
  }[accent]

  const activePoint = activeIdx !== null ? sparkline[activeIdx] : null

  return (
    <Card className="group flex flex-col justify-between gap-4 hover:border-slate-300/90 dark:hover:border-white/15">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {isCurrency
              ? formatINR(Math.round(displayVal * 100) / 100)
              : `${displayVal.toFixed(suffix ? 2 : 0)}${suffix}`}
          </p>
        </div>
        {icon && (
          <div className={cn('p-2.5 rounded-xl shrink-0 transition-transform duration-200 group-hover:scale-105', accentStyles.iconBg)}>
            {icon}
          </div>
        )}
      </div>

      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          {activePoint !== null ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-zinc-200">
              P{(activeIdx ?? 0) + 1}: {activePoint}
            </span>
          ) : changeLabel ? (
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              {positive ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              )}
              <span
                className={
                  positive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }
              >
                {changeLabel}
              </span>
            </div>
          ) : (
            <span />
          )}
        </div>

        {/* Interactive hover/tap sparkline */}
        <div
          className="flex items-end gap-1 h-8"
          role="img"
          aria-label={`${title} trend sparkline`}
          onMouseLeave={() => setActiveIdx(null)}
        >
          {sparkline.map((pt, i) => {
            const isSelected = activeIdx === i
            const isLast = i === sparkline.length - 1
            return (
              <button
                key={i}
                type="button"
                aria-label={`Period ${i + 1}: ${pt}`}
                onMouseEnter={() => setActiveIdx(i)}
                onFocus={() => setActiveIdx(i)}
                onBlur={() => setActiveIdx(null)}
                onClick={() => setActiveIdx((prev) => (prev === i ? null : i))}
                style={{ height: `${Math.max(20, (pt / maxSpark) * 100)}%` }}
                className={cn(
                  'w-2 rounded-full transition-[transform,background-color] duration-150 focus:outline-none',
                  isSelected
                    ? cn(accentStyles.barActive, 'scale-y-110')
                    : isLast
                      ? accentStyles.barPeak
                      : 'bg-slate-200 dark:bg-zinc-700/80 hover:bg-slate-300 dark:hover:bg-zinc-600'
                )}
              />
            )
          })}
        </div>
      </div>
    </Card>
  )
}
