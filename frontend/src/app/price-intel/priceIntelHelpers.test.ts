import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  UNINITIALIZED_OWNER_KEY,
  createLatestGenerationGuard,
  getHouseholdMemberKey,
  parseNonNegativeNumber,
  parseOptionalNonNegativeNumber,
  parseOptionalPositiveNumber,
  parsePositiveNumber,
  removeCashEntryFromBridge,
  resolveSelectedHouseholdMember,
} from './priceIntelHelpers'
import { ApiError, apiRequest } from '@/lib/api/client'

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

describe('PR #24 CodeRabbit hardening helpers', () => {
  it('selects household members by unique ID even when display names collide, and supports uninitialized owner sentinel', () => {
    const members = [
      { id: null, display_name: 'Priya', role: 'OWNER', preferred_payment_summary: 'HDFC Infinia' },
      { id: 'mem-1', display_name: 'Rohan', role: 'MEMBER', preferred_payment_summary: 'SBI Cashback' },
      { id: 'mem-2', display_name: 'Rohan', role: 'MEMBER', preferred_payment_summary: 'Axis Ace UPI' },
    ]
    expect(getHouseholdMemberKey(members[0], 0)).toBe(UNINITIALIZED_OWNER_KEY)
    expect(getHouseholdMemberKey(members[1], 1)).toBe('mem-1')
    expect(getHouseholdMemberKey(members[2], 2)).toBe('mem-2')

    const secondRohan = resolveSelectedHouseholdMember(members, 'mem-2')
    expect(secondRohan.memberId).toBe('mem-2')
    expect(secondRohan.displayName).toBe('Rohan')
    expect(secondRohan.recommendedRail).toBe('Axis Ace UPI')

    const owner = resolveSelectedHouseholdMember(members, UNINITIALIZED_OWNER_KEY)
    expect(owner.memberId).toBeUndefined()
    expect(owner.displayName).toBe('Priya')
    expect(owner.recommendedRail).toBe('HDFC Infinia')
  })

  it('removes a deleted cash entry from local bridge state and recalculates totals', () => {
    const initial = {
      digital_spent_inr: 600,
      cash_spent_inr: 400,
      combined_total_inr: 1000,
      digital_share_pct: 60,
      cash_share_pct: 40,
      cash_entries: [
        { id: 'c1', merchant_name: 'Tea Stall', amount: 150 },
        { id: 'c2', merchant_name: 'Kirana', amount: 250 },
      ],
    }
    const next = removeCashEntryFromBridge(initial, 'c1')
    expect(next).not.toBeNull()
    expect((next!.cash_entries as unknown[]).length).toBe(1)
    expect(next!.cash_spent_inr).toBe(250)
    expect(next!.combined_total_inr).toBe(850)
  })
})

describe('apiRequest body-read timeout & abort forwarding', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('times out with ApiError(408) if response.json() stalls after headers arrive', async () => {
    vi.useFakeTimers()
    const stalledResponse = {
      ok: true,
      status: 200,
      json: () => new Promise(() => {}),
    } as unknown as Response
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValueOnce(stalledResponse))

    const req = apiRequest('/nextgen/price/product-match')
    const expectation = expect(req).rejects.toSatisfy(
      (err: unknown) => err instanceof ApiError && err.status === 408
    )
    await vi.advanceTimersByTimeAsync(15500)
    await expectation
  })

  it('rejects cleanly when upstream AbortController aborts during response.json()', async () => {
    const upstream = new AbortController()
    const stalledResponse = {
      ok: true,
      status: 200,
      json: () => new Promise(() => {}),
    } as unknown as Response
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValueOnce(stalledResponse))

    const req = apiRequest('/nextgen/price/product-match', { signal: upstream.signal })
    await Promise.resolve()
    const abortErr = new DOMException('Cancelled by user', 'AbortError')
    upstream.abort(abortErr)

    await expect(req).rejects.toBe(abortErr)
  })
})

describe('createLatestGenerationGuard (stale refresh protection)', () => {
  it('invalidates an older in-flight refresh once a delete mutation advances the generation', () => {
    const guard = createLatestGenerationGuard()
    const staleRefreshGen = guard.next()
    expect(guard.isCurrent(staleRefreshGen)).toBe(true)

    // Delete succeeds and starts a newer refresh
    const postDeleteGen = guard.next()
    expect(guard.isCurrent(staleRefreshGen)).toBe(false)
    expect(guard.isCurrent(postDeleteGen)).toBe(true)
  })
})
