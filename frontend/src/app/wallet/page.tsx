'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowUpRight,
  Award,
  CreditCard,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { SpatialWalletStage } from '@/components/spatial/SpatialWalletStage'
import { useAuthStore } from '@/lib/stores/authStore'
import styles from './Wallet.module.css'
import { Card } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PaymentMethodCard } from '@/components/ui/PaymentMethodCard'
import { EmptyState, LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { useWalletStore } from '@/lib/stores/walletStore'
import type { PaymentMethod } from '@/lib/types'
import { formatINR } from '@/lib/utils'

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'CREDIT_CARD', label: 'Credit' },
  { value: 'DEBIT_CARD', label: 'Debit' },
  { value: 'UPI', label: 'UPI' },
  { value: 'WALLET', label: 'Digital wallets' },
  { value: 'NET_BANKING', label: 'Net banking' },
]

type SortKey = 'default' | 'spend' | 'points'

export default function WalletPage() {
  const { methods, isLoading, loadError, fetchWallet, removeMethod } = useWalletStore()
  const account = useAuthStore((state) => state.user)
  const destination = account ? '/wallet/add' : '/auth?next=wallet'
  const [removeError, setRemoveError] = useState('')
  const [filter, setFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<SortKey>('default')
  const [selected, setSelected] = useState<PaymentMethod | null>(null)

  useEffect(() => {
    fetchWallet()
  }, [fetchWallet, account?.id])

  const portfolioStats = useMemo(() => {
    let totalPoints = 0
    let totalSpendYtd = 0
    let zeroFeeCount = 0

    for (const m of methods) {
      totalPoints += Number(m.reward_points_balance || 0)
      totalSpendYtd += Number(m.annual_spend_ytd || 0)
      const isZeroFee =
        !m.card_product ||
        m.card_product.is_lifetime_free ||
        Number(m.card_product.annual_fee || 0) === 0
      if (isZeroFee) zeroFeeCount += 1
    }

    return {
      totalMethods: methods.length,
      totalPoints,
      totalSpendYtd,
      zeroFeeCount,
    }
  }, [methods])

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const base = methods.filter((m) => {
      if (filter !== 'ALL' && m.type !== filter) return false
      if (!q) return true
      const haystack = [
        m.nickname,
        m.bank?.name,
        m.bank?.short_name,
        m.card_product?.name,
        m.network,
        m.last4,
        m.type,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })

    if (sortBy === 'spend') {
      return [...base].sort((a, b) => Number(b.annual_spend_ytd || 0) - Number(a.annual_spend_ytd || 0))
    }
    if (sortBy === 'points') {
      return [...base].sort(
        (a, b) => Number(b.reward_points_balance || 0) - Number(a.reward_points_balance || 0)
      )
    }
    return base
  }, [methods, filter, searchQuery, sortBy])

  const waiverProgress = useMemo(() => {
    if (!selected?.card_product?.annual_fee_waiver_spend) return null
    const target = Number(selected.card_product.annual_fee_waiver_spend)
    if (!Number.isFinite(target) || target <= 0) return null
    const spend = Number(selected.annual_spend_ytd || 0)
    const pct = Math.min(100, Math.max(0, (spend / target) * 100))
    const remaining = Math.max(0, target - spend)
    return { target, spend, pct, remaining }
  }, [selected])

  return (
    <AppShell title="Wallet" subtitle="Your payment methods">
      <section className={styles.studio} aria-labelledby="wallet-heading">
        <div>
          <h2 id="wallet-heading">Your wallet</h2>
          <p>Keep your cards, UPI and digital wallets together. Compare them before you pay.</p>
          <div className="flex flex-wrap items-center gap-4 mt-6">
            <Link href={destination} className={styles.action + ' focus-ring'}>
              <Plus size={17} aria-hidden="true" /> {account ? 'Add a method' : 'Set up wallet'}
            </Link>
            <Link
              href="/analyse"
              className="inline-flex items-center gap-1 text-sm font-semibold text-white focus-ring rounded-lg py-3"
            >
              Compare payments <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className={styles.art}>
          <SpatialWalletStage activeMethod={selected ?? methods[0] ?? null} methodCount={methods.length} />
        </div>
      </section>

      {/* Live Wallet Portfolio Intelligence Strip */}
      {!isLoading && methods.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sc-scroll-card rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-zinc-900/80 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[rgb(var(--text-secondary))]">
              Active Rails
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[rgb(var(--text-primary))]">
              {portfolioStats.totalMethods}
            </p>
          </div>
          <div className="sc-scroll-card rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-zinc-900/80 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[rgb(var(--text-secondary))]">
              Reward Points
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1.5">
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
              {portfolioStats.totalPoints.toLocaleString()}
            </p>
          </div>
          <div className="sc-scroll-card rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-zinc-900/80 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[rgb(var(--text-secondary))]">
              Tracked Spend YTD
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[rgb(var(--text-primary))]">
              {formatINR(portfolioStats.totalSpendYtd)}
            </p>
          </div>
          <div className="sc-scroll-card rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-zinc-900/80 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[rgb(var(--text-secondary))]">
              Zero-Fee / LTF
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {portfolioStats.zeroFeeCount} / {portfolioStats.totalMethods}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-2xl font-semibold tracking-tight">Payment methods</h2>
          <span className="rounded-full bg-black/[0.05] dark:bg-white/[0.08] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[rgb(var(--text-secondary))]">
            {filtered.length}
          </span>
        </div>
        <Link
          href="/settings/privacy"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] focus-ring"
        >
          <ShieldCheck size={15} aria-hidden="true" /> Zero CVV / PIN / PAN Privacy
        </Link>
      </div>

      {/* Category Filter + Instant Search & Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="overflow-x-auto no-scrollbar pb-1">
          <SegmentedControl
            layoutId="wallet-rail-filter"
            size="sm"
            value={filter}
            onChange={setFilter}
            ariaLabel="Filter payment rails"
            options={FILTERS}
          />
        </div>

        {methods.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial min-w-[200px]">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[rgb(var(--text-tertiary))] pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search payment methods"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search bank, card, last 4..."
                className="w-full min-h-[38px] rounded-xl control-border bg-[rgb(var(--bg-surface))] pl-8 pr-3 text-xs focus-ring"
              />
            </div>

            <select
              aria-label="Sort payment methods"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="min-h-[38px] rounded-xl control-border bg-[rgb(var(--bg-surface))] px-3 text-xs font-medium focus-ring"
            >
              <option value="default">Sort: Default</option>
              <option value="spend">Sort: Highest YTD Spend</option>
              <option value="points">Sort: Most Points</option>
            </select>
          </div>
        )}
      </div>

      {removeError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{removeError}</p>}
      {loadError ? (
        <EmptyState
          title="Wallet unavailable"
          description={loadError}
          action={
            <button className="focus-ring font-semibold" onClick={fetchWallet}>
              Try again
            </button>
          }
        />
      ) : isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={filter === 'ALL' && !searchQuery ? 'Your methods will appear here' : 'No matching payment methods'}
          description={
            filter === 'ALL' && !searchQuery
              ? 'Save a method to compare its rewards at checkout. You can add a card using its name and optionally its last four digits.'
              : 'Clear your search or choose All to see the rest of your wallet.'
          }
          action={
            filter !== 'ALL' || searchQuery ? (
              <button
                className="focus-ring text-sm font-semibold"
                onClick={() => {
                  setFilter('ALL')
                  setSearchQuery('')
                }}
              >
                Reset filters
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((pm) => (
            <PaymentMethodCard
              key={pm.id}
              method={pm}
              onSelect={setSelected}
              onRemove={async (id) => {
                setRemoveError('')
                try {
                  await removeMethod(id)
                  if (selected?.id === id) setSelected(null)
                } catch {
                  setRemoveError('Could not remove the payment method. Try again.')
                }
              }}
            />
          ))}
        </div>
      )}

      {selected && (
        <Card variant="elevated" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {selected.type === 'UPI' ? (
                <Smartphone className="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
              ) : selected.type === 'WALLET' ? (
                <Wallet className="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
              ) : (
                <CreditCard className="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <h3 className="text-headline truncate">
                  {selected.nickname || selected.card_product?.name}
                </h3>
                <p className="text-xs text-[rgb(var(--text-secondary))]">
                  {selected.bank?.name || 'Generic / UPI'} · {selected.network || selected.type.replace('_', ' ')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/analyse"
                className="inline-flex items-center gap-1 rounded-xl bg-primary-600 hover:bg-primary-500 text-white px-3 py-1.5 text-xs font-semibold transition-colors focus-ring"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Optimise Spend
              </Link>
              <button
                type="button"
                aria-label="Close card details"
                onClick={() => setSelected(null)}
                className="min-w-[36px] min-h-[36px] rounded-full bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] focus-ring"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-caption text-[rgb(var(--text-secondary))]">Issuing Bank</p>
              <p className="font-semibold">{selected.bank?.name || 'Generic / UPI'}</p>
            </div>
            <div>
              <p className="text-caption text-[rgb(var(--text-secondary))]">Annual Spend YTD</p>
              <p className="font-semibold tabular-nums">{formatINR(Number(selected.annual_spend_ytd))}</p>
            </div>
            <div>
              <p className="text-caption text-[rgb(var(--text-secondary))]">Reward Balance</p>
              <p className="font-semibold tabular-nums">{selected.reward_points_balance.toLocaleString()} pts</p>
            </div>
            <div>
              <p className="text-caption text-[rgb(var(--text-secondary))]">Fee Waiver Target</p>
              <p className="font-semibold tabular-nums">
                {selected.card_product?.annual_fee_waiver_spend
                  ? formatINR(Number(selected.card_product.annual_fee_waiver_spend))
                  : selected.card_product?.is_lifetime_free
                    ? 'Lifetime Free'
                    : 'N/A'}
              </p>
            </div>
          </div>

          {/* Visual Fee-Waiver Milestone Bar */}
          {waiverProgress && (
            <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/70 dark:border-white/[0.06] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[rgb(var(--text-primary))]">
                  Annual Fee Waiver Progress
                </span>
                <span className="font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {waiverProgress.pct.toFixed(1)}%
                  {waiverProgress.remaining > 0
                    ? ` · ${formatINR(waiverProgress.remaining)} left`
                    : ' · Milestone Met!'}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  style={{ width: `${waiverProgress.pct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400 transition-[width] duration-300"
                />
              </div>
            </div>
          )}
        </Card>
      )}
    </AppShell>
  )
}
