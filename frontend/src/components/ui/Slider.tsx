'use client'

import React from 'react'
import { cn } from '@/lib/utils'

interface SliderProps {
  label: string
  value: number
  onChange: (v: number) => void
  /** Fired when the user releases the thumb or presses a key: use for server calls. */
  onCommit?: (v: number) => void
  min: number
  max: number
  step?: number
  format?: (v: number) => string
  hint?: string
  className?: string
}

/**
 * Clear lens over a track with native range interaction.
 * Native range input underneath so keyboard (arrows, Home/End, PageUp/Down),
 * touch and screen readers work without custom handling.
 */
export function Slider({ label, value, onChange, onCommit, min, max, step = 1, format, hint, className }: SliderProps) {
  const id = React.useId()
  const commitTimerRef = React.useRef<number | null>(null)
  const lastCommittedRef = React.useRef<number>(value)
  const onCommitRef = React.useRef(onCommit)
  onCommitRef.current = onCommit

  React.useEffect(() => {
    return () => {
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current)
      }
    }
  }, [])

  const flushCommit = (nextVal: number) => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
      commitTimerRef.current = null
    }
    if (!onCommitRef.current || lastCommittedRef.current === nextVal) return
    lastCommittedRef.current = nextVal
    onCommitRef.current(nextVal)
  }

  const scheduleDebouncedCommit = (nextVal: number) => {
    if (!onCommitRef.current) return
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
    }
    commitTimerRef.current = window.setTimeout(() => {
      commitTimerRef.current = null
      if (lastCommittedRef.current === nextVal) return
      lastCommittedRef.current = nextVal
      onCommitRef.current?.(nextVal)
    }, 220)
  }

  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0
  const text = format ? format(value) : String(value)
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-xs sm:text-sm font-medium text-[rgb(var(--text-primary))]">
          {label}
        </label>
        <output htmlFor={id} className="text-sm font-semibold tabular-nums text-[rgb(var(--accent-primary))]">
          {text}
        </output>
      </div>
      <div className="lg-range-control" style={{ ['--p' as string]: `${pct}%` }}>
        <input
          id={id}
          type="range"
          className="lg-range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-describedby={hint ? id + '-hint' : undefined}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={text}
          onChange={(e) => {
            const nextVal = Number(e.target.value)
            onChange(nextVal)
            scheduleDebouncedCommit(nextVal)
          }}
          onPointerUp={(e) => flushCommit(Number((e.target as HTMLInputElement).value))}
          onTouchEnd={(e) => flushCommit(Number((e.target as HTMLInputElement).value))}
          onKeyUp={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key))
              flushCommit(Number((e.target as HTMLInputElement).value))
          }}
        />
        <div className="lg-range-rail" aria-hidden="true">
          <span className="lg-range-fill" />
          <span className="lg-range-thumb" />
        </div>
      </div>
      {hint && <p id={id + '-hint'} className="text-caption text-[rgb(var(--text-secondary))]">{hint}</p>}
    </div>
  )
}
