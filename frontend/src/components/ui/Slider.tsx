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
  type AnimationPlaybackControls,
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

const TAP_GLIDE_SPRING = {
  type: 'spring' as const,
  stiffness: 165,
  damping: 25,
  mass: 1.0,
}

const RELEASE_SNAP_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
}

const BLOAT_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 26,
  mass: 0.72,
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
  const outputRef = React.useRef<HTMLOutputElement>(null)
  const activeAnimRef = React.useRef<AnimationPlaybackControls | null>(null)
  const rafEmitRef = React.useRef<number | null>(null)
  const pendingEmitValRef = React.useRef<number | null>(null)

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
  const formatRef = React.useRef(format)
  formatRef.current = format

  const span = Math.max(1e-9, max - min)
  const valuePct = max > min ? clamp(((value - min) / span) * 100, 0, 100) : 0

  // Direct GPU MotionValues — zero React re-render stalls during drag
  const posPct = useMotionValue(valuePct)
  const rubberX = useMotionValue(0)
  const smoothRubberX = useSpring(rubberX, { stiffness: 440, damping: 30, mass: 0.55 })

  const rawVelocity = useVelocity(posPct)
  const smoothVelocity = useSpring(rawVelocity, { stiffness: 280, damping: 22, mass: 0.5 })

  const jellyScaleX = useTransform(smoothVelocity, (v) => {
    if (reduceMotion) return 1
    const speed = Math.min(1, Math.abs(v) / 280)
    return 1 + speed * 0.14
  })
  const jellyScaleY = useTransform(smoothVelocity, (v) => {
    if (reduceMotion) return 1
    const speed = Math.min(1, Math.abs(v) / 280)
    return 1 - speed * 0.09
  })

  const fillWidth = useTransform(posPct, (p) => `${clamp(p, 0, 100)}%`)
  const thumbX = useTransform([posPct, smoothRubberX], ([p, r]: number[]) => {
    return (clamp(p, 0, 100) / 100) * railWidth + r
  })

  const stopActiveAnim = React.useCallback(() => {
    if (activeAnimRef.current) {
      activeAnimRef.current.stop()
      activeAnimRef.current = null
    }
  }, [])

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

  // Keep hasFill reactive as droplet crosses 0%
  React.useEffect(() => {
    return posPct.on('change', (p) => {
      const nextFill = p > 0.5
      setHasFill((prev) => (prev === nextFill ? prev : nextFill))
    })
  }, [posPct])

  // Sync external/keyboard value changes cleanly without ever fighting active drags
  React.useEffect(() => {
    if (isDraggingRef.current) return
    const current = posPct.get()
    if (Math.abs(current - valuePct) < 0.1) {
      stopActiveAnim()
      posPct.set(valuePct)
      return
    }
    stopActiveAnim()
    if (reduceMotion) {
      posPct.set(valuePct)
      return
    }
    setGliding(true)
    activeAnimRef.current = animate(posPct, valuePct, TAP_GLIDE_SPRING)
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
    settleTimerRef.current = window.setTimeout(() => {
      setGliding(false)
    }, 460)
  }, [valuePct, posPct, reduceMotion, stopActiveAnim])

  const flushCommit = React.useCallback((nextVal: number) => {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
      commitTimerRef.current = null
    }
    if (!onCommitRef.current || lastCommittedRef.current === nextVal) return
    lastCommittedRef.current = nextVal
    onCommitRef.current(nextVal)
  }, [])

  const scheduleDebouncedCommit = React.useCallback((nextVal: number) => {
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
  }, [])

  // Coalesce React onChange emissions to max 1 per animation frame while updating <output> live
  const emitValueSmooth = React.useCallback(
    (snapped: number) => {
      latestValueRef.current = snapped
      if (outputRef.current) {
        outputRef.current.textContent = formatRef.current ? formatRef.current(snapped) : String(snapped)
      }
      pendingEmitValRef.current = snapped
      if (rafEmitRef.current === null) {
        rafEmitRef.current = window.requestAnimationFrame(() => {
          rafEmitRef.current = null
          const v = pendingEmitValRef.current
          if (v !== null) {
            pendingEmitValRef.current = null
            onChangeRef.current(v)
            scheduleDebouncedCommit(v)
          }
        })
      }
    },
    [scheduleDebouncedCommit]
  )

  const finishInteraction = React.useCallback(
    (shouldCommit: boolean) => {
      if (!isDraggingRef.current) return
      isDraggingRef.current = false
      pointerIdRef.current = null
      rubberX.set(0)

      if (rafEmitRef.current !== null) {
        window.cancelAnimationFrame(rafEmitRef.current)
        rafEmitRef.current = null
      }
      if (pendingEmitValRef.current !== null) {
        const pending = pendingEmitValRef.current
        pendingEmitValRef.current = null
        onChangeRef.current(pending)
      }

      const finalSnapped = latestValueRef.current
      const finalPct = max > min ? clamp(((finalSnapped - min) / span) * 100, 0, 100) : 0

      stopActiveAnim()
      if (!movedDuringDragRef.current && !reduceMotion) {
        setGliding(true)
        activeAnimRef.current = animate(posPct, finalPct, TAP_GLIDE_SPRING)
        if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
        settleTimerRef.current = window.setTimeout(() => {
          setGliding(false)
        }, 420)
      } else if (!reduceMotion) {
        activeAnimRef.current = animate(posPct, finalPct, RELEASE_SNAP_SPRING)
      } else {
        posPct.set(finalPct)
      }

      setDragging(false)
      if (shouldCommit) {
        flushCommit(finalSnapped)
      }
    },
    [flushCommit, max, min, posPct, reduceMotion, rubberX, span, stopActiveAnim]
  )

  // Window-level safety net so the droplet can NEVER get stuck if pointer leaves browser or loses focus
  React.useEffect(() => {
    if (!dragging) return
    const onWinUp = () => finishInteraction(true)
    const onWinCancel = () => finishInteraction(false)
    window.addEventListener('pointerup', onWinUp, { passive: true })
    window.addEventListener('pointercancel', onWinCancel, { passive: true })
    window.addEventListener('blur', onWinCancel, { passive: true })
    return () => {
      window.removeEventListener('pointerup', onWinUp)
      window.removeEventListener('pointercancel', onWinCancel)
      window.removeEventListener('blur', onWinCancel)
    }
  }, [dragging, finishInteraction])

  React.useEffect(() => {
    return () => {
      stopActiveAnim()
      if (rafEmitRef.current !== null) window.cancelAnimationFrame(rafEmitRef.current)
      if (commitTimerRef.current !== null) window.clearTimeout(commitTimerRef.current)
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current)
    }
  }, [stopActiveAnim])

  const clientXToMetrics = (clientX: number) => {
    const rail = railRef.current
    if (!rail) return { pct: valuePct, overshootPx: 0 }
    const rect = rail.getBoundingClientRect()
    const w = Math.max(1, rect.width)
    const dx = clientX - rect.left
    const pct = clamp((dx / w) * 100, 0, 100)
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
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* synthetic or unsupported capture */
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
    setGliding(false)
    stopActiveAnim()

    pointerIdRef.current = e.pointerId
    isDraggingRef.current = true
    movedDuringDragRef.current = false
    startClientXRef.current = e.clientX
    setDragging(true)
    inputRef.current?.focus({ preventScroll: true })

    const { pct, overshootPx } = clientXToMetrics(e.clientX)
    const snapped = snapToStep(min + (pct / 100) * span, min, max, step)
    rubberX.set(overshootPx)

    if (reduceMotion) {
      posPct.set(pct)
    } else {
      activeAnimRef.current = animate(posPct, pct, TAP_GLIDE_SPRING)
    }

    if (snapped !== latestValueRef.current) {
      emitValueSmooth(snapped)
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return
    if (pointerIdRef.current !== null && pointerIdRef.current !== e.pointerId) return
    if (Math.abs(e.clientX - startClientXRef.current) > 2) {
      movedDuringDragRef.current = true
    }

    // Immediately cancel any tap glide animation so it NEVER fights your cursor!
    stopActiveAnim()

    const { pct, overshootPx } = clientXToMetrics(e.clientX)
    posPct.set(pct)
    rubberX.set(overshootPx)

    const snapped = snapToStep(min + (pct / 100) * span, min, max, step)
    if (snapped !== latestValueRef.current) {
      emitValueSmooth(snapped)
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
        <output ref={outputRef} htmlFor={id} className="text-sm font-semibold tabular-nums text-[rgb(var(--accent-primary))]">
          {text}
        </output>
      </div>
      <div
        className="lg-range-control smart-range select-none touch-none cursor-pointer"
        data-dragging={isBloated || undefined}
        data-has-fill={hasFill || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => finishInteraction(true)}
        onPointerCancel={() => finishInteraction(false)}
      >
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
          <motion.span className="lg-range-fill" style={{ width: fillWidth }} />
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
