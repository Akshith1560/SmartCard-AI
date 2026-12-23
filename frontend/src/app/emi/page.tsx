'use client'

import React, { useEffect, useState } from 'react'
import { Calculator, CheckCircle2, XCircle } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { recommendationsApi } from '@/lib/api/endpoints'
import { computeEmiLocally } from '@/lib/finance/emi'
import type { EMIComparisonResponse } from '@/lib/types'
import { formatINR } from '@/lib/utils'

export default function EmiPage() {
  const [amount, setAmount] = useState(30000)
  const [months, setMonths] = useState(6)
  const [interestRate, setInterestRate] = useState(15)
  const [processingFee, setProcessingFee] = useState(299)
  const [foregoneCashback, setForegoneCashback] = useState(1500)
  const valid = amount >= 500 && interestRate >= 0 && interestRate <= 48 &&
    processingFee >= 0 && foregoneCashback >= 0 && foregoneCashback <= amount
  const inputs = JSON.stringify([amount, months, interestRate, processingFee, foregoneCashback])
  const [quote, setQuote] = useState<{ inputs: string; result: EMIComparisonResponse } | null>(null)

  useEffect(() => {
    if (!valid) return
    let active = true
    recommendationsApi.compareEmi({
      purchase_amount: amount,
      emi_months: months,
      annual_interest_rate: interestRate,
      processing_fee: processingFee,
      foregone_cashback: foregoneCashback,
    }).then((result) => {
      if (active) setQuote({ inputs, result })
    }).catch(() => {
      // The same reducing-balance calculation is available locally.
    })
    return () => { active = false }
  }, [valid, inputs, amount, months, interestRate, processingFee, foregoneCashback])

  const serverConfirmed = quote?.inputs === inputs
  const result = serverConfirmed ? quote.result :
    computeEmiLocally(amount, months, interestRate, processingFee, foregoneCashback)
  const noCost = computeEmiLocally(amount, months, 0, processingFee, foregoneCashback)

  return (
    <AppShell
      title="EMI Intelligence"
      subtitle="Compare Full Payment vs No-Cost EMI vs Regular EMI after interest, processing fee & 18% GST"
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-5 space-y-4 h-fit">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Calculator className="w-5 h-5 text-primary-500" />
            EMI Parameters
          </h2>

          <Input
            label="Purchase Amount (₹)"
            type="number"
            min="500"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value) || 0)}
          />

          <div className="space-y-2">
            <label className="block text-sm font-medium">Tenure (Months)</label>
            <div className="overflow-x-auto no-scrollbar">
              <SegmentedControl
                layoutId="emi-tenure"
                ariaLabel="EMI tenure in months"
                size="sm"
                value={String(months)}
                onChange={(m) => setMonths(Number(m))}
                options={[3, 6, 9, 12, 18, 24].map((m) => ({
                  value: String(m),
                  label: `${m}m`,
                }))}
              />
            </div>
          </div>

          <Input
            label="Regular EMI Interest Rate (% p.a.)"
            type="number"
            step="0.5"
            min="0"
            max="48"
            value={interestRate}
            onChange={(e) => setInterestRate(Number(e.target.value) || 0)}
          />

          <Input
            label="Bank Processing Fee (₹, ex-GST)"
            type="number"
            min="0"
            value={processingFee}
            onChange={(e) => setProcessingFee(Number(e.target.value) || 0)}
            hint={`18% GST adds ${formatINR(processingFee * 0.18)}`}
          />

          <Input
            label="Foregone Instant Discount / Cashback on EMI (₹)"
            type="number"
            min="0"
            value={foregoneCashback}
            onChange={(e) => setForegoneCashback(Number(e.target.value) || 0)}
          />
        </Card>

        {!valid ? (
          <Card className="lg:col-span-7 h-fit" role="status">
            Enter at least ₹500, a rate between 0% and 48%, and a benefit within the purchase amount. Fees must be zero or higher.
          </Card>
        ) : <div className="lg:col-span-7 space-y-4">
          <Card className="border-primary-500/35 bg-primary-50/50 dark:bg-primary-500/10 space-y-2">
            <Badge variant={result.is_emi_beneficial ? 'success' : 'primary'}>
              Verdict
            </Badge>
            <h3 className="text-headline">{result.recommendation_summary}</h3>
            <p className="mt-1 text-caption text-[rgb(var(--text-secondary))]" aria-live="polite">
              {serverConfirmed ? 'Confirmed by the SmartCard calculation service.' : 'Calculated on this device from your inputs; server confirmation pending.'}
            </p>
          </Card>

          <div className="grid sm:grid-cols-3 gap-4">
            <Card className="space-y-3 border-accent-500/30">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-accent-700 dark:text-accent-400">Full Payment</span>
                <CheckCircle2 className="w-4 h-4 text-accent-600 dark:text-accent-400" />
              </div>
              <p className="text-title-1 tabular-nums">{formatINR(result.full_payment_net_cost)}</p>
              <ul className="text-xs text-[rgb(var(--text-secondary))] space-y-1">
                <li>Upfront: {formatINR(amount)}</li>
                <li>Discount/CB kept: -{formatINR(foregoneCashback)}</li>
                <li>Interest &amp; Fees: ₹0</li>
              </ul>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-primary-600 dark:text-primary-400">No-Cost EMI</span>
                <Badge variant="info">{months}m</Badge>
              </div>
              <p className="text-title-1 tabular-nums">
                {formatINR(amount + noCost.total_emi_cost)}
              </p>
              <ul className="text-xs text-[rgb(var(--text-secondary))] space-y-1">
                <li>EMI/mo: {formatINR(noCost.monthly_emi)}</li>
                <li>Fee + 18% GST: {formatINR(noCost.processing_fee + noCost.gst_on_processing_fee)}</li>
                <li>Foregone benefit: {formatINR(foregoneCashback)}</li>
              </ul>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-warning-600 dark:text-amber-400">Regular EMI</span>
                <XCircle className="w-4 h-4 text-warning-600 dark:text-amber-400" />
              </div>
              <p className="text-title-1 tabular-nums">
                {formatINR(amount + result.total_emi_cost)}
              </p>
              <ul className="text-xs text-[rgb(var(--text-secondary))] space-y-1">
                <li>EMI/mo: {formatINR(result.monthly_emi)}</li>
                <li>Interest ({interestRate}%): {formatINR(result.total_interest)}</li>
                <li>Fee + GST: {formatINR(result.processing_fee + result.gst_on_processing_fee)}</li>
              </ul>
            </Card>
          </div>

          <Card className="space-y-2.5">
            <h4 className="text-sm font-semibold text-[rgb(var(--text-primary))]">True-Cost Delta Summary</h4>
            <div className="grid sm:grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3">
                <p className="text-[rgb(var(--text-secondary))]">Extra Cost of No-Cost EMI vs Full Pay</p>
                <p className="font-bold text-sm mt-0.5 text-[rgb(var(--text-primary))]">
                  {formatINR(Math.max(0, amount + noCost.total_emi_cost - result.full_payment_net_cost))}
                </p>
              </div>
              <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3">
                <p className="text-[rgb(var(--text-secondary))]">Extra Cost of Regular EMI vs Full Pay</p>
                <p className="font-bold text-sm mt-0.5 text-warning-600 dark:text-amber-400">
                  {formatINR(Math.max(0, amount + result.total_emi_cost - result.full_payment_net_cost))}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-[rgb(var(--text-secondary))]">
              Includes reducing-balance interest, bank processing fee, 18% GST on fees/interest, and any foregone upfront instant discount.
            </p>
          </Card>
        </div>}
      </div>
    </AppShell>
  )
}
