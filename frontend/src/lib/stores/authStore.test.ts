import { describe, expect, it, vi } from 'vitest'

// initialize() waits on /auth/me; keep it pending so sign-out happens mid-request.
let resolveMe: (user: unknown) => void = () => {}
vi.mock('@/lib/api/endpoints', () => ({
  authApi: { me: () => new Promise((resolve) => { resolveMe = resolve }) },
}))
vi.mock('@/lib/api/client', () => {
  let token: string | null = 'stored-token'
  return {
    ApiError: class ApiError extends Error { status = 0 },
    __setToken: (value: string | null) => { token = value },
    getStoredToken: () => token,
    setStoredTokens: () => {},
    clearStoredTokens: () => { token = null },
  }
})

describe('authStore', () => {
  it('clears loading when the user signs out while the session check is pending', async () => {
    const { useAuthStore } = await import('./authStore')
    const pending = useAuthStore.getState().initialize()
    expect(useAuthStore.getState().isLoading).toBe(true)

    useAuthStore.getState().logout()
    expect(useAuthStore.getState().isLoading).toBe(false)

    // The stale request finishing must not sign the user back in.
    resolveMe({ id: 'u1', email: 'someone@example.com' })
    await pending
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().isLoading).toBe(false)
  })

  it('stops loading when another tab clears the token while the check is pending', async () => {
    const client = await import('@/lib/api/client') as unknown as { __setToken: (v: string | null) => void }
    client.__setToken('stored-token')
    const { useAuthStore } = await import('./authStore')
    const pending = useAuthStore.getState().initialize()
    expect(useAuthStore.getState().isLoading).toBe(true)

    client.__setToken(null) // sign-out elsewhere: same auth generation, no logout() here
    resolveMe({ id: 'u1', email: 'someone@example.com' })
    await pending
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().isLoading).toBe(false)
  })
})
