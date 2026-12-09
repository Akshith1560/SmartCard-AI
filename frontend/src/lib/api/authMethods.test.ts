import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  disableQuickPin,
  getQuickPinStatus,
  loginWithQuickPin,
  setupQuickPin,
} from './authMethods'
import { setStoredTokens } from './client'

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const memoryStorage = new Map<string, string>()

const stubLocalStorage = {
  getItem: (key: string) => (memoryStorage.has(key) ? memoryStorage.get(key)! : null),
  setItem: (key: string, value: string) => {
    memoryStorage.set(key, String(value))
  },
  removeItem: (key: string) => {
    memoryStorage.delete(key)
  },
  clear: () => {
    memoryStorage.clear()
  },
}

describe('Quick PIN authMethods API', () => {
  beforeEach(() => {
    memoryStorage.clear()
    vi.stubGlobal('window', { localStorage: stubLocalStorage })
    vi.stubGlobal('localStorage', stubLocalStorage)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    memoryStorage.clear()
  })

  it('fetches Quick PIN status without sending Content-Type on GET', async () => {
    setStoredTokens('strong-token', 'refresh-token')
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse({
        enabled: true,
        updated_at: 1733760000,
        failed_attempts: 1,
        max_attempts: 5,
        is_locked: false,
        locked_until: null,
        lockout_remaining_seconds: 0,
        requires_strong_auth: false,
        is_guest: false,
      }),
    )

    const status = await getQuickPinStatus()
    expect(status.enabled).toBe(true)
    expect(status.failed_attempts).toBe(1)
    expect(status.max_attempts).toBe(5)

    const [url, init] = fetchSpy.mock.calls[0]
    expect(String(url)).toContain('/auth/pin/status')
    const headers = new Headers(init?.headers)
    expect(headers.has('Content-Type')).toBe(false)
    expect(headers.get('Authorization')).toBe('Bearer strong-token')
  })

  it('sets up, logs in with, and disables Quick PIN without storing raw PIN in localStorage', async () => {
    setStoredTokens('strong-token', 'refresh-token')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(mockJsonResponse({ enabled: true, updated_at: 1733760100 }))
      .mockResolvedValueOnce(
        mockJsonResponse({ access_token: 'pin-tok', refresh_token: 'pin-ref', expires_in: 1800 }),
      )
      .mockResolvedValueOnce(mockJsonResponse({ enabled: false }))

    const setupRes = await setupQuickPin('482916')
    expect(setupRes.enabled).toBe(true)

    const loginRes = await loginWithQuickPin('user@example.com', '482916')
    expect(loginRes.access_token).toBe('pin-tok')
    expect(loginRes.expires_in).toBe(1800)

    const disableRes = await disableQuickPin()
    expect(disableRes.enabled).toBe(false)

    expect(fetchSpy).toHaveBeenCalledTimes(3)
    expect(fetchSpy.mock.calls[2][1]?.method).toBe('DELETE')

    // Ensure raw PIN is never persisted in localStorage
    const allStored = Array.from(memoryStorage.entries())
      .map(([k, v]) => `${k}:${v}`)
      .join('|')
    expect(allStored).not.toContain('482916')
  })

  it('propagates 429 lockout error message on locked Quick PIN login', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      mockJsonResponse(
        {
          detail:
            'Quick PIN temporarily locked due to too many failed attempts. Try again later or use your password.',
        },
        429,
      ),
    )

    await expect(loginWithQuickPin('user@example.com', '000000')).rejects.toThrow(
      /temporarily locked/i,
    )
  })
})
