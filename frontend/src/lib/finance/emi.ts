import type { EMIComparisonResponse } from '@/lib/types'

/**
 * Reducing-balance EMI comparison computed in integer paise (no float accumulation of money).
 * Used only as an on-device preview while the server quote (the source of truth) is loading or
 * unreachable; the UI labels which one is shown. Inputs are user-provided, never fabricated.
 */
const toPaise = (rupees: number) => Math.round(rupees * 100)
const toRupees = (paise: number) => paise / 100

export function computeEmiLocally(
  amount: number,
  months: number,
  annualRatePercent: number,
  processingFee: number,
  foregoneCashback: number,
): EMIComparisonResponse {
  const principal = toPaise(amount)
  const r = annualRatePercent / 1200
  const monthly = r === 0
    ? Math.round(principal / months)
    : Math.round((principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1))
  // Mirrors engine.calculate_emi_comparison: at 0% the total is exactly the principal.
  const total = r === 0 ? principal : monthly * months
  const interest = r === 0 ? 0 : Math.max(0, total - principal)
  const fee = toPaise(processingFee)
  const gst = Math.round(fee * 18 / 100)
  const emiCost = interest + fee + gst
  const fullNet = principal - toPaise(foregoneCashback)
  const emiNet = principal + emiCost
  const additional = emiNet - fullNet
  // Same wording and en-US grouping as the server summary, so both sources read identically.
  const fmt = (p: number) => toRupees(Math.abs(p)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return {
    purchase_amount: amount,
    emi_months: months,
    monthly_emi: toRupees(monthly),
    total_payment: toRupees(total),
    total_interest: toRupees(interest),
    processing_fee: processingFee,
    gst_on_processing_fee: toRupees(gst),
    total_emi_cost: toRupees(emiCost),
    full_payment_net_cost: toRupees(fullNet),
    emi_additional_cost: toRupees(additional),
    is_emi_beneficial: additional < 0,
    recommendation_summary: additional < 0
      ? `EMI is cheaper by ₹${fmt(additional)} compared to full payment.`
      : additional === 0
        ? 'EMI and full payment have identical total cost.'
        : `Full payment saves ₹${fmt(additional)} compared to ${months}-month EMI `
          + `(including ₹${fmt(interest)} interest, ₹${fmt(fee + gst)} fees+GST, `
          + `and ₹${fmt(toPaise(foregoneCashback))} foregone benefits).`,
    break_even_months: null,
  }
}
