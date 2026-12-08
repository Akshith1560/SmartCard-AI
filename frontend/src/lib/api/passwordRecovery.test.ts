import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestPasswordReset, confirmPasswordReset } from './authMethods'

afterEach(() => { vi.unstubAllGlobals() })

describe('password recovery API', () => {
  it('requests an email without storing or exposing a reset token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'If eligible, email sent.' }), { status: 202 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await requestPasswordReset('fixture@example.com')).toEqual({ message: 'If eligible, email sent.' })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/v1\/auth\/password-reset\/request$/)
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ email: 'fixture@example.com' })
  })
  it('sends reset credentials only in the POST body', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Password reset successfully.' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await confirmPasswordReset('fixture-token', 'FixturePassword123!')
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/v1\/auth\/password-reset\/confirm$/)
    expect(url).not.toContain('fixture-token')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({ token: 'fixture-token', password: 'FixturePassword123!' })
  })
})
