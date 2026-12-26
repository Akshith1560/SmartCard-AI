'use client'

import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { bindTiltStudioLight, releaseStudioLight, trackStudioLight } from '@/lib/studioLight'
import {
  LIQUID_SURFACE_RESAMPLE_EVENT,
  type OpticalMode,
  computeLensBevelGeometry,
  detectConstrainedGlassDevice,
  detectCurrentOpticalMode,
} from '@/lib/liquidGlass'

// ============================================================================
// Singleton OpticalMode Context (replaces per-surface global observers)
// ============================================================================
interface OpticalContextValue {
  opticalMode: OpticalMode
  isConstrained: boolean
  scrolled: boolean
}

const OpticalModeContext = createContext<OpticalContextValue | null>(null)

export function OpticalModeProvider({ children }: { children: React.ReactNode }) {
  const [opticalMode, setOpticalMode] = useState<OpticalMode>('frosted')
  const [isConstrained, setIsConstrained] = useState(true)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const transparency = window.matchMedia('(prefers-reduced-transparency: reduce)')
    const contrast = window.matchMedia('(prefers-contrast: more)')
    const forcedColors = window.matchMedia('(forced-colors: active)')
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pointerCoarse = window.matchMedia('(pointer: coarse)')

    let raf = 0
    const sync = () => {
      if (raf) window.cancelAnimationFrame(raf)
      raf = window.requestAnimationFrame(() => {
        raf = 0
        setOpticalMode(detectCurrentOpticalMode())
        setIsConstrained(detectConstrainedGlassDevice())
      })
    }

    const preferenceObserver =
      typeof window.MutationObserver === 'function' ? new MutationObserver(sync) : null
    preferenceObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-render-tier'],
    })

    // Single passive scroll threshold watcher for all adaptiveScroll surfaces
    let scrollTicking = false
    const onScroll = () => {
      if (scrollTicking) return
      scrollTicking = true
      window.requestAnimationFrame(() => {
        scrollTicking = false
        const next = window.scrollY > 24
        setScrolled((prev) => (prev === next ? prev : next))
      })
    }

    transparency.addEventListener('change', sync)
    contrast.addEventListener('change', sync)
    forcedColors.addEventListener('change', sync)
    reducedMotion.addEventListener('change', sync)
    pointerCoarse.addEventListener('change', sync)
    window.addEventListener(LIQUID_SURFACE_RESAMPLE_EVENT, sync)
    window.addEventListener('scroll', onScroll, { passive: true })

    sync()
    onScroll()

    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      preferenceObserver?.disconnect()
      transparency.removeEventListener('change', sync)
      contrast.removeEventListener('change', sync)
      forcedColors.removeEventListener('change', sync)
      reducedMotion.removeEventListener('change', sync)
      pointerCoarse.removeEventListener('change', sync)
      window.removeEventListener(LIQUID_SURFACE_RESAMPLE_EVENT, sync)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return (
    <OpticalModeContext.Provider value={{ opticalMode, isConstrained, scrolled }}>
      {children}
    </OpticalModeContext.Provider>
  )
}

export function useOpticalMode(): OpticalContextValue {
  const ctx = useContext(OpticalModeContext)
  if (ctx) return ctx
  // Safe fallback if rendered in isolated unit tests outside Providers
  return {
    opticalMode: typeof window === 'undefined' ? 'frosted' : detectCurrentOpticalMode(),
    isConstrained: typeof window === 'undefined' ? true : detectConstrainedGlassDevice(),
    scrolled: false,
  }
}

// ============================================================================
// LiquidSurface Component
// ============================================================================
type LiquidSurfaceProps = React.HTMLAttributes<HTMLElement> & {
  as?: React.ElementType
  type?: 'button' | 'submit' | 'reset'
  size?: 'compact' | 'regular' | 'large'
  fluid?: boolean
  /** Deepens shadow & contrast automatically when page content scrolls behind floating navigation glass. */
  adaptiveScroll?: boolean
  /** Enables subtle DeviceOrientation specular rim shift (desktop/high-tier only; disabled on mobile for 120fps). */
  tiltLight?: boolean
  /** Passed through when `as` is a framer-motion component, so the surface can morph between sizes. */
  layout?: boolean | 'position' | 'size'
  transition?: object
}

const lensCache = new Map<string, string>()
const MAX_LENS_CACHE = 32

function makeLensMap(width: number, height: number, rawRadius: string | number): string {
  const geom = computeLensBevelGeometry(width, height, rawRadius)
  if (!geom) return ''
  const key = [geom.width, geom.height, Math.round(geom.radius * 10) / 10].join(':')
  const cached = lensCache.get(key)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = geom.canvasWidth
  canvas.height = geom.canvasHeight
  const context = canvas.getContext('2d')
  if (!context) return ''

  const pixels = context.createImageData(canvas.width, canvas.height)
  const { bevel, radius: corner, resolution } = geom
  for (let iy = 0; iy < canvas.height; iy++) {
    for (let ix = 0; ix < canvas.width; ix++) {
      const x = (ix + 0.5) / resolution - geom.width / 2
      const y = (iy + 0.5) / resolution - geom.height / 2
      const dx = Math.abs(x) - geom.width / 2 + corner
      const dy = Math.abs(y) - geom.height / 2 + corner
      const nx = Math.max(dx, 0)
      const ny = Math.max(dy, 0)
      const length = Math.hypot(nx, ny)
      const depth = corner - length - Math.min(Math.max(dx, dy), 0)
      const bend = Math.max(0, 1 - Math.max(0, depth) / bevel) ** 2
      const i = (iy * canvas.width + ix) * 4
      pixels.data[i] = 128 - 126 * bend * Math.sign(x) * (length ? nx / length : Number(dx > dy))
      pixels.data[i + 1] = 128 - 126 * bend * Math.sign(y) * (length ? ny / length : Number(dy >= dx))
      pixels.data[i + 2] = 128
      pixels.data[i + 3] = 255
    }
  }
  context.putImageData(pixels, 0, 0)
  const map = canvas.toDataURL()
  if (lensCache.size >= MAX_LENS_CACHE) {
    const oldest = lensCache.keys().next().value
    if (oldest !== undefined) lensCache.delete(oldest)
  }
  lensCache.set(key, map)
  return map
}

