'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { RecommendationCard } from '@/components/ui/RecommendationCard'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { recommendationsApi } from '@/lib/api/endpoints'
import { PanelStatus, usePanelRequests } from '@/components/ui/PanelStatus'
import type { RecommendationQueryResponse } from '@/lib/types'
import { formatINR } from '@/lib/utils'

export default function PurchaseAnalysisDetailPage() {
  const params = useParams()
  const id = String(params?.id || '')
  const [data, setData] = useState<RecommendationQueryResponse | null>(null)
  const { states, run } = usePanelRequests()
  // An audit trail must only ever show the stored calculation for this query id — never a substitute.
  const load = useCallback(() => run('audit', () => recommendationsApi.byId(id), setData, () => setData(null)), [id, run])
  useEffect(() => {
    void load()
  }, [load])
  const loading = states.audit?.phase === 'loading' || !states.audit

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
      ) : (
        <PanelStatus state={states.audit} empty onRetry={load} idle="No stored calculation exists for this reference." />
      )}
    </AppShell>
  )
}
