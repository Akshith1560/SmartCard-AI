import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  parseNonNegativeNumber,
  parseOptionalNonNegativeNumber,
  parseOptionalPositiveNumber,
  parsePositiveNumber,
} from './priceIntelHelpers'
import { apiRequest } from '@/lib/api/client'

describe('priceIntelHelpers', () => {
  it('rejects empty, zero, negative, and non-numeric values for positive numbers', () => {
    expect(parsePositiveNumber('', 'Price').ok).toBe(false)
    expect(parsePositiveNumber('0', 'Price').ok).toBe(false)
    expect(parsePositiveNumber('-10', 'Price').ok).toBe(false)
    expect(parsePositiveNumber('abc', 'Price').ok).toBe(false)
    expect(parsePositiveNumber('145.5', 'Price')).toEqual({ ok: true, value: 145.5 })
  })

  it('preserves legitimate 0 values for non-negative numbers and enforces max bounds', () => {
    expect(parseNonNegativeNumber('0', 'Fee')).toEqual({ ok: true, value: 0 })
    expect(parseNonNegativeNumber('0', 'GST slab', { max: 28 })).toEqual({ ok: true, value: 0 })
    expect(parseNonNegativeNumber('29', 'GST slab', { max: 28 }).ok).toBe(false)
    expect(parseNonNegativeNumber('-1', 'Fee').ok).toBe(false)
    expect(parseNonNegativeNumber('', 'Fee').ok).toBe(false)
  })

  it('handles optional numeric fields without substituting defaults', () => {
    expect(parseOptionalPositiveNumber('', 'Banner MRP')).toEqual({ ok: true, value: undefined })
    expect(parseOptionalPositiveNumber('0', 'Banner MRP').ok).toBe(false)
    expect(parseOptionalPositiveNumber('15999', 'Banner MRP')).toEqual({ ok: true, value: 15999 })

    expect(parseOptionalNonNegativeNumber('', 'Expected saving')).toEqual({ ok: true, value: undefined })
    expect(parseOptionalNonNegativeNumber('0', 'Expected saving')).toEqual({ ok: true, value: 0 })
    expect(parseOptionalNonNegativeNumber('-50', 'Expected saving').ok).toBe(false)
  })
})

describe('apiRequest cold-start retry opt-in for idempotent POSTs', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('retries read-only POST on 503 when retryOnColdStart is true', async () => {
    vi.useFakeTimers()
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('waking', { status: 503 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    vi.stubGlobal('fetch', fetchMock)

    const promise = apiRequest<{ ok: boolean }>('/nextgen/price/unit-compare', {
      method: 'POST',
      body: JSON.stringify({ items: [] }),
      retryOnColdStart: true,
    })
    await vi.advanceTimersByTimeAsync(700)
    const res = await promise
    expect(res).toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does NOT retry non-idempotent POST on 503 when retryOnColdStart is omitted', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'Service waking' }), { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      apiRequest('/nextgen/experience/cash-digital-bridge', {
        method: 'POST',
        body: JSON.stringify({ merchant_name: 'Shop', amount: 50 }),
      })
    ).rejects.toThrow(/Service waking/)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
