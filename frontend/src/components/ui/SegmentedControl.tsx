'use client'

import React from 'react'
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion'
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
type Geometry = { x: number; width: number }
type Drag<T> = { pointer: number; start: number; x: number; geometries: [T, Geometry][]; target: T; moved: boolean }

export function SegmentedControl<T extends string>({
  options, value, onChange, layoutId, size = 'md', className,
  ariaLabel = 'Segmented options',
}: SegmentedControlProps<T>) {
  const reduceMotion = useReducedMotion()
  const track = React.useRef<HTMLDivElement>(null)
  const buttons = React.useRef(new Map<T, HTMLButtonElement>())
  const drag = React.useRef<Drag<T> | null>(null)
  const suppressClick = React.useRef(false)
  const [geometry, setGeometry] = React.useState<Geometry | null>(null)
  const lensX = useMotionValue(0)
  const lensWidth = useMotionValue(0)
  const [pressed, setPressed] = React.useState(false)
  const signature = options.map(o => o.value + ':' + o.label).join('|')
  const measure = React.useCallback((key: T): Geometry | null => {
    const node = buttons.current.get(key)
    return node ? { x: node.offsetLeft, width: node.offsetWidth } : null
  }, [])

  React.useLayoutEffect(() => {
    const root = track.current
    if (!root) return
    const update = () => setGeometry(measure(value))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(root)
    buttons.current.forEach(node => observer.observe(node))
    const node = buttons.current.get(value)
    if (node) {
      const left = node.offsetLeft
      if (left < root.scrollLeft || left + node.offsetWidth > root.scrollLeft + root.clientWidth) {
        root.scrollTo({ left: Math.max(0, left - (root.clientWidth - node.offsetWidth) / 2), behavior: reduceMotion ? 'auto' : 'smooth' })
      }
    }
    return () => observer.disconnect()
  }, [value, signature, measure, reduceMotion])

  React.useLayoutEffect(() => {
    if (!geometry || pressed) return
    if (!lensWidth.get() || reduceMotion) {
      lensX.set(geometry.x)
      lensWidth.set(geometry.width)
      return
    }
    const x = animate(lensX, geometry.x, { ...SPRING_SNAPPY, type: 'spring' })
    const width = animate(lensWidth, geometry.width, { ...SPRING_SNAPPY, type: 'spring' })
    return () => { x.stop(); width.stop() }
  }, [geometry, pressed, reduceMotion, lensX, lensWidth])

  const reset = () => { drag.current = null; setPressed(false) }

  return (
    <div ref={track} role="tablist" aria-label={ariaLabel}
      data-layout-id={layoutId} data-moving={pressed || undefined}
      className={cn('segment-track smart-segment-track inline-flex max-w-full items-center gap-0.5 rounded-full p-1 overflow-x-auto no-scrollbar', className)}
      onKeyDown={e => {
        if (!options.length) return
        const i = options.findIndex(o => o.value === value)
        let n = -1
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % options.length
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + options.length) % options.length
        else if (e.key === 'Home') n = 0
        else if (e.key === 'End') n = options.length - 1
        if (n >= 0) { e.preventDefault(); onChange(options[n].value); buttons.current.get(options[n].value)?.focus() }
      }}>
      {geometry && <motion.span aria-hidden="true" initial={false}
        className="smart-continuous-lens"
        style={{ x: lensX, width: lensWidth }}
        animate={{ scaleY: pressed && !reduceMotion ? 1.38 : 1, scaleX: pressed && !reduceMotion ? 1.06 : 1 }}
        transition={reduceMotion ? { duration: 0 } : SPRING_SNAPPY}
      />}
      {options.map(opt => {
        const selected = opt.value === value
        return (
          <button key={opt.value} role="tab" type="button" aria-selected={selected}
            ref={node => { if (node) buttons.current.set(opt.value, node); else buttons.current.delete(opt.value) }}
            tabIndex={selected ? 0 : -1} data-segment-value={opt.value}
            onPointerDown={e => {
              suppressClick.current = false
              if (e.button !== 0) return
              setPressed(true)
              if (!selected || !track.current || !geometry) return
              const geometries: [T, Geometry][] = []
              options.forEach(option => {
                const bounds = measure(option.value)
                if (bounds) geometries.push([option.value, bounds])
              })
              drag.current = { pointer: e.pointerId, start: e.clientX, x: lensX.get(), geometries, target: opt.value, moved: false }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={e => {
              const d = drag.current, root = track.current
              if (!d || !root || d.pointer !== e.pointerId || !geometry) return
              if (!d.moved && Math.abs(e.clientX - d.start) < 4) return
              d.moved = true
              const center = d.x + e.clientX - d.start + geometry.width / 2
              let nearest = Infinity
              d.geometries.forEach(([key, g]) => {
                const distance = Math.abs(center - g.x - g.width / 2)
                if (distance < nearest) { nearest = distance; d.target = key }
              })
              const target = measure(d.target) ?? geometry
              const width = Math.min(root.scrollWidth - 8, target.width + 10)
              lensX.set(Math.max(4, Math.min(root.scrollWidth - width - 4, center - width / 2)))
              lensWidth.set(width)
            }}
            onPointerUp={e => {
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
            onPointerLeave={() => { if (!drag.current) setPressed(false) }}
            onClick={e => {
              if (suppressClick.current && e.detail !== 0) { suppressClick.current = false; return }
              onChange(opt.value)
            }}
            className={cn('segment-tab relative z-10 inline-flex items-center justify-center gap-1.5 font-medium rounded-full shrink-0 select-none focus-ring whitespace-nowrap cursor-pointer',
              size === 'sm' ? 'min-h-[36px] px-3.5 text-xs' : 'min-h-[38px] px-3.5 text-xs sm:text-sm',
              selected ? 'text-[rgb(var(--text-primary))] font-semibold' : 'text-[rgb(var(--text-secondary))]')}>
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}
