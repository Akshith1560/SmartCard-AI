'use client'

import React, { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { bindTiltStudioLight, releaseStudioLight, trackStudioLight } from '@/lib/studioLight'

type LiquidSurfaceProps = React.HTMLAttributes<HTMLElement> & {
  as?: React.ElementType
  type?: 'button' | 'submit' | 'reset'
  size?: 'compact' | 'regular' | 'large'
  fluid?: boolean
  /** Deepens shadow & contrast automatically when page content scrolls behind floating navigation glass. */
  adaptiveScroll?: boolean
  /** Enables subtle DeviceOrientation specular rim shift on mobile devices. */
  tiltLight?: boolean
  /** Passed through when `as` is a framer-motion component, so the surface can morph between sizes. */
  layout?: boolean | 'position' | 'size'
  transition?: object
}

const lensCache = new Map<string, string>()
const MAX_LENS_CACHE = 32

function isConstrainedDevice(): boolean {
  if (typeof window === 'undefined') return true
  const coarseMobile = window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 768
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4
  const lowMem =
    typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number' &&
    ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return coarseMobile || lowCores || lowMem || reducedMotion
}

// Red and green encode the horizontal and vertical direction of refraction.
// A neutral centre leaves content untouched. The curved rim bends it inward.
function makeLensMap(width: number, height: number, radius: number) {
  const key = [width, height, radius].join(':')
  const cached = lensCache.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  const resolution = Math.min(1, 384 / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * resolution))
  canvas.height = Math.max(1, Math.round(height * resolution))
  const context = canvas.getContext('2d')
  if (!context) return ''
  const pixels = context.createImageData(canvas.width, canvas.height)
  const bevel = Math.min(12, height / 4, width / 4)
  const corner = Math.min(radius, width / 2, height / 2)
  for (let iy = 0; iy < canvas.height; iy++) {
    for (let ix = 0; ix < canvas.width; ix++) {
      const x = (ix + 0.5) / resolution - width / 2
      const y = (iy + 0.5) / resolution - height / 2
      const dx = Math.abs(x) - width / 2 + corner
      const dy = Math.abs(y) - height / 2 + corner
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
  const [map, setMap] = useState('')
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    if (!adaptiveScroll) return
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [adaptiveScroll])

  useEffect(() => {
    const node = ref.current
    if (!node || !tiltLight) return
    return bindTiltStudioLight(node)
  }, [tiltLight])

  useEffect(() => {
    const node = ref.current
    if (!node || !window.ResizeObserver || !CSS.supports('backdrop-filter', 'url("#lens")')) return
    if (isConstrainedDevice()) {
      setMap('')
      return
    }
    const transparency = window.matchMedia('(prefers-reduced-transparency: reduce)')
    const contrast = window.matchMedia('(prefers-contrast: more)')
    let lastSize = ''
    let frame = 0
    const sample = () => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        frame = 0
        if (transparency.matches || contrast.matches ||
          document.documentElement.matches('.reduced-transparency,.high-contrast')) {
          lastSize = ''
          setMap('')
          return
        }
        const width = node.offsetWidth
        const height = node.offsetHeight
        const rawRadius = getComputedStyle(node).borderTopLeftRadius
        const radius = rawRadius.endsWith('%')
          ? Math.min(width, height) * (parseFloat(rawRadius) / 100)
          : parseFloat(rawRadius) || 0
        const key = [width, height, radius].join(',')
        if (!width || !height || key === lastSize) return
        lastSize = key
        setMap(makeLensMap(width, height, radius))
      })
    }
    const observer = new ResizeObserver(sample)
    observer.observe(node)
    const preferenceObserver = new MutationObserver(sample)
    preferenceObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    transparency.addEventListener('change', sample)
    contrast.addEventListener('change', sample)
    window.addEventListener('liquid-surface-resample', sample)
    sample()
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      observer.disconnect()
      preferenceObserver.disconnect()
      transparency.removeEventListener('change', sample)
      contrast.removeEventListener('change', sample)
      window.removeEventListener('liquid-surface-resample', sample)
    }
  }, [])

  return (
    <Surface {...props}
      ref={(node: HTMLElement | null) => {
        ref.current = node
        if (typeof forwardedRef === 'function') forwardedRef(node)
        else if (forwardedRef) forwardedRef.current = node
      }}
      data-liquid-surface=""
      data-size={size}
      data-fluid={fluid || undefined}
      data-scrolled={adaptiveScroll && scrolled ? 'true' : undefined}
      className={cn(
        'liquid-surface transition-shadow duration-200',
        adaptiveScroll && scrolled && 'shadow-[0_10px_32px_rgba(15,23,42,0.14)] bg-white/80 dark:bg-zinc-950/75',
        className,
      )}
      style={{ ...style, '--surface-lens': map ? `url("#${id}")` : 'saturate(1.25)' } as React.CSSProperties}
      onPointerMove={(event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'mouse') trackStudioLight(event.currentTarget, event.clientX, event.clientY)
        onPointerMove?.(event)
      }}
      onPointerDown={(event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'touch') trackStudioLight(event.currentTarget, event.clientX, event.clientY)
        onPointerDown?.(event)
      }}
      onPointerUp={(event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'touch') releaseStudioLight(event.currentTarget)
        onPointerUp?.(event)
      }}
      onPointerLeave={(event: React.PointerEvent<HTMLElement>) => { releaseStudioLight(event.currentTarget); onPointerLeave?.(event) }}
    >
      <LensDefinition id={id} map={map} strength={size === 'compact' ? 13 : 21} />
      {children}
    </Surface>
  )
})

export function LiquidGlassDefinitions() {
  const [map, setMap] = useState('')
  useEffect(() => {
    if (!isConstrainedDevice() && CSS.supports('backdrop-filter', 'url("#lens")')) {
      setMap(makeLensMap(68, 34, 17))
    }
  }, [])
  return <LensDefinition id="sc-control-lens" map={map} strength={10} />
}
