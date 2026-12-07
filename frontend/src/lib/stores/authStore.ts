'use client'

import { create } from 'zustand'
import { authApi } from '@/lib/api/endpoints'
import { ApiError, clearStoredTokens, getStoredToken, setStoredTokens } from '@/lib/api/client'
import type { User } from '@/lib/types'

export const isDemoModeEnabled =
  process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE === 'true'

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isDemoMode: boolean
  /** Always false: offline sign-in with fabricated data was removed. Kept for API compatibility. */
  isOfflineFallback: false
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
    if (!getStoredToken()) {
      set({ user: null, isAuthenticated: false, isDemoMode: false, isOfflineFallback: false, isLoading: false })
      return Promise.resolve()
    }
    if (initialization) return initialization
    const generation = authGeneration
    set({ isLoading: true })
    const task = (async () => {
      try {
        const user = await authApi.me()
        if (generation !== authGeneration) return
        // Another tab or failed refresh cleared the token while this check was pending: stay signed out and stop loading.
        if (!getStoredToken()) {
          set({ user: null, isAuthenticated: false, isDemoMode: false, isOfflineFallback: false, isLoading: false })
          return
        }
        set({
          user,
          isAuthenticated: true,
          isDemoMode: user.email === 'demo@smartcard.ai',
          isOfflineFallback: false,
          isLoading: false,
          error: null,
        })
      } catch (error) {
        if (generation !== authGeneration) return
        const unauthorized = error instanceof ApiError && (error.status === 401 || error.status === 403)
        if (unauthorized || !getStoredToken()) {
          clearStoredTokens()
          set({
            user: null,
            isAuthenticated: false,
            isDemoMode: false,
            isOfflineFallback: false,
            isLoading: false,
            error: unauthorized ? 'Your session has expired. Please sign in again.' : null,
          })
        } else {
          // A slow or unreachable API is not evidence that a session is invalid.
          const current = get()
          set({
            isLoading: false,
            error: 'Unable to verify your session right now. Please retry.',
            isAuthenticated: Boolean(current.user && getStoredToken()),
          })
        }
      }
    })()
    initialization = task
    const finish = () => {
      if (initialization === task) initialization = null
    }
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
      // Never sign anyone in when the server cannot confirm the credentials.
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
    if (!isDemoModeEnabled) {
      set({
        isLoading: false,
        error: 'Demo mode is disabled in production builds. Please sign in with your account.',
      })
      return
    }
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
    } catch (err) {
      // The sample account exists only on non-production servers; if it cannot be reached, say so.
      const message = err instanceof Error ? err.message : 'The sample account is unavailable right now.'
      set({
        user: null,
        isAuthenticated: false,
        isDemoMode: false,
        isOfflineFallback: false,
        isLoading: false,
        error: message,
      })
    }
  },

  logout: () => {
    authGeneration++
    initialization = null
    clearStoredTokens()
    // The generation bump makes any pending request ignore its result, so loading must be cleared here
    // or the sign-in form stays disabled after signing out mid-request.
    set({
      user: null,
      isAuthenticated: false,
      isDemoMode: false,
      isOfflineFallback: false,
      isLoading: false,
      error: null,
    })
  },

  setUser: (user) => set({ user }),
}))
