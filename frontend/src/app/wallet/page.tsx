'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { CreditCard, Plus, ShieldCheck, Smartphone, Wallet, X, ArrowUpRight } from 'lucide-react'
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
  { value: 'ALL', label: 'All' }, { value: 'CREDIT_CARD', label: 'Credit' },
  { value: 'DEBIT_CARD', label: 'Debit' }, { value: 'UPI', label: 'UPI' },
  { value: 'WALLET', label: 'Digital wallets' }, { value: 'NET_BANKING', label: 'Net banking' },
]

export default function WalletPage() {
  const { methods, isLoading, loadError, fetchWallet, removeMethod } = useWalletStore()
  const account = useAuthStore((state) => state.user)
  const offline = useAuthStore((state) => state.isOfflineFallback)
  const destination = account ? '/wallet/add' : '/auth?next=wallet'
  const [removeError, setRemoveError] = useState('')
  const [filter, setFilter] = useState<string>('ALL')
  const [selected, setSelected] = useState<PaymentMethod | null>(null)

  useEffect(() => {
    fetchWallet()
  }, [fetchWallet, account?.id, offline])

  const filtered = filter === 'ALL' ? methods : methods.filter((m) => m.type === filter)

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
            <Link href="/analyse" className="inline-flex items-center gap-1 text-sm font-semibold text-white focus-ring rounded-lg py-3">
              Compare payments <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className={styles.art}>
          <SpatialWalletStage activeMethod={selected ?? methods[0] ?? null} methodCount={methods.length} />
        </div>
      </section>

      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">Payment methods</h2>
        <Link href="/settings/privacy" className="inline-flex items-center gap-1.5 text-xs font-medium text-[rgb(var(--text-secondary))] focus-ring">
          <ShieldCheck size={15} aria-hidden="true" /> Privacy
        </Link>
      </div>

      {/* Category Filter */}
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

      {removeError && <p role="alert">{removeError}</p>}
      {loadError ? (
        <EmptyState title="Wallet unavailable" description={loadError} action={<button className="focus-ring font-semibold" onClick={fetchWallet}>Try again</button>} />
      ) : isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={filter === 'ALL' ? 'Your methods will appear here' : 'No methods in this category'}
          description={filter === 'ALL' ? 'Save a method to compare its rewards at checkout. You can add a card using its name and optionally its last four digits.' : 'Choose All to see the rest of your wallet.'}
          action={filter !== 'ALL' ? <button className="focus-ring text-sm font-semibold" onClick={() => setFilter('ALL')}>View all methods</button> : undefined}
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
            <div className="flex items-center gap-2.5">
              {selected.type === 'UPI' ? (
                <Smartphone className="w-5 h-5 text-primary-600 dark:text-primary-400" aria-hidden="true" />
              ) : selected.type === 'WALLET' ? (
                <Wallet className="w-5 h-5 text-primary-600 dark:text-primary-400" aria-hidden="true" />
              ) : (
                <CreditCard className="w-5 h-5 text-primary-600 dark:text-primary-400" aria-hidden="true" />
              )}
              <h3 className="text-headline">{selected.nickname || selected.card_product?.name}</h3>
            </div>
            <button
              type="button"
              aria-label="Close card details"
              onClick={() => setSelected(null)}
              className="min-w-[36px] min-h-[36px] rounded-full bg-black/[0.05] dark:bg-white/[0.08] inline-flex items-center justify-center text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] focus-ring"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid sm:grid-cols-4 gap-4 text-sm">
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
                  : 'N/A'}
              </p>
            </div>
          </div>
        </Card>
      )}
    </AppShell>
  )
}
