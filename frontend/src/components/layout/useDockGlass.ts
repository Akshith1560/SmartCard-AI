'use client'

import { useEffect, useRef } from 'react'

/** Attach only to persistent shells. Never re-rasterize the page on scroll. */
export function useDockGlass(visible: boolean, expanded: boolean) {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const host = nav.current
    if (!visible || !host) return
    const mobile = matchMedia('(max-width: 767px)')
    const solid = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)')
    let generation = 0
    const lenses: Array<{ destroy(): void }> = []
    function clear() {
      generation++
      lenses.splice(0).forEach(lens => lens.destroy())
    }
    function sync() {
      clear()
      if (!mobile.matches || solid.matches || document.documentElement.matches('.high-contrast,.reduced-transparency')) return
      const current = generation
      void import('../../../public/liquid-glass/liquid-glass.js').then(({ createGlass }) => {
        if (current !== generation || !host?.isConnected) return
        host.querySelectorAll<HTMLElement>('.smart-spatial-dock').forEach(frame => {
          lenses.push(createGlass(frame, {
            mode: 'backdrop', fit: true, cornerFrame: frame, radius: 28,
            refraction: 26, bezel: 0.57, specular: 0.8, chroma: 0, blur: 3,
            fallback: 'blur(14px) saturate(1.65)',
          }))
        })
      }).catch(clear)
    }
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    mobile.addEventListener('change', sync)
    solid.addEventListener('change', sync)
    sync()
    return () => {
      observer.disconnect()
      mobile.removeEventListener('change', sync)
      solid.removeEventListener('change', sync)
      clear()
    }
  }, [visible, expanded])
  return nav
}
