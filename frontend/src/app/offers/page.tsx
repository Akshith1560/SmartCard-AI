'use client'

import React, { useEffect, useState } from 'react'
import { Search, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { OfferCard } from '@/components/ui/OfferCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { offersApi } from '@/lib/api/endpoints'
import type { Offer } from '@/lib/types'

export default function OffersPage() {
  const [offers, setOffers] = useState<Offer[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [offerType, setOfferType] = useState('')
  const [paymentRail, setPaymentRail] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [personalised, setPersonalised] = useState(false)
  const [verifiedOnly, setVerifiedOnly] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setFetchError(null)
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => offersApi
      .list({
        search: search || undefined,
        category: category || undefined,
        offer_type: offerType || undefined,
        payment_method_type: paymentRail || undefined,
        verified_only: verifiedOnly ? true : undefined,
        sort_by: sortBy,
        personalised,
        limit: 40,
      })
      .then((res) => { if (active) { setOffers(res.items); setFetchError(null) } })
      .catch(() => {
        if (active) {
          setFetchError('Offers could not be loaded. Check your connection and try again.')
          setOffers([])
        }
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
        timer = setTimeout(() => {
          if (document.visibilityState === 'visible') void refresh()
          else scheduleWhenVisible()
        }, 60000)
      })
    const scheduleWhenVisible = () => document.addEventListener('visibilitychange', resume)
    const resume = () => {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', resume)
      void refresh()
    }
    void refresh()
    return () => {
      active = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [search, category, offerType, paymentRail, sortBy, personalised, verifiedOnly])

  return (
    <AppShell
      title="Intelligent Offer Discovery"
      subtitle="Browse verified bank, merchant, UPI, debit & gift voucher offers with transparent conditions"
    >
      <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="sm:col-span-2 relative flex items-center">
          <Search className="w-4 h-4 absolute left-3.5 text-[rgb(var(--text-tertiary))] pointer-events-none" aria-hidden="true" />
          <input
            aria-label="Search offers"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Amazon, HDFC, Swiggy, UPI..."
            className="w-full min-h-[44px] rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] pl-10 pr-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600"
          />
        </div>
        <Select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {['ELECTRONICS', 'ECOMMERCE', 'FOOD', 'GROCERIES', 'TRAVEL', 'FASHION', 'ENTERTAINMENT', 'FUEL', 'UTILITIES'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
        <Select aria-label="Filter by payment method" value={paymentRail} onChange={(e) => setPaymentRail(e.target.value)}>
          <option value="">All Payment Methods</option>
          <option value="CREDIT_CARD">Credit Card</option>
          <option value="DEBIT_CARD">Debit Card</option>
          <option value="UPI">UPI</option>
          <option value="WALLET">Wallet / Gift Card</option>
          <option value="NET_BANKING">Net Banking</option>
        </Select>
        <Select aria-label="Filter by offer type" value={offerType} onChange={(e) => setOfferType(e.target.value)}>
          <option value="">All Offer Types</option>
          <option value="INSTANT_DISCOUNT">Instant Discount</option>
          <option value="CASHBACK">Cashback</option>
          <option value="REWARD_MULTIPLIER">Reward Multiplier</option>
          <option value="NO_COST_EMI">No-Cost EMI</option>
          <option value="GIFT_CARD">Gift Card</option>
          <option value="COUPON_CODE">Coupon Code</option>
        </Select>
        <Select aria-label="Sort offers" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="newest">Sort: Newest</option>
          <option value="highest_discount">Highest Cap / Value</option>
          <option value="expiring_soon">Expiring Soon</option>
        </Select>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full text-xs font-semibold transition-all focus-ring cursor-pointer ${
              verifiedOnly
                ? 'bg-emerald-600 text-white shadow-card'
                : 'bg-[rgb(var(--bg-surface))] hairline-border text-[rgb(var(--text-primary))] hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
            }`}
          >
            {verifiedOnly ? 'Verified Active Only' : 'Showing Verified + Unverified'}
          </button>
          <button
            type="button"
            onClick={() => setPersonalised((p) => !p)}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full text-xs font-semibold transition-all focus-ring cursor-pointer ${
              personalised
                ? 'bg-primary-600 text-white shadow-primary'
                : 'bg-[rgb(var(--bg-surface))] hairline-border text-[rgb(var(--text-primary))] hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Personalised for My Wallet
          </button>
        </div>
        <span className="text-xs font-medium text-[rgb(var(--text-secondary))] tabular-nums">
          {loading ? 'Loading offers…' : fetchError ? '' : `${offers.length} ${verifiedOnly ? 'verified active' : 'active'} offers shown`}
        </span>
      </div>
      {fetchError && (
        <div className="rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          {fetchError}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : fetchError ? null : offers.length === 0 ? (
        <EmptyState
          title="No matching offers found"
          description="Try broadening your category or payment rail filters."
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {offers.map((offer) => (
            <OfferCard key={offer.id} offer={offer} />
          ))}
        </div>
      )}
    </AppShell>
  )
}
