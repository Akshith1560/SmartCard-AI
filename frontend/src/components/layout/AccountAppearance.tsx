'use client'

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useTheme } from 'next-themes'
import { authApi } from '@/lib/api/endpoints'
import { useAuthStore } from '@/lib/stores/authStore'
import type { UserPreferences } from '@/lib/types'

type Theme = UserPreferences['theme']
const AppearanceContext = createContext<{ chooseTheme: (theme: Theme) => void; saveError: boolean } | null>(null)

export function AccountAppearance({ children }: { children: React.ReactNode }) {
  const { setTheme } = useTheme()
  const user = useAuthStore(state => state.user)
  const demo = useAuthStore(state => state.isDemoMode)
  const accountId = user && !demo ? user.id : null
  const synced = useRef<string | null>(null)
  const writes = useRef(Promise.resolve())
  const latest = useRef(0)
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    if (synced.current === accountId) return
    synced.current = accountId
    latest.current++
    setSaveError(false)
    if (!accountId) return
    const theme = user?.preferences?.theme
    if (theme === 'light' || theme === 'dark' || theme === 'system') setTheme(theme)
  }, [accountId, user?.preferences?.theme, setTheme])

  const chooseTheme = useCallback((theme: Theme) => {
    setTheme(theme)
    setSaveError(false)
    if (!accountId) return
    const write = ++latest.current
    writes.current = writes.current.then(async () => {
      const auth = useAuthStore.getState()
      if (write !== latest.current || auth.isDemoMode || auth.user?.id !== accountId) return
      try {
        await authApi.updateAppearance(theme)
      } catch {
        if (write === latest.current) setSaveError(true)
      }
    })
  }, [accountId, setTheme])

  return (
    <AppearanceContext.Provider value={{ chooseTheme, saveError }}>
      {children}
    </AppearanceContext.Provider>
  )
}

export function useAccountAppearance() {
  const value = useContext(AppearanceContext)
  if (!value) throw new Error('Account appearance provider is missing.')
  return value
}
