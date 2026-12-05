'use client'

import { create } from 'zustand'
import { authApi } from '@/lib/api/endpoints'
import { clearStoredTokens, getStoredToken, setStoredTokens } from '@/lib/api/client'
import { DEMO_USER } from '@/lib/api/demoFallback'
import type { User } from '@/lib/types'

export const isDemoModeEnabled =
  process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE === 'true'

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isDemoMode: boolean
  isOfflineFallback: boolean
  isLoading: boolean
  error: string | null
  initialize: () => Promise<void>
  login: (email: string, password: string) => Promise<boolean>
  register: (payload: Record<string, unknown>) => Promise<boolean>
  enterDemoMode: () => Promise<void>
  logout: () => void
  setUser: (user: User | null) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isDemoMode: false,
  isOfflineFallback: false,
  isLoading: false,
  error: null,

  initialize: async () => {
    const token = getStoredToken()
    if (!token) {
      return
    }
    set({ isLoading: true })
    try {
      const user = await authApi.me()
      set({
        user,
        isAuthenticated: true,
        isDemoMode: user.email === 'demo@smartcard.ai',
        isOfflineFallback: false,
        isLoading: false,
        error: null,
      })
    } catch {
      clearStoredTokens()
      set({
        user: null,
        isAuthenticated: false,
        isDemoMode: false,
        isOfflineFallback: false,
        isLoading: false,
      })
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null })
    try {
      const tokens = await authApi.login(email, password)
      setStoredTokens(tokens.access_token, tokens.refresh_token)
      const user = await authApi.me()
      set({
        user,
        isAuthenticated: true,
        isDemoMode: user.email === 'demo@smartcard.ai',
        isOfflineFallback: false,
        isLoading: false,
      })
      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in'
      set({ isLoading: false, error: message })
      return false
    }
  },

  register: async (payload) => {
    set({ isLoading: true, error: null })
    try {
      const tokens = await authApi.register(payload)
      setStoredTokens(tokens.access_token, tokens.refresh_token)
      const user = await authApi.me()
      set({ user, isAuthenticated: true, isDemoMode: false, isLoading: false })
      return true
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed'
      set({ isLoading: false, error: message })
      return false
    }
  },

  enterDemoMode: async () => {
    if (!isDemoModeEnabled) {
      set({
        isLoading: false,
        error: 'Demo mode is disabled in production builds. Please sign in with your account.',
      })
      return
    }
    set({ isLoading: true, error: null })
    try {
      const tokens = await authApi.login('demo@smartcard.ai', 'SmartCard@2024')
      setStoredTokens(tokens.access_token, tokens.refresh_token)
      const user = await authApi.me()
      set({
        user,
        isAuthenticated: true,
        isDemoMode: true,
        isOfflineFallback: false,
        isLoading: false,
        error: null,
      })
    } catch {
      set({
        user: DEMO_USER,
        isAuthenticated: true,
        isDemoMode: true,
        isOfflineFallback: true,
        isLoading: false,
        error: 'Backend unreachable — using illustrative offline demo state (unverified synthetic data).',
      })
    }
  },

  logout: () => {
    clearStoredTokens()
    set({ user: null, isAuthenticated: false, isDemoMode: false, isOfflineFallback: false, error: null })
  },

  setUser: (user) => set({ user }),
}))
