import { describe, expect, it } from 'vitest'
import { computeEmiLocally } from './emi'
import fixtures from './__fixtures__/emi-backend.json'

// Fixtures are produced by backend RecommendationEngine.calculate_emi_comparison (Decimal, ROUND_HALF_UP).
// The on-device preview must never show a different rupee figure from the server for the same inputs.
const MONEY_FIELDS = [
  'monthly_emi', 'total_payment', 'total_interest', 'processing_fee', 'gst_on_processing_fee',
  'total_emi_cost', 'full_payment_net_cost', 'emi_additional_cost',
] as const

describe('computeEmiLocally matches the backend engine', () => {
  for (const { input, expected } of fixtures as { input: number[]; expected: Record<string, unknown> }[]) {
    const [amount, months, rate, fee, cashback] = input
    it(`₹${amount} over ${months} months at ${rate}%`, () => {
      const local = computeEmiLocally(amount, months, rate, fee, cashback)
      for (const field of MONEY_FIELDS) {
        expect(local[field].toFixed(2), field).toBe(expected[field])
      }
      expect(local.is_emi_beneficial).toBe(expected.is_emi_beneficial)
      expect(local.recommendation_summary).toBe(expected.recommendation_summary)
      expect(local.break_even_months).toBeNull()
    })
  }
})
