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
 * Apple-style slider: white pill thumb, filled active track, muted inactive track.
 * Native range input underneath so keyboard (arrows, Home/End, PageUp/Down),
 * touch and screen readers work without custom handling.
 */
export function Slider({ label, value, onChange, onCommit, min, max, step = 1, format, hint, className }: SliderProps) {
  const id = React.useId()
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100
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
      <input
        id={id}
        type="range"
        className="lg-range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--p' as string]: `${pct}%` }}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={(e) => onCommit?.(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => {
          if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key))
            onCommit?.(Number((e.target as HTMLInputElement).value))
        }}
      />
      {hint && <p className="text-caption text-[rgb(var(--text-secondary))]">{hint}</p>}
    </div>
  )
}
