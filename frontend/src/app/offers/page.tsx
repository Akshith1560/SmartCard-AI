'use client'

import React, { useEffect, useState } from 'react'
import { ArrowDown, Search, Sparkles } from 'lucide-react'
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
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
        aria-labelledby="offers-hero-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="space-y-5 text-center sm:text-left max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
              Verified Offers
            </p>
            <h2
              id="offers-hero-heading"
              className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
            >
              Intelligent Offer Discovery
            </h2>
            <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/75">
              Browse verified bank, merchant, UPI, debit &amp; gift voucher offers with transparent conditions
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center gap-3 justify-center sm:justify-start">
              <a
                href="#offers-grid"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
              >
                Explore Active Offers
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <span className="inline-flex items-center min-h-[48px] px-5 rounded-full border border-white/15 bg-white/[0.06] text-[13px] font-medium text-white/85 tabular-nums">
                {loading
                  ? 'Loading offers…'
                  : fetchError
                  ? 'Temporarily unavailable'
                  : `${offers.length} ${verifiedOnly ? 'verified active' : 'active'} offers`}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2 · #f5f5f7 studio light gray filter & search band */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-12 sm:py-16"
        aria-label="Filter offers"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-5">
          <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="sm:col-span-2 relative flex items-center">
              <Search className="w-4 h-4 absolute left-4 text-[#7a7a7a] pointer-events-none" aria-hidden="true" />
              <input
                aria-label="Search offers"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Amazon, HDFC, Swiggy, UPI..."
                className="w-full min-h-[46px] rounded-full border border-[#e0e0e0] bg-white pl-11 pr-4 text-[14px] text-[#1d1d1f] placeholder:text-[#7a7a7a] focus-ring"
              />
            </div>
            <Select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-full bg-white border-[#e0e0e0] text-[#1d1d1f] min-h-[46px]"
            >
              <option value="">All Categories</option>
              {['ELECTRONICS', 'ECOMMERCE', 'FOOD', 'GROCERIES', 'TRAVEL', 'FASHION', 'ENTERTAINMENT', 'FUEL', 'UTILITIES'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Select
              aria-label="Filter by payment method"
              value={paymentRail}
              onChange={(e) => setPaymentRail(e.target.value)}
              className="rounded-full bg-white border-[#e0e0e0] text-[#1d1d1f] min-h-[46px]"
            >
              <option value="">All Payment Methods</option>
              <option value="CREDIT_CARD">Credit Card</option>
              <option value="DEBIT_CARD">Debit Card</option>
              <option value="UPI">UPI</option>
              <option value="WALLET">Wallet / Gift Card</option>
              <option value="NET_BANKING">Net Banking</option>
            </Select>
            <Select
              aria-label="Filter by offer type"
              value={offerType}
              onChange={(e) => setOfferType(e.target.value)}
              className="rounded-full bg-white border-[#e0e0e0] text-[#1d1d1f] min-h-[46px]"
            >
              <option value="">All Offer Types</option>
              <option value="INSTANT_DISCOUNT">Instant Discount</option>
              <option value="CASHBACK">Cashback</option>
              <option value="REWARD_MULTIPLIER">Reward Multiplier</option>
              <option value="NO_COST_EMI">No-Cost EMI</option>
              <option value="GIFT_CARD">Gift Card</option>
              <option value="COUPON_CODE">Coupon Code</option>
            </Select>
            <Select
              aria-label="Sort offers"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-full bg-white border-[#e0e0e0] text-[#1d1d1f] min-h-[46px]"
            >
              <option value="newest">Sort: Newest</option>
              <option value="highest_discount">Highest Cap / Value</option>
              <option value="expiring_soon">Expiring Soon</option>
            </Select>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                aria-pressed={verifiedOnly}
                onClick={() => setVerifiedOnly((v) => !v)}
                className={`inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full text-[13px] font-semibold active:scale-95 transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring cursor-pointer ${
                  verifiedOnly
                    ? 'bg-[#1d1d1f] text-white'
                    : 'bg-white border border-[#e0e0e0] text-[#1d1d1f] hover:bg-[#fafafc]'
                }`}
              >
                {verifiedOnly ? 'Verified Active Only' : 'Showing Verified + Unverified'}
              </button>
              <button
                type="button"
                aria-pressed={personalised}
                onClick={() => setPersonalised((p) => !p)}
                className={`inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full text-[13px] font-semibold active:scale-95 transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring cursor-pointer ${
                  personalised
                    ? 'bg-[#0071e3] text-white'
                    : 'bg-white border border-[#e0e0e0] text-[#1d1d1f] hover:bg-[#fafafc]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Personalised for My Wallet
              </button>
            </div>
            <span className="text-[13px] font-medium text-[#333333] tabular-nums" role="status">
              {loading ? 'Loading offers…' : fetchError ? '' : `${offers.length} ${verifiedOnly ? 'verified active' : 'active'} offers shown`}
            </span>
          </div>

          {fetchError && (
            <div
              role="alert"
              className="rounded-[14px] border border-amber-600/30 bg-amber-50 px-4 py-3 text-[13px] font-medium text-amber-900"
            >
              {fetchError}
            </div>
          )}
        </div>
      </section>

      {/* Band 3 · #ffffff pure white offers bento grid */}
      <section
        id="offers-grid"
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-16 sm:py-24"
        aria-label="Offers grid"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : fetchError ? null : offers.length === 0 ? (
            <EmptyState
              title="No matching offers found"
              description="Try broadening your category or payment rail filters."
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {offers.map((offer) => (
                <OfferCard key={offer.id} offer={offer} />
              ))}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  )
}
