import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest, buildApiUrl, describeErrorDetail, isSameAccount, tokenSubject } from './client'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('buildApiUrl', () => {
  it('normalizes trailing slashes and missing leading path slashes', () => {
    expect(buildApiUrl('/nextgen/platform/integration-health', 'http://127.0.0.1:8000/')).toBe(
      'http://127.0.0.1:8000/api/v1/nextgen/platform/integration-health'
    )
    expect(buildApiUrl('analytics/missed-savings', 'https://backend.example.com///')).toBe(
      'https://backend.example.com/api/v1/analytics/missed-savings'
    )
  })
})

describe('apiRequest CORS & error hygiene', () => {
  it('omits Content-Type on bodyless GET requests to avoid unnecessary WebKit CORS preflights', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    )
    await apiRequest('/nextgen/platform/integration-health')
    const [, init] = fetchMock.mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(headers.has('Content-Type')).toBe(false)
  })

  it('sets Content-Type: application/json on POST requests with a JSON body', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    )
    await apiRequest('/recommendations/emi-compare', {
      method: 'POST',
      body: JSON.stringify({ amount: 10000 }),
    })
    const [, init] = fetchMock.mock.calls[0]
    const headers = new Headers(init?.headers)
    expect(headers.get('Content-Type')).toBe('application/json')
  })

  it('converts network/CORS fetch rejections into typed ApiError(0)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Load failed'))
    await expect(apiRequest('/offers')).rejects.toMatchObject({
      name: 'Error',
      status: 0,
    })
    await expect(apiRequest('/offers')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('describeErrorDetail', () => {
  it('keeps plain string details', () => {
    expect(describeErrorDetail('Review item not found.')).toBe('Review item not found.')
  })
  it('reads FastAPI validation errors instead of showing raw JSON', () => {
    const detail = [{ type: 'value_error', loc: ['body', 'notes'], msg: "Value error, Notes can't contain a 12-19 digit number." }]
    expect(describeErrorDetail(detail)).toBe("Notes can't contain a 12-19 digit number.")
  })
  it('returns null for shapes it cannot describe', () => {
    expect(describeErrorDetail({ unexpected: true })).toBeNull()
    expect(describeErrorDetail(undefined)).toBeNull()
  })
})

const jwt = (sub: unknown) => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, '')}.s`

describe('isSameAccount', () => {
  it('reads the subject from a token', () => {
    expect(tokenSubject(jwt('user-1'))).toBe('user-1')
  })
  it('is true only when both tokens belong to the same account', () => {
    expect(isSameAccount(jwt('user-1'), jwt('user-1'))).toBe(true)
    expect(isSameAccount(jwt('user-1'), jwt('user-2'))).toBe(false)
  })
  it('never matches when a token cannot be read', () => {
    expect(isSameAccount(null, null)).toBe(false)
    expect(isSameAccount('garbage', 'garbage')).toBe(false)
    expect(isSameAccount(jwt(undefined), jwt(undefined))).toBe(false)
  })
})


describe('cold-start retry & connection state', () => {
  it('retries idempotent GET requests on transient 503 wake-up responses and recovers to online', async () => {
    const { getConnectionState, setConnectionState, subscribeConnectionState } = await import('./client')
    setConnectionState('online')
    const states: string[] = []
    const unsub = subscribeConnectionState((s) => states.push(s))

    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('Waking up', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      )

    const result = await apiRequest<{ ok: boolean }>('/offers')
    unsub()

    expect(result).toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(states).toContain('waking')
    expect(getConnectionState()).toBe('online')
  })

  it('does not retry non-idempotent POST requests on 503 to avoid duplicate mutations', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Service waking' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })
    )

    await expect(
      apiRequest('/recommendations/emi-compare', {
        method: 'POST',
        body: JSON.stringify({ amount: 5000 }),
      })
    ).rejects.toMatchObject({ status: 503 })

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
