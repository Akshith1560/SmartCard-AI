'use client'

import React from 'react'
import Link from 'next/link'
import { CheckCircle2, ChevronRight, Clock, ShieldAlert } from 'lucide-react'
import { Card } from './Card'
import { Badge } from './Badge'
import type { Offer } from '@/lib/types'
import { daysUntil, formatINR } from '@/lib/utils'

export function OfferCard({ offer }: { offer: Offer }) {
  const daysLeft = daysUntil(offer.valid_until)
  const isExpiringSoon = daysLeft >= 0 && daysLeft <= 7

  const numericDiscount = Number(offer.discount_value)
  const formattedDiscount = Number.isFinite(numericDiscount)
    ? `${numericDiscount % 1 === 0 ? numericDiscount.toFixed(0) : numericDiscount}%`
    : `${offer.discount_value}%`

  const discountLabel =
    offer.discount_type === 'PERCENTAGE'
      ? `${formattedDiscount} ${offer.offer_type === 'CASHBACK' ? 'Cashback' : 'Off'}`
      : `${formatINR(offer.discount_value)} Off`

  const verificationLabel =
    offer.verification_status === 'VERIFIED'
      ? 'Verified Active'
      : offer.verification_status === 'UNVERIFIED'
      ? 'Unverified Listing'
      : offer.verification_status

  return (
    <Link href={`/offers/${offer.id}`} className="block h-full group focus-ring rounded-[18px]">
      <Card interactive className="h-full flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Badge variant={offer.verification_status === 'VERIFIED' ? 'success' : 'warning'}>
              {offer.verification_status === 'VERIFIED' ? (
                <>
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Verified
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" /> {verificationLabel}
                </>
              )}
            </Badge>
            <Badge variant={isExpiringSoon ? 'warning' : 'neutral'}>
              <Clock className="w-3 h-3" aria-hidden="true" />
              {daysLeft <= 0 ? 'Ends today' : `${daysLeft}d left`}
            </Badge>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-primary-600 dark:text-primary-400">
              {offer.merchant?.name || 'All Merchants'} · {offer.bank?.short_name || 'All Banks'}
            </p>
            <h3 className="mt-1 text-base font-semibold tracking-tight text-[rgb(var(--text-primary))] line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
              {offer.title}
            </h3>
            <p className="mt-1.5 text-footnote text-[rgb(var(--text-secondary))] line-clamp-2">
              {offer.description}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-xs gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-accent-700 dark:text-accent-400 tabular-nums">
              {discountLabel}
            </span>
            {offer.max_discount_amount && (
              <span className="text-[rgb(var(--text-secondary))] tabular-nums">
                (max {formatINR(offer.max_discount_amount)})
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-0.5 text-[rgb(var(--text-secondary))] shrink-0">
            {offer.min_transaction_amount
              ? `Min ${formatINR(offer.min_transaction_amount)}`
              : 'No min'}
            <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </Card>
    </Link>
  )
}
