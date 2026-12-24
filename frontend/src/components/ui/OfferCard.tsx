'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowUpRight, CheckCircle2, Clock, ShieldAlert, Sparkles } from 'lucide-react'
import { Card } from './Card'
import { Badge } from './Badge'
import type { Offer } from '@/lib/types'
import { daysUntil, formatINR } from '@/lib/utils'

export function OfferCard({ offer }: { offer: Offer }) {
  const daysLeft = daysUntil(offer.valid_until)
  const isExpiringSoon = daysLeft >= 0 && daysLeft <= 7

  const discountLabel =
    offer.discount_type === 'PERCENTAGE'
      ? `${offer.discount_value}% ${offer.offer_type === 'CASHBACK' ? 'Cashback' : 'Off'}`
      : `${formatINR(offer.discount_value)} Off`

  // Smart quick-savings preview at min spend (or ₹5,000 benchmark)
  const sampleSpend = offer.min_transaction_amount && offer.min_transaction_amount > 0
    ? offer.min_transaction_amount
    : 5000
  const rawSaving =
    offer.discount_type === 'PERCENTAGE'
      ? (sampleSpend * offer.discount_value) / 100
      : offer.discount_value
  const estimatedSaving = offer.max_discount_amount
    ? Math.min(rawSaving, offer.max_discount_amount)
    : rawSaving

  const urgencyPct = isExpiringSoon ? Math.max(12, Math.min(100, ((7 - Math.max(0, daysLeft)) / 7) * 100)) : 0

  return (
    <Link href={`/offers/${offer.id}`} className="group block h-full">
      <Card interactive className="h-full flex flex-col justify-between gap-4 overflow-hidden">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Badge variant={offer.verification_status === 'VERIFIED' ? 'success' : 'warning'}>
              {offer.verification_status === 'VERIFIED' ? (
                <>
                  <CheckCircle2 className="w-3 h-3" /> Verified
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3 h-3" /> {offer.verification_status}
                </>
              )}
            </Badge>
            <Badge variant={isExpiringSoon ? 'warning' : 'neutral'}>
              <Clock className="w-3 h-3" />
              {daysLeft <= 0 ? 'Ends today' : `${daysLeft}d left`}
            </Badge>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
              {offer.merchant?.name || 'All Merchants'} · {offer.bank?.short_name || 'All Banks'}
            </p>
            <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-300 transition-colors">
              {offer.title}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-zinc-400 line-clamp-2">
              {offer.description}
            </p>
          </div>

          {/* Smart Quick Savings Estimator Pill */}
          {estimatedSaving > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
              <Sparkles className="w-3 h-3 shrink-0" />
              Save ~{formatINR(estimatedSaving)} on {formatINR(sampleSpend)}
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {isExpiringSoon && (
            <div className="h-1 w-full rounded-full bg-amber-500/15 overflow-hidden" aria-hidden="true">
              <div
                style={{ width: `${urgencyPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
              />
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums truncate">
                {discountLabel}
              </span>
              {offer.max_discount_amount && (
                <span className="text-slate-500 dark:text-zinc-400 tabular-nums shrink-0">
                  (cap {formatINR(offer.max_discount_amount)})
                </span>
              )}
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-500 dark:text-zinc-400 group-hover:text-primary-600 dark:group-hover:text-primary-300 transition-colors">
              {offer.min_transaction_amount
                ? `Min ${formatINR(offer.min_transaction_amount)}`
                : 'No min'}
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </Card>
    </Link>
  )
}