function LensDefinition({ id, map, strength }: { id: string; map: string; strength: number }) {
  if (!map) return null
  return (
    <svg data-liquid-definitions="" aria-hidden="true" focusable="false" className="liquid-filter-definitions">
      <defs>
        <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feImage href={map} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="normals" />
          <feDisplacementMap in="SourceGraphic" in2="normals" scale={strength} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  )
}

export const LiquidSurface = React.forwardRef<HTMLElement, LiquidSurfaceProps>(function LiquidSurface({
  as: Surface = 'div',
  size = 'regular',
  fluid,
  adaptiveScroll = false,
  tiltLight = false,
  className,
  children,
  style,
  onPointerMove,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  ...props
}, forwardedRef) {
  const ref = useRef<HTMLElement | null>(null)
  const id = 'lens-' + React.useId().replace(/:/g, '')
  const { opticalMode, isConstrained, scrolled } = useOpticalMode()
  const [map, setMap] = useState('')

  // Disable continuous DeviceOrientation paint invalidations on constrained mobile devices
  useEffect(() => {
    const node = ref.current
    if (!node || !tiltLight || opticalMode === 'solid' || isConstrained) return
    return bindTiltStudioLight(node)
  }, [tiltLight, opticalMode, isConstrained])

  // Only attach ResizeObserver & compute normal map when desktop refraction is actually active
  useEffect(() => {
    const node = ref.current
    if (!node || typeof window === 'undefined') return
    if (opticalMode !== 'refraction') {
      setMap('')
      return
    }

    let lastSize = ''
    let frame = 0
    const sample = () => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const width = node.offsetWidth
        const height = node.offsetHeight
        const rawRadius = getComputedStyle(node).borderTopLeftRadius
        const geom = computeLensBevelGeometry(width, height, rawRadius)
        if (!geom) return
        const key = [geom.width, geom.height, Math.round(geom.radius * 10) / 10].join(',')
        if (key === lastSize) return
        lastSize = key
        setMap(makeLensMap(geom.width, geom.height, geom.radius))
      })
    }

    const observer = typeof window.ResizeObserver === 'function' ? new ResizeObserver(sample) : null
    observer?.observe(node)
    sample()

    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [opticalMode])

  const surfaceLensVar =
    opticalMode === 'solid'
      ? 'none'
      : opticalMode === 'refraction' && map
        ? `url("#${id}")`
        : 'saturate(1.25)'

  return (
    <Surface
      {...props}
      ref={(node: HTMLElement | null) => {
        ref.current = node
        if (typeof forwardedRef === 'function') forwardedRef(node)
        else if (forwardedRef) forwardedRef.current = node
      }}
      data-liquid-surface=""
      data-size={size}
      data-optical-mode={opticalMode}
      data-fluid={fluid || undefined}
      data-scrolled={adaptiveScroll && scrolled ? 'true' : undefined}
      className={cn('liquid-surface', className)}
      style={{ ...style, '--surface-lens': surfaceLensVar } as React.CSSProperties}
      onPointerMove={(event: React.PointerEvent<HTMLElement>) => {
        if (opticalMode !== 'solid' && !isConstrained && event.pointerType === 'mouse') {
          trackStudioLight(event.currentTarget, event.clientX, event.clientY)
        }
        onPointerMove?.(event)
      }}
      onPointerDown={(event: React.PointerEvent<HTMLElement>) => {
        if (opticalMode !== 'solid' && !isConstrained && event.pointerType === 'touch') {
          trackStudioLight(event.currentTarget, event.clientX, event.clientY)
        }
        onPointerDown?.(event)
      }}
      onPointerUp={(event: React.PointerEvent<HTMLElement>) => {
        if (!isConstrained && event.pointerType === 'touch') releaseStudioLight(event.currentTarget)
        onPointerUp?.(event)
      }}
      onPointerLeave={(event: React.PointerEvent<HTMLElement>) => {
        if (!isConstrained) releaseStudioLight(event.currentTarget)
        onPointerLeave?.(event)
      }}
    >
      <LensDefinition id={id} map={opticalMode === 'refraction' ? map : ''} strength={size === 'compact' ? 13 : 21} />
      {children}
    </Surface>
  )
})

export function LiquidGlassDefinitions() {
  const { opticalMode } = useOpticalMode()
  const [map, setMap] = useState('')

  useEffect(() => {
    if (opticalMode === 'refraction') {
      setMap(makeLensMap(68, 34, 17))
    } else {
      setMap('')
    }
  }, [opticalMode])

  return <LensDefinition id="sc-control-lens" map={map} strength={10} />
}
