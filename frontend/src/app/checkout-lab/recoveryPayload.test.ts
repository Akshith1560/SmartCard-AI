import { describe, expect, it } from 'vitest'
import { buildRecoveryPayload } from './recoveryPayload'

describe('payment recovery payload', () => {
  it.each(['  BigBasket  ', 'Local Store', 'తెలుగు స్టోర్'])('uses the selected merchant %s', (merchant) => {
    expect(buildRecoveryPayload('GATEWAY_DECLINE', '  Old UPI  ', merchant, '1000.25', true))
      .toEqual({ ok: true, payload: {
        failure_reason: 'GATEWAY_DECLINE',
        failed_method_label: 'Old UPI',
        merchant_name: merchant.trim(),
        amount: 1000.25,
        amount_debited: true,
      } })
  })

  it.each(['', '   ', 'x'.repeat(256)])('rejects an invalid merchant', (merchant) => {
    expect(buildRecoveryPayload('GATEWAY_DECLINE', 'Old UPI', merchant, '100', true).ok).toBe(false)
  })

  it.each(['', ' ', '0', '-1', 'abc', 'Infinity', 'NaN'])('rejects invalid amount %s', (amount) => {
    expect(buildRecoveryPayload('GATEWAY_DECLINE', 'Old UPI', 'Local Store', amount, true).ok).toBe(false)
  })

  it('rejects blank methods and failure reasons', () => {
    expect(buildRecoveryPayload('GATEWAY_DECLINE', ' ', 'Local Store', '100', true).ok).toBe(false)
    expect(buildRecoveryPayload(' ', 'Old UPI', 'Local Store', '100', true).ok).toBe(false)
  })

  it('preserves an explicit non-debited status', () => {
    const result = buildRecoveryPayload('GATEWAY_DECLINE', 'Old UPI', 'Local Store', '100', false)
    expect(result.ok && result.payload.amount_debited).toBe(false)
  })
})
