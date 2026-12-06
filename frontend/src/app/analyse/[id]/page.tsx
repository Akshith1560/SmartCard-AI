'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { RecommendationCard } from '@/components/ui/RecommendationCard'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { recommendationsApi } from '@/lib/api/endpoints'
import { computeDemoRecommendations } from '@/lib/api/demoFallback'
import type { RecommendationQueryResponse } from '@/lib/types'
import { formatINR } from '@/lib/utils'

export default function PurchaseAnalysisDetailPage() {
  const params = useParams()
  const id = String(params?.id || '')
  const [data, setData] = useState<RecommendationQueryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [isFallback, setIsFallback] = useState(false)

  useEffect(() => {
    recommendationsApi
      .byId(id)
      .then((res) => {
        setData(res)
        setIsFallback(false)
      })
      .catch(() => {
        setData(computeDemoRecommendations(25000, 'Amazon India'))
        setIsFallback(true)
      })
      .finally(() => setLoading(false))
  }, [id])

  return (
    <AppShell
      title="Purchase Calculation Audit"
      subtitle={`Query Reference: ${id}`}
      actions={
        <Link
          href="/analyse"
          className="min-h-[40px] px-3 rounded-[12px] inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:bg-primary-50/70 dark:hover:bg-primary-500/15 transition-colors focus-ring"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> New Analysis
        </Link>
      }
    >
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : data ? (
        <div className="space-y-6">
          {isFallback && (
            <div role="status" className="rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              <strong>Illustrative Offline Demo Calculation:</strong> Live analysis record could not be loaded from the backend; showing synthetic sample data.
            </div>
          )}
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-caption uppercase tracking-wider font-semibold text-[rgb(var(--text-secondary))]">Analysed Transaction</p>
              <h2 className="text-title-1 tabular-nums mt-0.5">
                {formatINR(Number(data.amount))} · {data.merchant_name || 'General Spend'}
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full hairline-border bg-accent-50/60 dark:bg-accent-500/15 text-xs text-accent-700 dark:text-accent-400 font-semibold shrink-0">
              <ShieldCheck className="w-4 h-4" /> Deterministic, Reproducible Output
            </div>
          </Card>

          <div className="space-y-4">
            {data.recommendations.map((rec) => (
              <RecommendationCard key={rec.id} rec={rec} purchaseAmount={Number(data.amount)} />
            ))}
          </div>
        </div>
      ) : null}
    </AppShell>
  )
}
