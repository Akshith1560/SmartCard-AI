'use client'

import React from 'react'
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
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
 * Apple iOS 26 Liquid Glass Slider Physics:
 * - Dragging: 120fps direct GPU MotionValue tracking (zero React re-render latency,
 *   zero coarse step stair-stepping) with velocity-coupled liquid stretch/squash
 *   and rubber-band resistance at 0% / 100%.
 * - Tap / Keyboard: slow, steady viscous spring glide with organic droplet bloat
 *   and smooth settle back into the solid frosted resting pill.
 */
const TAP_GLIDE_SPRING = {
  type: 'spring' as const,
  stiffness: 155,
  damping: 24,
  mass: 1.05,
}

const BLOAT_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 24,
  mass: 0.75,
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n))
}

function snapToStep(raw: number, min: number, max: number, step: number) {
  if (step <= 0) return clamp(raw, min, max)
  const snapped = Math.round((raw - min) / step) * step + min
  const decimals = (step.toString().split('.')[1] || '').length
  return clamp(Number(snapped.toFixed(decimals)), min, max)
}

export function Slider({
  label,
  value,
  onChange,
  onCommit,
  min,
  max,
  step = 1,
  format,
  hint,
  className,
}: SliderProps) {
  const id = React.useId()
  const reduceMotion = useReducedMotion()
  const railRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  const [dragging, setDragging] = React.useState(false)
  const [gliding, setGliding] = React.useState(false)
  const [railWidth, setRailWidth] = React.useState(0)
  const [hasFill, setHasFill] = React.useState(() => (max > min ? ((value - min) / (max - min)) * 100 > 0.5 : false))

  const isDraggingRef = React.useRef(false)
  const pointerIdRef = React.useRef<number | null>(null)
  const startClientXRef = React.useRef(0)
  const movedDuringDragRef = React.useRef(false)
  const latestValueRef = React.useRef(value)
  latestValueRef.current = value

  const commitTimerRef = React.useRef<number | null>(null)
  const settleTimerRef = React.useRef<number | null>(null)
  const lastCommittedRef = React.useRef<number>(value)
  const onCommitRef = React.useRef(onCommit)
  onCommitRef.current = onCommit
  const onChangeRef = React.useRef(onChange)
  onChangeRef.current = onChange

  const span = Math.max(1e-9, max - min)
  const valuePct = max > min ? clamp(((value - min) / span) * 100, 0, 100) : 0

  // Direct GPU MotionValues (updated at 120fps with zero React re-renders during drag)
  const posPct = useMotionValue(valuePct)
  const rubberX = useMotionValue(0)
  const smoothRubberX = useSpring(rubberX, { stiffness: 420, damping: 28, mass: 0.6 })

  // Velocity-coupled liquid jelly deformation (stretches horizontally when moving fast,
  // rebounds softly into a lush rounded cushion when slowing or reversing)
  const rawVelocity = useVelocity(posPct)
  const smoothVelocity = useSpring(rawVelocity, { stiffness: 280, damping: 20, mass: 0.55 })

  const jellyScaleX = useTransform(smoothVelocity, (v) => {
    if (reduceMotion) return 1
    const speed = Math.min(1, Math.abs(v) / 260)
    return 1 + speed * 0.16
  })
  const jellyScaleY = useTransform(smoothVelocity, (v) => {
    if (reduceMotion) return 1
    const speed = Math.min(1, Math.abs(v) / 260)
    return 1 - speed * 0.10
  })

  const fillWidth = useTransform(posPct, (p) => `${clamp(p, 0, 100)}%`)
  const thumbX = useTransform([posPct, smoothRubberX], ([p, r]: number[]) => {
    return (clamp(p, 0, 100) / 100) * railWidth + r
  })

  // Measure rail width accurately for 100% GPU translateX positioning
  React.useLayoutEffect(() => {
    const node = railRef.current
    if (!node) return
    const update = () => setRailWidth(node.clientWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(node)
    return () => ro.disconnect()
  }, [])

  // Keep hasFill reactive in real time as the droplet crosses 0%
  React.useEffect(() => {
    const unsub = posPct.on('change', (p) => {
      const nextFill = p > 0.5
      setHasFill((prev) => (prev === nextFill ? prev : nextFill))
    })
    return unsub
  }, [posPct])

  // Sync external value changes (e.g., keyboard arrows or programmatic updates) with slow steady glide
  React.useEffect(() => {
    if (isDraggingRef.current) return
    const current = posPct.get()
    if (Math.abs(current - valuePct) < 0.05) {
      posPct.set(valuePct)
      return
    }
    if (reduceMotion) {
      posPct.set(valuePct)
      return
    }
    setGliding(true)
    const controls = animate(posPct, valuePct, TAP_GLIDE_SPRING)
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
    settleTimerRef.current = window.setTimeout(() => {
      setGliding(false)
    }, 480)
    return () => controls.stop()
  }, [valuePct, posPct, reduceMotion])

  React.useEffect(() => {
    return () => {
      if (commitTimerRef.current !== null) window.clearTimeout(commitTimerRef.current)
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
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
    }, 180)
  }

  const clientXToMetrics = (clientX: number) => {
    const rail = railRef.current
    if (!rail) return { pct: valuePct, overshootPx: 0 }
    const rect = rail.getBoundingClientRect()
    const w = Math.max(1, rect.width)
    const dx = clientX - rect.left
    const rawRatio = dx / w
    const pct = clamp(rawRatio * 100, 0, 100)
    let overshootPx = 0
    if (dx < 0) {
      overshootPx = -Math.min(5, Math.sqrt(Math.abs(dx)) * 0.65)
    } else if (dx > w) {
      overshootPx = Math.min(5, Math.sqrt(dx - w) * 0.65)
    }
    return { pct, overshootPx }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    pointerIdRef.current = e.pointerId
    isDraggingRef.current = true
    movedDuringDragRef.current = false
    startClientXRef.current = e.clientX
    setDragging(true)
    inputRef.current?.focus({ preventScroll: true })

    const { pct, overshootPx } = clientXToMetrics(e.clientX)
    const snapped = snapToStep(min + (pct / 100) * span, min, max, step)
    rubberX.set(overshootPx)

    // Smoothly glide to tap point on pointer down (if user immediately starts dragging,
    // pointerMove overrides with 1:1 instant tracking)
    if (reduceMotion) {
      posPct.set(pct)
    } else {
      animate(posPct, pct, TAP_GLIDE_SPRING)
    }

    if (snapped !== latestValueRef.current) {
      latestValueRef.current = snapped
      onChangeRef.current(snapped)
      scheduleDebouncedCommit(snapped)
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || pointerIdRef.current !== e.pointerId) return
    if (Math.abs(e.clientX - startClientXRef.current) > 2) {
      movedDuringDragRef.current = true
    }
    const { pct, overshootPx } = clientXToMetrics(e.clientX)

    // 1:1 instant zero-latency GPU tracking during active drag
    posPct.set(pct)
    rubberX.set(overshootPx)

    const snapped = snapToStep(min + (pct / 100) * span, min, max, step)
    if (snapped !== latestValueRef.current) {
      latestValueRef.current = snapped
      onChangeRef.current(snapped)
      scheduleDebouncedCommit(snapped)
    }
  }

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, shouldCommit: boolean) => {
    if (!isDraggingRef.current || (pointerIdRef.current !== null && pointerIdRef.current !== e.pointerId)) return
    isDraggingRef.current = false
    pointerIdRef.current = null
    rubberX.set(0)

    const finalSnapped = latestValueRef.current
    const finalPct = max > min ? clamp(((finalSnapped - min) / span) * 100, 0, 100) : 0

    // If user just tapped without dragging, keep the droplet bloated briefly while it finishes gliding
    if (!movedDuringDragRef.current && !reduceMotion) {
      setGliding(true)
      animate(posPct, finalPct, TAP_GLIDE_SPRING)
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = window.setTimeout(() => {
        setGliding(false)
      }, 420)
    } else if (!reduceMotion) {
      // Gently settle onto exact snapped step on drag release
      animate(posPct, finalPct, { type: 'spring', stiffness: 420, damping: 32 })
    } else {
      posPct.set(finalPct)
    }

    setDragging(false)
    if (shouldCommit) {
      flushCommit(finalSnapped)
    }
  }

  const text = format ? format(value) : String(value)
  const isBloated = !reduceMotion && (dragging || gliding)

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
        className="lg-range-control smart-range select-none touch-none cursor-pointer"
        data-dragging={isBloated || undefined}
        data-has-fill={hasFill || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointer(e, true)}
        onPointerCancel={(e) => finishPointer(e, false)}
        onLostPointerCapture={(e) => finishPointer(e, true)}
      >
        {/* Native range input kept for full keyboard (Arrows, Home/End, PageUp/Down) & screen reader support */}
        <input
          ref={inputRef}
          id={id}
          type="range"
          className="lg-range pointer-events-none"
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
            latestValueRef.current = next
            onChange(next)
            scheduleDebouncedCommit(next)
          }}
          onKeyUp={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) {
              flushCommit(Number((e.target as HTMLInputElement).value))
            }
          }}
        />
        <div ref={railRef} className="lg-range-rail" aria-hidden="true">
          <motion.span
            className="lg-range-fill"
            style={{ width: fillWidth }}
          />
          <motion.span
            className="lg-range-thumb"
            initial={false}
            style={{
              left: 0,
              x: thumbX,
              y: '-50%',
              translateX: '-50%',
              scaleX: isBloated ? jellyScaleX : 1,
              scaleY: isBloated ? jellyScaleY : 1,
              willChange: 'transform, width, height',
            }}
            animate={{
              width: isBloated ? 56 : 38,
              height: isBloated ? 34 : 24,
            }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : {
                    width: BLOAT_SPRING,
                    height: BLOAT_SPRING,
                  }
            }
          />
        </div>
      </div>
      {hint && <p id={id + '-hint'} className="text-caption text-[rgb(var(--text-secondary))]">{hint}</p>}
    </div>
  )
}
