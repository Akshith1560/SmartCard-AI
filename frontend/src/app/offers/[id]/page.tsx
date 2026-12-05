'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, Calendar, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { offersApi } from '@/lib/api/endpoints'
import { DEMO_OFFERS } from '@/lib/api/demoFallback'
import type { Offer } from '@/lib/types'
import { formatDate, formatINR } from '@/lib/utils'

export default function OfferDetailsPage() {
  const params = useParams()
  const id = String(params?.id || '')
  const [offer, setOffer] = useState<Offer | null>(null)
  const [loading, setLoading] = useState(true)
  const [isFallback, setIsFallback] = useState(false)

  useEffect(() => {
    offersApi
      .detail(id)
      .then((res) => {
        setOffer(res)
        setIsFallback(false)
      })
      .catch(() => {
        setOffer(DEMO_OFFERS.find((o) => o.id === id) || DEMO_OFFERS[0])
        setIsFallback(true)
      })
      .finally(() => setLoading(false))
  }, [id])

  return (
    <AppShell
      title="Offer Details"
      subtitle="Full conditions, eligibility rules, source attribution & verification status"
      actions={
        <Link href="/offers" className="min-h-[40px] px-3 rounded-[12px] inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:bg-primary-50/70 dark:hover:bg-primary-500/15 transition-colors focus-ring">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Offers
        </Link>
      }
    >
      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : offer ? (
        <div className="max-w-3xl space-y-4">
          {isFallback && (
            <div role="status" className="rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              <strong>Illustrative Offline Demo Offer:</strong> Live offer details could not be fetched from the backend; showing unverified local sample data.
            </div>
          )}
          <Card className="space-y-6">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={offer.verification_status === 'VERIFIED' ? 'success' : 'warning'}>
              <ShieldCheck className="w-3 h-3" /> {offer.verification_status}
            </Badge>
            <Badge variant="primary">{offer.offer_type.replace('_', ' ')}</Badge>
            {offer.coupon_code && <Badge variant="info">Code: {offer.coupon_code}</Badge>}
          </div>

          <div>
            <h2 className="text-title-1">{offer.title}</h2>
            <p className="mt-2 text-sm text-[rgb(var(--text-secondary))] leading-relaxed">
              {offer.description}
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 text-sm">
            <div>
              <p className="text-caption text-[rgb(var(--text-secondary))]">Benefit</p>
              <p className="font-bold text-accent-700 dark:text-accent-400 tabular-nums mt-0.5">
                {offer.discount_type === 'PERCENTAGE'
                  ? `${offer.discount_value}%`
                  : formatINR(offer.discount_value)}
                {offer.max_discount_amount ? ` (max ${formatINR(offer.max_discount_amount)})` : ''}
              </p>
            </div>
            <div>
              <p className="text-caption text-[rgb(var(--text-secondary))]">Minimum Spend</p>
              <p className="font-bold tabular-nums mt-0.5">
                {offer.min_transaction_amount ? formatINR(offer.min_transaction_amount) : 'None'}
              </p>
            </div>
            <div>
              <p className="text-caption text-[rgb(var(--text-secondary))]">Valid Until</p>
              <p className="font-bold inline-flex items-center gap-1 mt-0.5">
                <Calendar className="w-3.5 h-3.5" />
                {formatDate(offer.valid_until)}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <h3 className="font-semibold">Eligible Payment Rails</h3>
            <div className="flex flex-wrap gap-2">
              {(offer.payment_method_types.length > 0 ? offer.payment_method_types : ['ALL']).map((pm) => (
                <Badge key={pm} variant="neutral">{pm.replace('_', ' ')}</Badge>
              ))}
            </div>
          </div>

          {offer.exclusions && (
            <div className="space-y-1 text-sm">
              <h3 className="font-semibold text-warning-600 dark:text-amber-300">Exclusions</h3>
              <p className="text-[rgb(var(--text-secondary))]">{offer.exclusions}</p>
            </div>
          )}

          {offer.terms_and_conditions && (
            <div className="space-y-1 text-sm">
              <h3 className="font-semibold">Terms & Conditions</h3>
              <p className="text-[rgb(var(--text-secondary))] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-accent-600 dark:text-accent-400 shrink-0 mt-0.5" />
                <span>{offer.terms_and_conditions}</span>
              </p>
            </div>
          )}

          <div className="pt-4 border-t border-[rgb(var(--separator)/var(--separator-alpha))] flex items-center justify-between flex-wrap gap-3 text-caption text-[rgb(var(--text-secondary))]">
            <span>
              Verified: {offer.verified_at ? formatDate(offer.verified_at) : 'Pending review'}
            </span>
            <div className="flex items-center gap-3">
              {offer.source_url && (
                <a
                  href={offer.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline"
                >
                  Official Source <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <Link href="/analyse">
                <Button size="sm">Test Purchase With This Offer</Button>
              </Link>
            </div>
          </div>
        </Card>
        </div>
      ) : null}
    </AppShell>
  )
}
