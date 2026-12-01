'use client'

import React, { useCallback, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

type LiquidSurfaceProps = React.HTMLAttributes<HTMLElement> & {
  as?: React.ElementType
  type?: 'button' | 'submit' | 'reset'
  size?: 'compact' | 'regular' | 'large'
  fluid?: boolean
}

function colorLuminance(color: string) {
  const match = color.match(/rgba?\(([^)]+)\)/i)
  if (!match) return null
  const values = match[1].split(/[\s,\/]+/).filter(Boolean).map((value) => {
    const number = Number.parseFloat(value)
    return value.endsWith('%') ? number * 2.55 : number
  })
  if (values.length < 3 || (values[3] ?? 1) < 0.06) return null
  const linear = values.slice(0, 3).map((channel) => {
    const sRGB = Math.max(0, Math.min(1, channel / 255))
    return sRGB <= 0.04045 ? sRGB / 12.92 : ((sRGB + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

function sampleEnvironment(surface: HTMLElement, x: number, y: number) {
  const underlay = document.elementsFromPoint(x, y).find((element) =>
    element instanceof HTMLElement &&
    !surface.contains(element) &&
    !element.closest('[data-liquid-surface]') &&
    !element.closest('[data-liquid-definitions]')
  ) as HTMLElement | undefined

  let current = underlay
  let luminance: number | null = null
  let colorStops = 0
  while (current && current !== document.documentElement && luminance === null) {
    const style = window.getComputedStyle(current)
    const backgroundColors: string[] = []
    const colorPattern = /rgba?\([^)]+\)/gi
    let colorMatch: RegExpExecArray | null
    while ((colorMatch = colorPattern.exec(style.backgroundImage)) !== null) backgroundColors.push(colorMatch[0])
    colorStops = Math.max(colorStops, backgroundColors.length)
    const candidates = [...backgroundColors, style.backgroundColor]
    for (const color of candidates) {
      const value = colorLuminance(color)
      if (value !== null) {
        luminance = value
        break
      }
    }
    current = current.parentElement ?? undefined
  }

  return { luminance: luminance ?? 0.52, busy: colorStops > 3 || (underlay?.textContent?.trim().length ?? 0) > 1400 }
}

/**
 * Shared adaptive material for navigation and controls. The browser samples the
 * CSS colors beneath the surface (not raw screen pixels), then changes its tint,
 * edge contrast and light response without adding React renders per pointer move.
 */
export const LiquidSurface = React.forwardRef<HTMLElement, LiquidSurfaceProps>(function LiquidSurface({
  as = 'div',
  size = 'regular',
  fluid = false,
  className,
  children,
  onPointerEnter,
  onPointerLeave,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  ...props
}: LiquidSurfaceProps, forwardedRef: React.ForwardedRef<HTMLElement>) {
  const surfaceRef = useRef<HTMLElement | null>(null)
  const frameRef = useRef<number | null>(null)
  const Surface = as as React.ElementType

  const updateSurface = useCallback((x: number, y: number) => {
    const surface = surfaceRef.current
    if (!surface) return
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      const rect = surface.getBoundingClientRect()
      const localX = Math.max(0, Math.min(100, ((x - rect.left) / Math.max(rect.width, 1)) * 100))
      const localY = Math.max(0, Math.min(100, ((y - rect.top) / Math.max(rect.height, 1)) * 100))
      const environment = sampleEnvironment(surface, x, y)
      surface.style.setProperty('--lg-pointer-x', `${localX.toFixed(1)}%`)
      surface.style.setProperty('--lg-pointer-y', `${localY.toFixed(1)}%`)
      surface.style.setProperty('--lg-environment-luma', environment.luminance.toFixed(3))
      surface.style.setProperty('--lg-scroll-lift', `${Math.min(12, Math.round(window.scrollY / 24))}px`)
      surface.dataset.environment = environment.luminance > 0.56 ? 'bright' : 'dim'
      surface.dataset.underlay = environment.busy ? 'busy' : 'quiet'
      frameRef.current = null
    })
  }, [])

  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    const sampleCenter = () => {
      const rect = surface.getBoundingClientRect()
      updateSurface(rect.left + rect.width / 2, rect.top + rect.height / 2)
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(sampleCenter)
    const themeObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(sampleCenter)
    observer?.observe(surface)
    themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    window.addEventListener('scroll', sampleCenter, { passive: true, capture: true })
    window.addEventListener('resize', sampleCenter, { passive: true })
    window.addEventListener('liquid-surface-resample', sampleCenter)
    sampleCenter()
    return () => {
      observer?.disconnect()
      themeObserver?.disconnect()
      window.removeEventListener('scroll', sampleCenter, true)
      window.removeEventListener('resize', sampleCenter)
      window.removeEventListener('liquid-surface-resample', sampleCenter)
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    }
  }, [updateSurface])

  return (
    <Surface
      {...props}
      ref={(node: HTMLElement | null) => {
        surfaceRef.current = node
        if (typeof forwardedRef === 'function') forwardedRef(node)
        else if (forwardedRef) forwardedRef.current = node
      }}
      data-liquid-surface=""
      data-size={size}
      data-fluid={fluid ? 'true' : undefined}
      className={cn('liquid-surface', className)}
      onPointerEnter={(event: React.PointerEvent<HTMLElement>) => {
        event.currentTarget.dataset.engaged = 'true'
        updateSurface(event.clientX, event.clientY)
        onPointerEnter?.(event)
      }}
      onPointerLeave={(event: React.PointerEvent<HTMLElement>) => {
        delete event.currentTarget.dataset.engaged
        delete event.currentTarget.dataset.pressed
        onPointerLeave?.(event)
      }}
      onPointerMove={(event: React.PointerEvent<HTMLElement>) => {
        updateSurface(event.clientX, event.clientY)
        onPointerMove?.(event)
      }}
      onPointerDown={(event: React.PointerEvent<HTMLElement>) => {
        event.currentTarget.dataset.pressed = 'true'
        onPointerDown?.(event)
      }}
      onPointerUp={(event: React.PointerEvent<HTMLElement>) => {
        delete event.currentTarget.dataset.pressed
        onPointerUp?.(event)
      }}
    >
      {children}
    </Surface>
  )
})

export function LiquidGlassDefinitions() {
  return (
    <svg
      data-liquid-definitions=""
      aria-hidden="true"
      focusable="false"
      className="liquid-filter-definitions"
    >
      <defs>
        <filter id="sc-liquid-lens-subtle" x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.026" numOctaves="1" seed="13" result="ripple" />
          <feDisplacementMap in="SourceGraphic" in2="ripple" scale="4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="sc-liquid-lens" x="-8%" y="-8%" width="116%" height="116%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.014 0.021" numOctaves="1" seed="7" result="ripple" />
          <feGaussianBlur in="ripple" stdDeviation="0.8" result="soft-ripple" />
          <feDisplacementMap in="SourceGraphic" in2="soft-ripple" scale="8" xChannelSelector="R" yChannelSelector="G" result="bent" />
          <feSpecularLighting in="soft-ripple" surfaceScale="1.4" specularConstant="0.14" specularExponent="22" lightingColor="#ffffff" result="glint">
            <feDistantLight azimuth="225" elevation="52" />
          </feSpecularLighting>
          <feComposite in="glint" in2="bent" operator="arithmetic" k1="0" k2="0.12" k3="1" k4="0" result="lit" />
          <feBlend in="bent" in2="lit" mode="screen" />
        </filter>
        <filter id="sc-liquid-lens-active" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="1" seed="19" result="ripple" />
          <feDisplacementMap in="SourceGraphic" in2="ripple" scale="13" xChannelSelector="R" yChannelSelector="G" result="bent" />
          <feSpecularLighting in="ripple" surfaceScale="2" specularConstant="0.22" specularExponent="26" lightingColor="#ffffff" result="glint">
            <feDistantLight azimuth="225" elevation="58" />
          </feSpecularLighting>
          <feComposite in="glint" in2="bent" operator="arithmetic" k1="0" k2="0.16" k3="1" k4="0" result="lit" />
          <feBlend in="bent" in2="lit" mode="screen" />
        </filter>
      </defs>
    </svg>
  )
}
