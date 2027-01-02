'use client'

import React, { useEffect, useState } from 'react'
import { AlertCircle, Award, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { rewardsApi } from '@/lib/api/endpoints'
import { formatINR } from '@/lib/utils'

interface CardRewardRow {
  payment_method_id: string
  name: string
  bank_name: string
  reward_type: string
  points_balance: number
  point_value_inr: number
  realisable_value_inr: number
  expiry_months?: number | null
  redemption_restrictions?: string
  annual_fee: number
  annual_fee_waiver_spend?: number | null
  annual_spend_ytd: number
  waiver_progress_pct: number
  remaining_for_waiver: number
  net_annual_value_inr: number
}

interface RewardsOverviewData {
  total_points: number
  total_realisable_value_inr: number
  total_annual_fees_inr: number
  net_annual_portfolio_value_inr: number
  cards: CardRewardRow[]
  expiring_alerts: { card_name: string; points: number; estimated_value_inr: number; note: string }[]
}

const FALLBACK_REWARDS: RewardsOverviewData = {
  total_points: 5090,
  total_realisable_value_inr: 2496.5,
  total_annual_fees_inr: 1999,
  net_annual_portfolio_value_inr: 497.5,
  cards: [
    {
      payment_method_id: 'pm-1',
      name: 'HDFC Millennia',
      bank_name: 'HDFC Bank',
      reward_type: 'CASHBACK',
      points_balance: 3240,
      point_value_inr: 1,
      realisable_value_inr: 2754,
      expiry_months: 24,
      redemption_restrictions: 'Cashback points cap ₹1,000/month',
      annual_fee: 1000,
      annual_fee_waiver_spend: 100000,
      annual_spend_ytd: 78500,
      waiver_progress_pct: 78.5,
      remaining_for_waiver: 21500,
      net_annual_value_inr: 1754,
    },
    {
      payment_method_id: 'pm-3',
      name: 'SBI Cashback Card',
      bank_name: 'State Bank of India',
      reward_type: 'CASHBACK',
      points_balance: 0,
      point_value_inr: 1,
      realisable_value_inr: 0,
      expiry_months: 24,
      redemption_restrictions: 'Auto statement credit monthly',
      annual_fee: 999,
      annual_fee_waiver_spend: 200000,
      annual_spend_ytd: 164000,
      waiver_progress_pct: 82.0,
      remaining_for_waiver: 36000,
      net_annual_value_inr: -999,
    },
  ],
  expiring_alerts: [
    {
      card_name: 'HDFC Millennia',
      points: 3240,
      estimated_value_inr: 2754,
      note: 'Points expire after 24 months — redeem against statement before cycle close.',
    },
  ],
}

export default function RewardsPage() {
  const EMPTY_REWARDS: RewardsOverviewData = {
    total_points: 0,
    total_realisable_value_inr: 0,
    total_annual_fees_inr: 0,
    net_annual_portfolio_value_inr: 0,
    cards: [],
    expiring_alerts: [],
  }
  const [data, setData] = useState<RewardsOverviewData>(EMPTY_REWARDS)
  const [loading, setLoading] = useState(true)
  const [isFallback, setIsFallback] = useState(false)

  useEffect(() => {
    rewardsApi
      .overview()
      .then((res) => {
        setData(res as unknown as RewardsOverviewData)
        setIsFallback(false)
      })
      .catch(() => {
        setData(EMPTY_REWARDS)
        setIsFallback(true)
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <AppShell
      title="Rewards & Annual Fee Intelligence"
      subtitle="Conservative point valuations, expiry alerts, and annual fee waiver milestones"
    >
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <>
          {isFallback && (
            <div role="status" className="rounded-[14px] border border-amber-500/30 bg-amber-50/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              <strong>Sign in required:</strong> Sign in and add your cards in Smart Wallet to track live reward points, expiry alerts, and annual fee waiver milestones.
            </div>
          )}
          {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
          <section
            className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
            aria-labelledby="rewards-hero-heading"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
              <div className="space-y-5 text-center sm:text-left max-w-3xl mx-auto sm:mx-auto sm:text-left">
                <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
                  Rewards & Annual Fee Intelligence
                </p>
                <h1
                  id="rewards-hero-heading"
                  className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
                >
                  Conservative point value, real milestones
                </h1>
                <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/75">
                  Point valuations, expiry alerts, and annual fee waiver progress across every card in your wallet.
                </p>
              </div>
            </div>
          </section>

          {/* Band 2 · #f5f5f7 studio light gray KPI bento + expiry alerts */}
          <section
            className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-8">
              <div className="grid sm:grid-cols-3 gap-4">
                <MetricCard
                  title="Total Reward Points"
                  value={data.total_points}
                  isCurrency={false}
                  suffix=" pts"
                  accent="primary"
                  icon={<Award className="w-5 h-5" />}
                />
                <MetricCard
                  title="Realisable Point Value"
                  value={data.total_realisable_value_inr}
                  changeLabel="Conservative 85% realisability"
                  accent="emerald"
                />
                <MetricCard
                  title="Annual Fees Tracked"
                  value={data.total_annual_fees_inr}
                  positive={false}
                  changeLabel="Before fee-waiver milestones"
                  accent="amber"
                />
              </div>

              {data.expiring_alerts.length > 0 && (
                <Card
                  variant="glass"
                  className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-2 mt-8 sm:mt-0"
                >
                  <h2 className="text-sm font-semibold text-warning-600 dark:text-amber-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> Points &amp; Fee Reminders
                  </h2>
                  {data.expiring_alerts.map((al, i) => (
                    <p key={i} className="text-xs text-amber-900 dark:text-amber-200">
                      <strong>{al.card_name}:</strong> {al.points.toLocaleString('en-IN')} pts (≈{formatINR(al.estimated_value_inr)}) — {al.note}
                    </p>
                  ))}
                </Card>
              )}
            </div>
          </section>

          {/* Band 3 · #ffffff pure white card portfolio */}
          <section
            className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
            aria-label="Card reward portfolio and annual fee waiver milestones"
          >
            <div className="mx-auto max-w-6xl px-4 sm:px-8">
              <div className={`grid gap-4 ${data.cards.length <= 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
                {data.cards.map((c) => (
                  <Card key={c.payment_method_id} className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-caption text-[rgb(var(--text-secondary))]">{c.bank_name}</p>
                        <h3 className="text-headline">{c.name}</h3>
                      </div>
                      <Badge variant={c.net_annual_value_inr >= 0 ? 'success' : 'warning'}>
                        Net Value: {formatINR(c.net_annual_value_inr)}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-xs hairline-border bg-[rgb(var(--bg-surface-sub))] p-3.5 rounded-[14px]">
                      <div>
                        <p className="text-[rgb(var(--text-secondary))]">Points Balance</p>
                        <p className="font-semibold tabular-nums mt-0.5">{c.points_balance.toLocaleString('en-IN')}</p>
                      </div>
                      <div>
                        <p className="text-[rgb(var(--text-secondary))]">Est. Cash Value</p>
                        <p className="font-semibold tabular-nums mt-0.5">{formatINR(c.realisable_value_inr)}</p>
                      </div>
                      <div>
                        <p className="text-[rgb(var(--text-secondary))]">Annual Fee</p>
                        <p className="font-semibold tabular-nums mt-0.5">
                          {c.annual_fee === 0 ? 'Free' : formatINR(c.annual_fee)}
                        </p>
                      </div>
                    </div>

                    {c.annual_fee_waiver_spend && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-[rgb(var(--text-secondary))]">Fee-Waiver Milestone</span>
                          <span className="font-semibold tabular-nums">
                            {formatINR(c.annual_spend_ytd)} / {formatINR(c.annual_fee_waiver_spend)} ({c.waiver_progress_pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[rgb(var(--bg-control))] overflow-hidden">
                          <div
                            className="h-full rounded-full gradient-primary transition-all duration-500 ease-apple"
                            style={{ width: `${Math.min(100, c.waiver_progress_pct)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-[rgb(var(--text-secondary))]">
                          {c.remaining_for_waiver > 0
                            ? `Spend ${formatINR(c.remaining_for_waiver)} more to waive renewal fee.`
                            : 'Annual fee waiver threshold achieved!'}
                        </p>
                      </div>
                    )}

                    {c.redemption_restrictions && (
                      <p className="text-xs text-[rgb(var(--text-secondary))] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-accent-600 dark:text-accent-400 shrink-0" />
                        {c.redemption_restrictions}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </AppShell>
  )
}
