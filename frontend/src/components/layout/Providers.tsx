'use client'

import React from 'react'
import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { AccountAppearance } from './AccountAppearance'
import { MotionConfig } from 'framer-motion'
import { LiquidGlassDefinitions } from '@/components/ui/LiquidSurface'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <MotionConfig reducedMotion="user">
        <LiquidGlassDefinitions />
        <AccountAppearance>{children}</AccountAppearance>
      </MotionConfig>
    </NextThemesProvider>
  )
}
