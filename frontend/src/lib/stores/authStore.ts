'use client'

import { create } from 'zustand'
import { authApi } from '@/lib/api/endpoints'
import { ApiError, clearStoredTokens, getStoredToken, setStoredTokens } from '@/lib/api/client'
import { DEMO_USER } from '@/lib/api/demoFallback'
import type { User } from '@/lib/types'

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

let initialization: Promise<void> | null = null
let authGeneration = 0

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isDemoMode: false,
  isOfflineFallback: false,
  isLoading: false,
  error: null,

  initialize: () => {
    if (!getStoredToken()) return Promise.resolve()
    if (initialization) return initialization
    const generation = authGeneration
    set({ isLoading: true })
    const task = (async () => {
      try {
        const user = await authApi.me()
        if (generation !== authGeneration || !getStoredToken()) return
        set({ user, isAuthenticated: true, isDemoMode: user.email === 'demo@smartcard.ai',
          isOfflineFallback: false, isLoading: false, error: null })
      } catch (error) {
        if (generation !== authGeneration) return
        const unauthorized = error instanceof ApiError && (error.status === 401 || error.status === 403)
        if (unauthorized) {
          clearStoredTokens()
          set({ user: null, isAuthenticated: false, isDemoMode: false, isOfflineFallback: false,
            isLoading: false, error: 'Your session has expired. Please sign in again.' })
        } else {
          // A slow or unreachable API is not evidence that a session is invalid.
          const current = get()
          set({ isLoading: false, error: 'Unable to verify your session right now. Please retry.',
            isAuthenticated: Boolean(current.user && getStoredToken()) })
        }
      }
    })()
    initialization = task
    const finish = () => { if (initialization === task) initialization = null }
    void task.then(finish, finish)
    return task
  },

  login: async (email, password) => {
    authGeneration++
    initialization = null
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
      if (email === 'demo@smartcard.ai' && password === 'SmartCard@2024') {
        set({
          user: DEMO_USER,
          isAuthenticated: true,
          isDemoMode: true,
          isOfflineFallback: true,
          isLoading: false,
          error: 'Backend unreachable — using illustrative offline demo data.',
        })
        return true
      }
      const message = err instanceof Error ? err.message : 'Unable to sign in'
      set({ isLoading: false, error: message })
      return false
    }
  },

  register: async (payload) => {
    authGeneration++
    initialization = null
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
    authGeneration++
    initialization = null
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
        error: 'Backend unreachable — using illustrative offline demo state.',
      })
    }
  },

  logout: () => {
    authGeneration++
    initialization = null
    clearStoredTokens()
    set({ user: null, isAuthenticated: false, isDemoMode: false, isOfflineFallback: false, error: null })
  },

  setUser: (user) => set({ user }),
}))
