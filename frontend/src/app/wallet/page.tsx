'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { CreditCard, Plus, ShieldCheck, Smartphone, Wallet, X } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PaymentMethodCard } from '@/components/ui/PaymentMethodCard'
import { EmptyState, LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { useWalletStore } from '@/lib/stores/walletStore'
import type { PaymentMethod } from '@/lib/types'
import { formatINR } from '@/lib/utils'

const FILTERS = ['ALL', 'CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'WALLET', 'NET_BANKING'] as const

export default function WalletPage() {
  const { methods, isLoading, fetchWallet, removeMethod } = useWalletStore()
  const [filter, setFilter] = useState<string>('ALL')
  const [selected, setSelected] = useState<PaymentMethod | null>(null)

  useEffect(() => {
    fetchWallet()
  }, [fetchWallet])

  const filtered = filter === 'ALL' ? methods : methods.filter((m) => m.type === filter)

  return (
    <AppShell
      title="Smart Wallet"
      subtitle="Manage your payment rails securely — zero CVV, PIN, or full card numbers stored"
      actions={
        <Link href="/wallet/add">
          <Button size="sm" leftIcon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}>
            Add Payment Method
          </Button>
        </Link>
      }
    >
      <div className="rounded-[16px] border border-accent-500/25 bg-accent-500/10 px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-accent-800 dark:text-accent-300">
          <ShieldCheck className="w-5 h-5 text-accent-600 dark:text-accent-400 shrink-0" aria-hidden="true" />
          <span>
            Privacy-first inventory: SmartCard AI never collects CVV, PIN, OTP, or full 16-digit PANs.
          </span>
        </div>
        <Link href="/settings/privacy" className="text-xs font-semibold text-accent-700 dark:text-accent-300 hover:underline">
          Security Notice →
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
          options={FILTERS.map((f) => ({
            value: f,
            label: f === 'ALL' ? `All (${methods.length})` : f.replace('_', ' '),
          }))}
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No payment methods in this category"
          description="Add your credit card, debit card, UPI ID, or digital wallet to unlock personalised offer calculations."
          action={
            <Link href="/wallet/add">
              <Button leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}>Add Payment Method</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((pm) => (
            <PaymentMethodCard
              key={pm.id}
              method={pm}
              onSelect={setSelected}
              onRemove={removeMethod}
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
