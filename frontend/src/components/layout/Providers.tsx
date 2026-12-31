'use client'

import React, { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { MotionConfig } from 'framer-motion'
import { LiquidGlassDefinitions } from '@/components/ui/LiquidSurface'
import { ConnectionStatusBanner } from '@/components/layout/ConnectionStatusBanner'
import { useSpatialQualityStore } from '@/lib/stores/spatialQualityStore'
import { startAdaptiveRenderingEngine } from '@/lib/performance/adaptiveRendering'
import { DockHost } from './MobileDock'
import { startInstantNavigationEngine } from '@/lib/performance/instantNavigation'
import { hydrateAccessibilitySurfacePreferences } from '@/lib/liquidGlass'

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
    hydrateAccessibilitySurfacePreferences()
    useSpatialQualityStore.getState().hydrate()
  }, [])

  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <MotionConfig reducedMotion="user">
        <PerformanceEngines />
        <LiquidGlassDefinitions />
        <DockHost>{children}</DockHost>
        <ConnectionStatusBanner />
      </MotionConfig>
    </NextThemesProvider>
  )
}
