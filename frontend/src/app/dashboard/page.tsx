'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  CreditCard,
  Plus,
  Sparkles,
  Tag,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { PaymentMethodCard } from '@/components/ui/PaymentMethodCard'
import { OfferCard } from '@/components/ui/OfferCard'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { analyticsApi, offersApi } from '@/lib/api/endpoints'
import { getStoredToken } from '@/lib/api/client'
import { isDemoModeEnabled, useAuthStore } from '@/lib/stores/authStore'
import { useWalletStore } from '@/lib/stores/walletStore'
import type { DashboardAnalytics, Offer } from '@/lib/types'
import { formatINR } from '@/lib/utils'

export default function DashboardPage() {
  const { isAuthenticated, enterDemoMode } = useAuthStore()
  const { methods, fetchWallet } = useWalletStore()
  const [stats, setStats] = useState<DashboardAnalytics | null>(null)
  const [offers, setOffers] = useState<Offer[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const hasToken = Boolean(getStoredToken())

    const loadOffers = offersApi
      .list({ verified_only: true, limit: 4 })
      .then((r) => r.items)
      .catch(() => [])

    if (!hasToken) {
      loadOffers.then((off) => {
        if (!active) return
        setOffers(off)
        setStats(null)
        setLoading(false)
      })
      return () => {
        active = false
      }
    }

    Promise.all([
      fetchWallet(),
      analyticsApi.dashboard().catch(() => null),
      loadOffers,
    ]).then(([, dash, off]) => {
      if (!active) return
      setStats(dash)
      setOffers(off)
      setLoading(false)
    })
    return () => {
      active = false
    }
  }, [fetchWallet, isAuthenticated])

  return (
    <AppShell
      title="Dashboard"
      subtitle="See what you saved. Explore offers for your next purchase."
      actions={
        <Link href="/analyse">
          <Button size="sm" leftIcon={<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}>
            Analyse Purchase
          </Button>
        </Link>
      }
    >
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
        aria-labelledby="dashboard-hero-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="space-y-5 text-center sm:text-left max-w-3xl mx-auto sm:mx-auto sm:text-left">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
              Before You Pay
            </p>
            <h2
              id="dashboard-hero-heading"
              className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
            >
              About to make a purchase? Find the smartest way to pay in seconds.
            </h2>
            <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/70">
              Compares your credit cards, debit cards, UPI, wallets, and active offers after fees &amp; caps.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center gap-3 justify-center sm:justify-start">
              <Link href="/analyse">
                <Button
                  size="md"
                  className="min-h-[48px] px-7 whitespace-nowrap"
                  rightIcon={<ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
                >
                  Optimise Next Spend
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2 · #f5f5f7 parchment KPI bento grid */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          {loading ? (
            <div className="mx-auto max-w-2xl">
              <LoadingSkeleton rows={2} />
            </div>
          ) : stats ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 lg:gap-8">
              <MetricCard
                title="This Month's Savings"
                value={Number(stats.total_savings_this_month)}
                changeLabel={`${Number(stats.savings_rate_pct).toFixed(2)}% avg return`}
                accent="emerald"
                icon={<TrendingUp className="w-5 h-5" />}
              />
              <MetricCard
                title="Tracked Spending"
                value={Number(stats.total_spent_this_month)}
                changeLabel={`${stats.total_transactions} transactions`}
                accent="primary"
                icon={<Wallet className="w-5 h-5" />}
              />
              <MetricCard
                title="Instant Discounts"
                value={Number(stats.total_discounts_this_month)}
                changeLabel={`Cashback ${formatINR(Number(stats.total_cashback_this_month))}`}
                accent="primary"
                icon={<Tag className="w-5 h-5" />}
              />
              <MetricCard
                title="Potential Missed"
                value={Number(stats.missed_savings_estimate)}
                positive={false}
                changeLabel="Review in Missed Savings"
                accent="amber"
                icon={<AlertTriangle className="w-5 h-5" />}
              />
            </div>
          ) : (
            <Card variant="bordered" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#0071e3]">
                  Guest mode · Personal metrics need sign-in
                </p>
                <p className="text-footnote text-[#666666]">
                  Sign in to load your live savings ledger, wallet cards, and personalised fee-waiver breakdown.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                {isDemoModeEnabled && (
                  <Button size="sm" variant="secondary" onClick={() => void enterDemoMode()}>
                    Sign In
                  </Button>
                )}
                <Link href="/auth">
                  <Button size="sm">Sign In</Button>
                </Link>
              </div>
            </Card>
          )}
        </div>
      </section>

      {/* Band 3 · #ffffff pure white Wallet Overview */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex items-center justify-between gap-3 mb-8 sm:mb-10">
            <h2 className="text-headline flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#0071e3]" aria-hidden="true" />
              Smart Wallet ({methods.length})
            </h2>
            <div className="flex items-center gap-4">
              <Link
                href="/wallet/add"
                className="min-h-[36px] inline-flex items-center gap-1 text-[13px] font-semibold text-[#0071e3] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add Method
              </Link>
              <Link
                href="/wallet"
                className="min-h-[36px] inline-flex items-center text-[13px] font-medium text-[#666666] hover:text-[#1d1d1f]"
              >
                View All
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {methods.slice(0, 3).map((pm) => (
              <PaymentMethodCard key={pm.id} method={pm} compact />
            ))}
          </div>
        </div>
      </section>

      {/* Band 4 · #f5f5f7 parchment Active Offers */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex items-center justify-between gap-3 mb-8 sm:mb-10">
            <h2 className="text-headline">Verified Active Offers</h2>
            <Link
              href="/offers"
              className="min-h-[36px] inline-flex items-center text-[13px] font-semibold text-[#0071e3] hover:underline"
            >
              Explore All Offers <ArrowRight className="w-4 h-4 ml-1" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
            {offers.slice(0, 4).map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  )
}
