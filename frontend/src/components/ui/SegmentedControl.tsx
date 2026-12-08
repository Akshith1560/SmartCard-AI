'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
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
  wrap?: boolean
}
type Geometry = { x: number; y: number; width: number; height: number }
type Drag<T> = { pointer: number; startX: number; startY: number; offsetX: number; offsetY: number; target: T; moved: boolean }

/**
 * Apple HIG Segmented Control with continuous draggable spring lens and tight-width wrapping support.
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
  const [geometry, setGeometry] = React.useState<Geometry | null>(null)
  const [preview, setPreview] = React.useState<Geometry | null>(null)
  const [pressed, setPressed] = React.useState(false)
  const signature = options.map((o) => o.value + ':' + o.label).join('|')
  const measure = React.useCallback((key: T): Geometry | null => {
    const node = buttons.current.get(key)
    return node ? { x: node.offsetLeft, y: node.offsetTop, width: node.offsetWidth, height: node.offsetHeight } : null
  }, [])

  React.useLayoutEffect(() => {
    const root = track.current
    if (!root) return
    const update = () => setGeometry(measure(value))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(root)
    buttons.current.forEach((node) => observer.observe(node))
    const node = buttons.current.get(value)
    if (node) {
      const left = node.offsetLeft
      if (left < root.scrollLeft || left + node.offsetWidth > root.scrollLeft + root.clientWidth) {
        root.scrollTo({
          left: Math.max(0, left - (root.clientWidth - node.offsetWidth) / 2),
          behavior: reduceMotion ? 'auto' : 'smooth',
        })
      }
    }
    return () => observer.disconnect()
  }, [value, signature, measure, reduceMotion])

  const reset = () => {
    drag.current = null
    setPressed(false)
    setPreview(null)
  }
  const lens = preview ?? geometry

  return (
    <div
      ref={track}
      role="tablist"
      aria-label={ariaLabel}
      data-layout-id={layoutId}
      data-moving={pressed || undefined}
      className={cn(
        'segment-track smart-segment-track my-1 inline-flex max-w-full flex-wrap items-center gap-0.5 p-1.5 ring-1 ring-sky-400/35 dark:ring-sky-400/30 shadow-[0_0_24px_-4px_rgba(14,165,233,0.28)] dark:shadow-[0_0_26px_-4px_rgba(56,189,248,0.32)]',
        wrap ? 'rounded-[22px]' : 'sm:flex-nowrap sm:overflow-x-auto no-scrollbar rounded-[22px] sm:rounded-full',
        className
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
      {lens && (
        <motion.span
          aria-hidden="true"
          initial={false}
          className="smart-continuous-lens"
          animate={{ x: lens.x, y: lens.y, width: lens.width, height: lens.height, scaleY: reduceMotion ? 1 : pressed ? 1.15 : 1.03 }}
          transition={reduceMotion || preview ? { duration: 0 } : SPRING_SNAPPY}
        />
      )}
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
              setPressed(true)
              if (!selected || !track.current || !geometry) return
              const root = track.current
              const rect = root.getBoundingClientRect()
              const x = e.clientX - rect.left + root.scrollLeft
              const y = e.clientY - rect.top + root.scrollTop
              drag.current = { pointer: e.pointerId, startX: e.clientX, startY: e.clientY, offsetX: x - geometry.x, offsetY: y - geometry.y, target: opt.value, moved: false }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const d = drag.current,
                root = track.current
              if (!d || !root || d.pointer !== e.pointerId || !geometry) return
              if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4) return
              d.moved = true
              const rect = root.getBoundingClientRect()
              const x = e.clientX - rect.left + root.scrollLeft
              const y = e.clientY - rect.top + root.scrollTop
              const centerX = x - d.offsetX + geometry.width / 2
              const centerY = y - d.offsetY + geometry.height / 2
              let nearest = Infinity
              options.forEach((o) => {
                const g = measure(o.value)
                if (!g) return
                const distance = Math.hypot(centerX - (g.x + g.width / 2), centerY - (g.y + g.height / 2))
                if (distance < nearest) {
                  nearest = distance
                  d.target = o.value
                }
              })
              const target = measure(d.target) ?? geometry
              const width = Math.min(root.scrollWidth - 8, target.width + 10)
              setPreview({ x: Math.max(4, Math.min(root.scrollWidth - width - 4, centerX - width / 2)), y: target.y, width, height: target.height })
            }}
            onPointerUp={(e) => {
              const d = drag.current
              if (d?.pointer === e.pointerId && d.moved) {
                suppressClick.current = true
                const target = measure(d.target)
                if (target) setGeometry(target)
                if (d.target !== value) onChange(d.target)
              }
              reset()
            }}
            onPointerCancel={reset}
            onLostPointerCapture={reset}
            onPointerLeave={() => {
              if (!drag.current) setPressed(false)
            }}
            onClick={(e) => {
              if (suppressClick.current && e.detail !== 0) {
                suppressClick.current = false
                return
              }
              onChange(opt.value)
            }}
            className={cn(
              'segment-tab relative z-10 inline-flex min-w-0 items-center justify-center gap-1.5 font-medium rounded-full select-none focus-ring text-center leading-tight whitespace-normal sm:whitespace-nowrap cursor-pointer',
              size === 'sm' ? 'min-h-[36px] px-2.5 sm:px-3.5 text-[11px] sm:text-xs' : 'min-h-[38px] px-2.5 sm:px-3.5 text-xs sm:text-sm',
              selected ? 'text-[rgb(var(--text-primary))] font-semibold' : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
            )}
          >
            {opt.icon && (
              <span className="shrink-0" aria-hidden="true">
                {opt.icon}
              </span>
            )}
            <motion.span
              animate={{ scale: selected && !reduceMotion ? 1.07 : 1 }}
              transition={reduceMotion ? { duration: 0 } : SPRING_SNAPPY}
              className="inline-block origin-center"
            >
              {opt.label}
            </motion.span>
          </button>
        )
      })}
    </div>
  )
}
