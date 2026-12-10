'use client'

import React, { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { MotionConfig } from 'framer-motion'
import { LiquidGlassDefinitions } from '@/components/ui/LiquidSurface'
import { ConnectionStatusBanner } from '@/components/layout/ConnectionStatusBanner'
import { useSpatialQualityStore } from '@/lib/stores/spatialQualityStore'
import { startAdaptiveRenderingEngine } from '@/lib/performance/adaptiveRendering'
import { startInstantNavigationEngine } from '@/lib/performance/instantNavigation'

function PerformanceEngines() {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    return startAdaptiveRenderingEngine()
  }, [])

  useEffect(() => {
    return startInstantNavigationEngine(router, pathname || '/')
  }, [router, pathname])

  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    try {
      const reduced = window.localStorage.getItem('smartcard-reduced-transparency') === 'true'
      document.documentElement.classList.toggle('reduced-transparency', reduced)
    } catch {
      // Ignore storage access errors when running in restricted contexts.
    }
    useSpatialQualityStore.getState().hydrate()
  }, [])

  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <MotionConfig reducedMotion="user">
        <PerformanceEngines />
        <LiquidGlassDefinitions />
        {children}
        <ConnectionStatusBanner />
      </MotionConfig>
    </NextThemesProvider>
  )
}
