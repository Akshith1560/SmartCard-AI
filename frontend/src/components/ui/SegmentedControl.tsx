'use client'

import React from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { SPRING_SNAPPY } from '@/lib/motion'
import { LiquidSurface } from '@/components/ui/LiquidSurface'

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

/**
 * Apple HIG Segmented Control with shared-layout spring pill slider.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  size = 'md',
  className,
  ariaLabel = 'Segmented options',
}: SegmentedControlProps<T>) {
  const reduceMotion = useReducedMotion()
  const autoId = React.useId()
  const indicatorId = (layoutId || 'seg') + '-' + autoId
  const [pressed, setPressed] = React.useState<T | null>(null)
  const [moving, setMoving] = React.useState(false)
  const [dragPreview, setDragPreview] = React.useState<T | null>(null)
  const drag = React.useRef<{ pointer: number; x: number; target: T; moved: boolean } | null>(null)
  const suppressClick = React.useRef(false)
  const cancelDrag = () => { drag.current = null; setPressed(null); setDragPreview(null) }

  const selectedRef = React.useRef<HTMLButtonElement | null>(null)
  React.useEffect(() => {
    const node = selectedRef.current
    if (!node) return
    const track = node.parentElement
    if (!track) return
    const left = node.offsetLeft
    const right = left + node.offsetWidth
    if (left < track.scrollLeft || right > track.scrollLeft + track.clientWidth) {
      track.scrollTo({ left: Math.max(0, left - (track.clientWidth - node.offsetWidth) / 2), behavior: reduceMotion ? 'auto' : 'smooth' })
    }
  }, [value, reduceMotion])

  return (
    <LiquidSurface
      size="compact"
      fluid
      role="tablist"
      data-moving={(moving || dragPreview !== null) || undefined}
      onPointerCancel={cancelDrag}
      aria-label={ariaLabel}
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
          ;(e.currentTarget.querySelectorAll('[role=tab]')[n] as HTMLElement | undefined)?.focus()
        }
      }}
      className={cn(
        'segment-track inline-flex max-w-full items-center gap-0.5 rounded-full p-1 overflow-x-auto no-scrollbar',
        className
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value
        const lensSelected = opt.value === (dragPreview ?? value)
        return (
          <button
            key={opt.value}
            role="tab"
            type="button"
            ref={selected ? selectedRef : undefined}
            aria-selected={selected}
            data-pressed={pressed === opt.value || undefined}
            data-segment-value={opt.value}
            onPointerDown={(e) => {
              suppressClick.current = false
              setPressed(opt.value)
              if (!selected || e.button !== 0) return
              drag.current = { pointer: e.pointerId, x: e.clientX, target: opt.value, moved: false }
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={(e) => {
              const d = drag.current
              if (!d || d.pointer !== e.pointerId) return
              if (!d.moved && Math.abs(e.clientX - d.x) < 6) return
              d.moved = true
              const node = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>('[data-segment-value]')
              const next = options.find(o => o.value === node?.dataset.segmentValue)
              if (node && e.currentTarget.parentElement?.contains(node) && next) d.target = next.value
              setDragPreview(d.target)
            }}
            onPointerUp={(e) => {
              const d = drag.current
              if (d && d.pointer === e.pointerId && d.moved) {
                suppressClick.current = true
                if (d.target !== value) onChange(d.target)
              }
              cancelDrag()
            }}
            onLostPointerCapture={cancelDrag}
            onPointerLeave={() => { if (!drag.current) setPressed(null) }}
            onBlur={() => setPressed(null)}
            tabIndex={selected ? 0 : -1}
            onClick={(e) => { if (suppressClick.current && e.detail !== 0) { suppressClick.current = false; return }; onChange(opt.value) }}
            className={cn(
              'segment-tab relative inline-flex items-center justify-center gap-1.5 font-medium rounded-full shrink-0 transition-colors select-none focus-ring whitespace-nowrap cursor-pointer',
              size === 'sm' ? 'min-h-[36px] px-3.5 text-xs' : 'min-h-[38px] px-3.5 text-xs sm:text-sm',
              selected
                ? 'text-[rgb(var(--text-primary))] font-semibold'
                : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
            )}
          >
            {lensSelected && (
              <motion.span
                layoutId={indicatorId}
                transition={reduceMotion ? { duration: 0 } : SPRING_SNAPPY}
                onLayoutAnimationStart={() => setMoving(true)}
                onLayoutAnimationComplete={() => setMoving(false)}
                className="absolute inset-0 z-0 rounded-full liquid-segment-indicator smart-segment-lens"
              />
            )}
            {opt.icon && <span className="relative z-10 shrink-0">{opt.icon}</span>}
            <span className="relative z-10">{opt.label}</span>
          </button>
        )
      })}
    </LiquidSurface>
  )
}
