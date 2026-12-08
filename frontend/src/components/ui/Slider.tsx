'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface SliderProps {
  label: string
  value: number
  onChange: (v: number) => void
  /** Fired when the user releases the thumb or presses a key (debounced during drag): use for server calls. */
  onCommit?: (v: number) => void
  min: number
  max: number
  step?: number
  format?: (v: number) => string
  hint?: string
  className?: string
}

/**
 * Slow, steady, viscous Apple iOS 26 Liquid Glass spring physics:
 * Matches the deliberate, velvety glide & settle of Apple's Liquid Glass slider.
 */
const SLIDER_GLIDE_SPRING = {
  type: 'spring' as const,
  stiffness: 145,
  damping: 24,
  mass: 1.15,
}

const SLIDER_DRAG_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 32,
  mass: 0.72,
}

const SLIDER_BLOAT_SPRING = {
  type: 'spring' as const,
  stiffness: 175,
  damping: 22,
  mass: 1.0,
}

/**
 * Hyper-realistic Apple iOS 26 Liquid Glass Slider:
 * - At rest: compact opaque frosted white pill flush over the sleek rounded rail.
 * - On drag, tap, or keyboard step: swells smoothly into a crystal-clear refractive
 *   Liquid Glass droplet with velocity-driven horizontal stretch/squash, blue caustic
 *   rim refraction, and slow steady glide over the track before settling back to rest.
 * - Native <input type="range"> underneath preserves full keyboard, touch, and ARIA support.
 */
export function Slider({ label, value, onChange, onCommit, min, max, step = 1, format, hint, className }: SliderProps) {
  const id = React.useId()
  const reduceMotion = useReducedMotion()
  const [dragging, setDragging] = React.useState(false)
  const [gliding, setGliding] = React.useState(false)
  const [stretch, setStretch] = React.useState(0)

  const previous = React.useRef({ value, time: 0 })
  const prevValueRef = React.useRef(value)
  const commitTimerRef = React.useRef<number | null>(null)
  const settleTimerRef = React.useRef<number | null>(null)
  const stretchDecayRef = React.useRef<number | null>(null)
  const lastCommittedRef = React.useRef<number>(value)
  const onCommitRef = React.useRef(onCommit)
  onCommitRef.current = onCommit

  React.useEffect(() => {
    return () => {
      if (commitTimerRef.current !== null) window.clearTimeout(commitTimerRef.current)
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
      if (stretchDecayRef.current !== null) window.clearTimeout(stretchDecayRef.current)
    }
  }, [])

  // Trigger slow, steady bloat + glide whenever value changes via tap or keyboard
  React.useEffect(() => {
    if (prevValueRef.current !== value) {
      prevValueRef.current = value
      if (!reduceMotion) {
        setGliding(true)
        if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
        settleTimerRef.current = window.setTimeout(() => {
          setGliding(false)
        }, 520)
      }
    }
  }, [value, reduceMotion])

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

  const endInteraction = () => {
    setDragging(false)
    setStretch(0)
    if (stretchDecayRef.current !== null) {
      window.clearTimeout(stretchDecayRef.current)
      stretchDecayRef.current = null
    }
  }

  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0
  const text = format ? format(value) : String(value)
  const isBloated = !reduceMotion && (dragging || gliding)
  const hasFill = pct > 0.5

  // Organic droplet geometry: compact frosted pill at rest, crystal bloated cushion when active,
  // subtly elongating horizontally and compressing vertically during brisk movement
  const thumbWidth = isBloated ? 54 + stretch * 10 : 38
  const thumbHeight = isBloated ? 34 - stretch * 3 : 24

  const motionTransition = reduceMotion
    ? { duration: 0 }
    : dragging
      ? SLIDER_DRAG_SPRING
      : SLIDER_GLIDE_SPRING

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
      <div
        className="lg-range-control smart-range"
        data-dragging={isBloated || undefined}
        data-has-fill={hasFill || undefined}
        style={{ '--p': `${pct}%`, '--lens-stretch': stretch, '--lg-angle': `${315 + pct * 3.6}deg` } as React.CSSProperties}
      >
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
            const next = Number(e.currentTarget.value)
            const now = performance.now()
            const elapsed = Math.max(16, now - previous.current.time)
            const velocity = Math.min(1, ((Math.abs(next - previous.current.value) / Math.max(1, max - min)) * 1000) / elapsed)
            if (!reduceMotion) {
              setStretch(velocity)
              if (stretchDecayRef.current !== null) window.clearTimeout(stretchDecayRef.current)
              stretchDecayRef.current = window.setTimeout(() => {
                setStretch(0)
              }, 110)
            }
            previous.current = { value: next, time: now }
            onChange(next)
            scheduleDebouncedCommit(next)
          }}
          onPointerDown={(e) => {
            previous.current = { value: Number(e.currentTarget.value), time: performance.now() }
            setDragging(true)
            e.currentTarget.setPointerCapture?.(e.pointerId)
          }}
          onPointerCancel={endInteraction}
          onLostPointerCapture={endInteraction}
          onBlur={endInteraction}
          onPointerUp={(e) => {
            endInteraction()
            flushCommit(Number(e.currentTarget.value))
          }}
          onTouchEnd={(e) => {
            endInteraction()
            flushCommit(Number(e.currentTarget.value))
          }}
          onKeyUp={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key))
              flushCommit(Number((e.target as HTMLInputElement).value))
          }}
        />
        <div className="lg-range-rail" aria-hidden="true">
          <motion.span
            className="lg-range-fill"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={motionTransition}
          />
          <motion.span
            className="lg-range-thumb"
            initial={false}
            animate={{
              left: `${pct}%`,
              width: thumbWidth,
              height: thumbHeight,
            }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : {
                    left: motionTransition,
                    width: SLIDER_BLOAT_SPRING,
                    height: SLIDER_BLOAT_SPRING,
                  }
            }
          />
        </div>
      </div>
      {hint && <p id={id + '-hint'} className="text-caption text-[rgb(var(--text-secondary))]">{hint}</p>}
    </div>
  )
}
