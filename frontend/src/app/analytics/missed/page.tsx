'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, ArrowRight, Info } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { analyticsApi } from '@/lib/api/endpoints'
import { formatDate, formatINR } from '@/lib/utils'

interface MissedItem {
  transaction_id: string
  transaction_at: string
  merchant: string
  amount: number
  used_method: string
  actual_benefit: number
  better_method: string
  relevant_offer: string
  potential_best_benefit: number
  potential_missed_savings: number
  classification: string
  reason: string
}

const FALLBACK_MISSED = {
  total_potential_missed_savings_inr: 1851.6,
  transactions_analysed: 7,
  opportunities_found: 2,
  disclaimer:
    'Historical estimates evaluate past transactions against current verified offer rules; exact historical bank promo windows may vary.',
  items: [
    {
      transaction_id: 'tx-1',
      transaction_at: new Date().toISOString(),
      merchant: 'Amazon India',
      amount: 24999,
      used_method: 'HDFC UPI (GPay)',
      actual_benefit: 0,
      better_method: 'HDFC Millennia',
      relevant_offer: '[Demo] 10% Instant Discount on HDFC Cards (Amazon)',
      potential_best_benefit: 1735,
      potential_missed_savings: 1735,
      classification: 'Historical Estimate',
      reason: 'Paid ₹24,999 via UPI instead of HDFC Millennia (10% instant discount capped at ₹1,500 + 1% base cashback).',
    },
    {
      transaction_id: 'tx-2',
      transaction_at: new Date().toISOString(),
      merchant: 'Swiggy',
      amount: 840,
      used_method: 'HDFC Platinum Debit',
      actual_benefit: 8.4,
      better_method: 'HDFC UPI / RuPay Code RUPAY125',
      relevant_offer: 'Flat ₹125 Off on Swiggy via RuPay',
      potential_best_benefit: 125,
      potential_missed_savings: 116.6,
      classification: 'Historical Estimate',
      reason: 'Using coupon RUPAY125 on ₹840 order could have saved ₹125 vs ₹8.40 debit cashback.',
    },
  ] as MissedItem[],
}

export default function MissedSavingsPage() {
  const [data, setData] = useState(FALLBACK_MISSED)
  const [loading, setLoading] = useState(true)
  const [isFallback, setIsFallback] = useState(false)

  useEffect(() => {
    analyticsApi
      .missedSavings()
      .then((res) => {
        setData(res as typeof FALLBACK_MISSED)
        setIsFallback(false)
      })
      .catch(() => {
        setData(FALLBACK_MISSED)
        setIsFallback(true)
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <AppShell
      title="Missed Savings Detector"
      subtitle="Transparent retrospective audit separating historical estimates from verified records"
      actions={
        <Link href="/analytics" className="min-h-[40px] px-3 rounded-[12px] inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:bg-primary-50/70 dark:hover:bg-primary-500/15 transition-colors focus-ring">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Analytics
        </Link>
      }
    >
      <Card className="border-amber-400/35 bg-amber-50/70 dark:bg-amber-500/10 flex items-start gap-3">
        <Info className="w-5 h-5 text-warning-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-amber-900 dark:text-amber-200">
          <p className="font-semibold">
            {isFallback ? 'Illustrative Offline Sample · Honesty & Classification Notice' : 'Honesty & Classification Notice'}
          </p>
          <p>{data.disclaimer}</p>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : (
        <div className="space-y-4">
          <Card className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-footnote text-[rgb(var(--text-secondary))]">Total Estimated Missed Savings</p>
              <p className="text-large-title text-warning-600 dark:text-amber-400 tabular-nums mt-0.5">
                {formatINR(data.total_potential_missed_savings_inr)}
              </p>
            </div>
            <Link
              href="/analyse"
              className="min-h-[44px] px-4 rounded-[12px] bg-primary-50/80 dark:bg-primary-500/15 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 dark:text-primary-400 hover:bg-primary-100/80 dark:hover:bg-primary-500/25 transition-colors focus-ring"
            >
              Check Before Next Spend <ArrowRight className="w-4 h-4" />
            </Link>
          </Card>

          {data.items.map((item) => (
            <Card key={item.transaction_id} className="space-y-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="warning">
                      <AlertTriangle className="w-3 h-3" /> {item.classification}
                    </Badge>
                    <span className="text-caption text-[rgb(var(--text-secondary))]">{formatDate(item.transaction_at)}</span>
                  </div>
                  <h3 className="mt-1.5 text-headline">
                    {item.merchant} · {formatINR(item.amount)}
                  </h3>
                </div>
                <div className="text-right">
                  <p className="text-caption text-[rgb(var(--text-secondary))]">Est. Missed Benefit</p>
                  <p className="text-title-2 font-bold text-warning-600 dark:text-amber-400 tabular-nums">
                    +{formatINR(item.potential_missed_savings)}
                  </p>
                </div>
              </div>
              <p className="text-sm text-[rgb(var(--text-secondary))]">{item.reason}</p>
              <div className="text-xs text-[rgb(var(--text-secondary))] flex flex-wrap gap-4 pt-2.5 border-t border-[rgb(var(--separator)/var(--separator-alpha))]">
                <span>Used: <strong className="text-[rgb(var(--text-primary))]">{item.used_method}</strong></span>
                <span>Better Eligible Option: <strong className="text-accent-700 dark:text-accent-400">{item.better_method}</strong></span>
                <span>Offer: {item.relevant_offer}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  )
}
