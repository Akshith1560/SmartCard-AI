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
  const { isAuthenticated, isOfflineFallback, enterDemoMode } = useAuthStore()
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
      subtitle="Your real-time payment savings & offer intelligence overview"
      actions={
        <Link href="/analyse">
          <Button size="sm" leftIcon={<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}>
            Analyse Purchase
          </Button>
        </Link>
      }
    >
      {/* Hero Quick Action — High-Contrast Liquid Glass Surface */}
      <Card
        variant="glass"
        className="relative overflow-hidden border border-primary-500/20 dark:border-white/15 bg-gradient-to-br from-white/95 via-white/90 to-primary-50/60 dark:from-zinc-900/95 dark:via-zinc-900/92 dark:to-primary-950/55"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-primary-700 dark:text-sky-300">
              Before You Pay
            </p>
            <h2 className="text-title-2 sm:text-title-1 text-slate-900 dark:text-zinc-50 leading-snug">
              About to make a purchase? Find the smartest way to pay in seconds.
            </h2>
            <p className="text-footnote sm:text-sm text-slate-700 dark:text-zinc-300 max-w-2xl">
              Compares your credit cards, debit cards, UPI, wallets, and active offers after fees &amp; caps.
            </p>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
            <Link href="/analyse" className="w-full sm:w-auto">
              <Button
                size="md"
                className="w-full sm:w-auto min-h-[46px] px-5 whitespace-nowrap"
                rightIcon={<ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
              >
                Optimise Next Spend
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-primary-700 dark:text-primary-300">
              {isOfflineFallback ? 'Offline Illustrative Preview' : 'Guest Mode · Personal Metrics Paused'}
            </p>
            <p className="text-footnote text-[rgb(var(--text-secondary))]">
              {isDemoModeEnabled
                ? 'Sign in or click Try Demo Account to load your real database savings ledger, wallet cards, and missed-savings breakdown.'
                : 'Sign in to load your persisted savings ledger, wallet cards, and missed-savings breakdown.'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {isDemoModeEnabled && (
              <Button size="sm" variant="secondary" onClick={() => void enterDemoMode()}>
                Try Demo Account
              </Button>
            )}
            <Link href="/auth">
              <Button size="sm">Sign In</Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Wallet Overview */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-headline flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
            Smart Wallet ({methods.length})
          </h2>
          <div className="flex items-center gap-4">
            <Link
              href="/wallet/add"
              className="min-h-[36px] inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add Method
            </Link>
            <Link
              href="/wallet"
              className="min-h-[36px] inline-flex items-center text-xs font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]"
            >
              View All
            </Link>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {methods.slice(0, 3).map((pm) => (
            <PaymentMethodCard key={pm.id} method={pm} compact />
          ))}
        </div>
      </section>

      {/* Active Offers Strip */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-headline">Verified Active Offers</h2>
          <Link
            href="/offers"
            className="min-h-[36px] inline-flex items-center text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
          >
            Explore All Offers →
          </Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {offers.slice(0, 4).map((offer) => (
            <OfferCard key={offer.id} offer={offer} />
          ))}
        </div>
      </section>
    </AppShell>
  )
}
