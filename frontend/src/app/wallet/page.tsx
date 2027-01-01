'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { CreditCard, Plus, ShieldCheck, Smartphone, Wallet, X, ArrowUpRight } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { SpatialWalletStage } from '@/components/spatial/SpatialWalletStage'
import { useAuthStore } from '@/lib/stores/authStore'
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
  const destination = account ? '/wallet/add' : '/auth?next=wallet'
  const [removeError, setRemoveError] = useState('')
  const [filter, setFilter] = useState<string>('ALL')
  const [selected, setSelected] = useState<PaymentMethod | null>(null)

  useEffect(() => {
    fetchWallet()
  }, [fetchWallet, account?.id])

  const filtered = filter === 'ALL' ? methods : methods.filter((m) => m.type === filter)

  return (
    <AppShell title="Wallet" subtitle="Your payment methods">
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-32"
        aria-labelledby="wallet-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 lg:items-center lg:gap-12">
            <div className="space-y-5">
              <h2
                id="wallet-heading"
                className="text-[clamp(40px,7vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
              >
                Your wallet
              </h2>
              <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/70">
                Keep your cards, UPI and digital wallets together. Compare them before you pay.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  href={destination}
                  className="inline-flex items-center gap-2 min-h-[48px] rounded-full bg-[#0071e3] px-7 py-2.5 text-xs font-semibold text-white tracking-tight whitespace-nowrap hover:bg-[#005bb5] focus-visible:outline-2 focus-visible:outline-[#0071e3] focus-visible:outline-offset-2"
                >
                  <Plus size={17} aria-hidden="true" />
                  {account ? 'Add a method' : 'Set up wallet'}
                </Link>
                <Link
                  href="/analyse"
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0071e3] hover:underline focus-visible:outline-2 focus-visible:outline-[#0071e3] focus-visible:outline-offset-2"
                >
                  Compare payments <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <div className="mt-12 lg:mt-0">
              <SpatialWalletStage activeMethod={selected ?? methods[0] ?? null} methodCount={methods.length} />
            </div>
          </div>
        </div>
      </section>

      {/* Band 2 · #ffffff pure white Payment methods */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="flex items-baseline justify-between gap-4 mb-8 sm:mb-10">
            <h2 className="text-[clamp(28px,5vw,40px)] font-semibold leading-[1.1] tracking-tight">
              Payment methods
            </h2>
            <Link
              href="/settings/privacy"
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#666666] hover:text-[#1d1d1f] focus-visible:outline-2 focus-visible:outline-[#0071e3] focus-visible:outline-offset-2"
            >
              <ShieldCheck size={15} aria-hidden="true" /> Privacy
            </Link>
          </div>

          {/* Category Filter */}
          <div className="overflow-x-auto no-scrollbar pb-1 mb-10 sm:mb-12">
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
            <EmptyState
              title="Wallet unavailable"
              description={loadError}
              action={<button className="focus-visible:outline-2 focus-visible:outline-[#0071e3] focus-visible:outline-offset-2 font-semibold" onClick={fetchWallet}>Try again</button>}
            />
          ) : isLoading ? (
            <LoadingSkeleton rows={2} />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={filter === 'ALL' ? 'Your methods will appear here' : 'No methods in this category'}
              description={
                filter === 'ALL'
                  ? 'Save a method to compare its rewards at checkout. You can add a card using its name and optionally its last four digits.'
                  : 'Choose All to see the rest of your wallet.'
              }
              action={
                filter !== 'ALL' ? (
                  <button
                    className="focus-visible:outline-2 focus-visible:outline-[#0071e3] focus-visible:outline-offset-2 text-sm font-semibold"
                    onClick={() => setFilter('ALL')}
                  >
                    View all methods
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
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
        </div>
      </section>

      {/* Band 3 · #f5f5f7 parchment selected card detail */}
      {selected && (
        <section
          className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <Card variant="elevated" className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {selected.type === 'UPI' ? (
                    <Smartphone className="w-5 h-5 text-[#0071e3]" aria-hidden="true" />
                  ) : selected.type === 'WALLET' ? (
                    <Wallet className="w-5 h-5 text-[#0071e3]" aria-hidden="true" />
                  ) : (
                    <CreditCard className="w-5 h-5 text-[#0071e3]" aria-hidden="true" />
                  )}
                  <h3 className="text-headline">{selected.nickname || selected.card_product?.name}</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close card details"
                  onClick={() => setSelected(null)}
                  className="min-w-[36px] min-h-[36px] rounded-full bg-black/[0.08] inline-flex items-center justify-center text-[#666666] hover:text-[#1d1d1f] focus-visible:outline-2 focus-visible:outline-[#0071e3] focus-visible:outline-offset-2"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-caption text-[#666666]">Issuing Bank</p>
                  <p className="font-semibold">{selected.bank?.name || 'Generic / UPI'}</p>
                </div>
                <div>
                  <p className="text-caption text-[#666666]">Annual Spend YTD</p>
                  <p className="font-semibold tabular-nums">{formatINR(Number(selected.annual_spend_ytd))}</p>
                </div>
                <div>
                  <p className="text-caption text-[#666666]">Reward Balance</p>
                  <p className="font-semibold tabular-nums">{selected.reward_points_balance.toLocaleString()} pts</p>
                </div>
                <div>
                  <p className="text-caption text-[#666666]">Fee Waiver Target</p>
                  <p className="font-semibold tabular-nums">
                    {selected.card_product?.annual_fee_waiver_spend
                      ? formatINR(Number(selected.card_product.annual_fee_waiver_spend))
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </section>
      )}
    </AppShell>
  )
}
