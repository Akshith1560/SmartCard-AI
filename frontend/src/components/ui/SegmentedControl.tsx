'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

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
  wrap?: boolean
}

type Geometry = { x: number; y: number; width: number; height: number }
type Drag<T> = {
  pointer: number
  startX: number
  startY: number
  offsetX: number
  offsetY: number
  target: T
  moved: boolean
}

/**
 * Slow, steady, viscous Apple iOS 26 Liquid Glass spring physics:
 * Smooth glide with strict menu-bar border containment and zero blink.
 */
const LIQUID_GLIDE_SPRING = {
  type: 'spring' as const,
  stiffness: 155,
  damping: 26,
  mass: 1.08,
}

const LIQUID_BLOAT_SPRING = {
  type: 'spring' as const,
  stiffness: 220,
  damping: 25,
  mass: 0.9,
}

/**
 * Apple HIG Liquid Glass Segmented Control:
 * - Centered symmetrically across every webpage (`flex justify-center`).
 * - Bubble stays strictly contained within the menu bar track border (never spills
 *   past left/right/top/bottom edges during drag or glide), swelling concentrically
 *   within the track's 4px inner inset (`bloat = 2px`).
 * - Center-anchored optical magnification keeps passing letters sub-pixel aligned.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  className,
  ariaLabel = 'Segmented options',
  wrap = false,
}: SegmentedControlProps<T>) {
  const reduceMotion = useReducedMotion()
  const track = React.useRef<HTMLDivElement>(null)
  const buttons = React.useRef(new Map<T, HTMLButtonElement>())
  const drag = React.useRef<Drag<T> | null>(null)
  const suppressClick = React.useRef(false)
  const prevValue = React.useRef<T>(value)
  const settleTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  const [geometry, setGeometry] = React.useState<Geometry | null>(null)
  const [preview, setPreview] = React.useState<Geometry | null>(null)
  const [draggingSelected, setDraggingSelected] = React.useState(false)
  const [gliding, setGliding] = React.useState(false)
  const [trackSize, setTrackSize] = React.useState<{ width: number; height: number }>({ width: 0, height: 0 })

  const signature = options.map((o) => o.value + ':' + o.label).join('|')

  const measure = React.useCallback((key: T): Geometry | null => {
    const node = buttons.current.get(key)
    return node
      ? { x: node.offsetLeft, y: node.offsetTop, width: node.offsetWidth, height: node.offsetHeight }
      : null
  }, [])

  const triggerGlide = React.useCallback(() => {
    if (reduceMotion) return
    setGliding(true)
    if (settleTimer.current) clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => {
      setGliding(false)
      settleTimer.current = null
    }, 500)
  }, [reduceMotion])

  React.useLayoutEffect(() => {
    const root = track.current
    if (!root) return
    const update = () => {
      setGeometry(measure(value))
      setTrackSize({ width: root.scrollWidth, height: root.scrollHeight })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(root)
    buttons.current.forEach((node) => observer.observe(node))
    const node = buttons.current.get(value)
    if (node && !wrap && root.scrollWidth > root.clientWidth + 2) {
      const left = node.offsetLeft
      if (left < root.scrollLeft || left + node.offsetWidth > root.scrollLeft + root.clientWidth) {
        root.scrollTo({
          left: Math.max(0, left - (root.clientWidth - node.offsetWidth) / 2),
          behavior: reduceMotion ? 'auto' : 'smooth',
        })
      }
    }
    return () => observer.disconnect()
  }, [value, signature, measure, reduceMotion, wrap])

  React.useEffect(() => {
    if (prevValue.current !== value) {
      prevValue.current = value
      triggerGlide()
    }
  }, [value, triggerGlide])

  React.useEffect(() => {
    return () => {
      if (settleTimer.current) clearTimeout(settleTimer.current)
    }
  }, [])

  const resetDrag = () => {
    drag.current = null
    setDraggingSelected(false)
    setPreview(null)
  }

  const lens = preview ?? geometry
  const isBloated = !reduceMotion && (draggingSelected || gliding || Boolean(preview))
  const needsScroll = !wrap && trackSize.width > 0 && track.current ? track.current.scrollWidth > track.current.clientWidth + 2 : false

  // Concentric 2px bloat strictly inside the track's 4px (p-1) padding so the bubble
  // NEVER spills outside the menu bar border on any edge.
  const bloatX = isBloated ? 2 : 0
  const bloatY = isBloated ? 2 : 0
  const maxTrackW = trackSize.width || (lens ? lens.x + lens.width + 4 : 0)
  const lensW = lens ? Math.min(lens.width + bloatX * 2, Math.max(lens.width, maxTrackW - 4)) : 0
  const lensH = lens ? lens.height + bloatY * 2 : 0
  const lensX = lens
    ? Math.max(2, Math.min(Math.max(2, maxTrackW - lensW - 2), lens.x - bloatX))
    : 0
  const lensY = lens ? Math.max(2, lens.y - bloatY) : 0

  const tabPadding = size === 'sm' ? 'min-h-[36px] px-3.5 text-xs' : 'min-h-[40px] px-4 text-sm'

  return (
    <div
      className={cn(
        'flex max-w-full py-1.5 px-1',
        needsScroll ? 'overflow-x-auto no-scrollbar justify-start sm:justify-center' : 'justify-center overflow-visible',
        className
      )}
    >
      <div
        ref={track}
        role="tablist"
        aria-label={ariaLabel}
        data-layout-id={layoutId}
        data-moving={isBloated || undefined}
        className={cn(
          'segment-track smart-segment-track relative inline-flex max-w-full items-center gap-0.5 rounded-full p-1 overflow-hidden',
          wrap ? 'flex-wrap rounded-[24px]' : 'flex-nowrap'
        )}
        onKeyDown={(e) => {
          if (!options.length) return
          const i = options.findIndex((o) => o.value === value)
          let n = -1
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % options.length
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + options.length) % options.length
          else if (e.key === 'Home') n = 0
          else if (e.key === 'End') n = options.length - 1
          if (n >= 0) {
            e.preventDefault()
            onChange(options[n].value)
            buttons.current.get(options[n].value)?.focus()
          }
        }}
      >
        {/* Base Track Layer: interactive tab buttons */}
        {options.map((opt) => {
          const selected = opt.value === value
          return (
            <button
              key={opt.value}
              role="tab"
              type="button"
              aria-selected={selected}
              ref={(node) => {
                if (node) buttons.current.set(opt.value, node)
                else buttons.current.delete(opt.value)
              }}
              tabIndex={selected ? 0 : -1}
              data-segment-value={opt.value}
              onPointerDown={(e) => {
                suppressClick.current = false
                if (e.button !== 0) return
                if (!selected || !track.current || !geometry) return
                setDraggingSelected(true)
                const root = track.current
                const rect = root.getBoundingClientRect()
                const x = e.clientX - rect.left + root.scrollLeft
                const y = e.clientY - rect.top + root.scrollTop
                drag.current = {
                  pointer: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  offsetX: x - geometry.x,
                  offsetY: y - geometry.y,
                  target: opt.value,
                  moved: false,
                }
                try {
                  e.currentTarget.setPointerCapture(e.pointerId)
                } catch {
                  /* ignore unsupported pointer capture */
                }
              }}
              onPointerMove={(e) => {
                const d = drag.current
                const root = track.current
                if (!d || !root || d.pointer !== e.pointerId || !geometry) return
                if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4) return
                d.moved = true
                const rect = root.getBoundingClientRect()
                const x = e.clientX - rect.left + root.scrollLeft
                const y = e.clientY - rect.top + root.scrollTop
                const cx = x - d.offsetX + geometry.width / 2
                const cy = y - d.offsetY + geometry.height / 2
                let nearest = Infinity
                options.forEach((o) => {
                  const g = measure(o.value)
                  if (!g) return
                  const dist = Math.hypot(cx - (g.x + g.width / 2), cy - (g.y + g.height / 2))
                  if (dist < nearest) {
                    nearest = dist
                    d.target = o.value
                  }
                })
                const target = measure(d.target) ?? geometry
                // Strictly clamped inside the menu bar's 4px inner border on every side
                const clampedX = Math.max(4, Math.min(root.scrollWidth - target.width - 4, cx - target.width / 2))
                const clampedY = wrap
                  ? Math.max(4, Math.min(root.scrollHeight - target.height - 4, cy - target.height / 2))
                  : target.y
                setPreview({ x: clampedX, y: clampedY, width: target.width, height: target.height })
              }}
              onPointerUp={(e) => {
                const d = drag.current
                if (d?.pointer === e.pointerId && d.moved) {
                  suppressClick.current = true
                  const target = measure(d.target)
                  if (target) setGeometry(target)
                  if (d.target !== value) onChange(d.target)
                }
                resetDrag()
              }}
              onPointerCancel={resetDrag}
              onLostPointerCapture={resetDrag}
              onClick={(e) => {
                if (suppressClick.current && e.detail !== 0) {
                  suppressClick.current = false
                  return
                }
                if (opt.value !== value) {
                  triggerGlide()
                  onChange(opt.value)
                }
              }}
              className={cn(
                'segment-tab relative z-10 inline-flex shrink-0 items-center justify-center gap-1.5 font-medium rounded-full select-none focus-ring text-center leading-tight whitespace-nowrap cursor-pointer transition-colors duration-200',
                tabPadding,
                'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
              )}
            >
              {opt.icon && (
                <span className="shrink-0" aria-hidden="true">
                  {opt.icon}
                </span>
              )}
              <span>{opt.label}</span>
            </button>
          )
        })}

        {/* Floating Apple iOS 26 Liquid Glass Magnifying Lens Bubble (strictly bounded inside track) */}
        {lens && (
          <motion.div
            aria-hidden="true"
            initial={false}
            className="smart-continuous-lens pointer-events-none overflow-hidden"
            animate={{
              x: lensX,
              y: lensY,
              width: lensW,
              height: lensH,
            }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : preview
                  ? {
                      x: { duration: 0 },
                      y: { duration: 0 },
                      width: LIQUID_BLOAT_SPRING,
                      height: LIQUID_BLOAT_SPRING,
                    }
                  : {
                      x: LIQUID_GLIDE_SPRING,
                      y: LIQUID_GLIDE_SPRING,
                      width: LIQUID_GLIDE_SPRING,
                      height: LIQUID_BLOAT_SPRING,
                    }
            }
          >
            {/* Center-anchored optical magnifier: scales strictly around the live bubble center */}
            <motion.div
              className="w-full h-full"
              style={{ transformOrigin: 'center center' }}
              animate={{ scale: isBloated ? 1.07 : 1 }}
              transition={reduceMotion ? { duration: 0 } : LIQUID_BLOAT_SPRING}
            >
              {/* Inverse-translated mirror layer clipped strictly inside the glass bubble */}
              <motion.div
                className={cn(
                  'pointer-events-none inline-flex items-center gap-0.5 p-1',
                  wrap ? 'flex-wrap' : 'flex-nowrap'
                )}
                style={{
                  width: trackSize.width || 'max-content',
                  height: trackSize.height || '100%',
                }}
                animate={{
                  x: -lensX,
                  y: -lensY,
                }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : preview
                      ? { x: { duration: 0 }, y: { duration: 0 } }
                      : { x: LIQUID_GLIDE_SPRING, y: LIQUID_GLIDE_SPRING }
                }
              >
                {options.map((opt) => (
                  <span
                    key={opt.value}
                    className={cn(
                      'inline-flex shrink-0 items-center justify-center gap-1.5 font-medium rounded-full text-center leading-tight whitespace-nowrap text-[rgb(var(--text-primary))]',
                      tabPadding
                    )}
                  >
                    {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                    <span>{opt.label}</span>
                  </span>
                ))}
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
