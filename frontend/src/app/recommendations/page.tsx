'use client'

import React from 'react'
import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { RecommendationCard } from '@/components/ui/RecommendationCard'
import { EmptyState } from '@/components/ui/LoadingSkeleton'
import { useRecommendationStore } from '@/lib/stores/recommendationStore'

export default function RecommendationsPage() {
  const { currentResult } = useRecommendationStore()

  return (
    <AppShell
      title="Recommendation Results"
      subtitle="Transparent ranking of every eligible payment method"
      actions={
        <Link href="/analyse">
          <Button size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
            Run New Query
          </Button>
        </Link>
      }
    >
      {currentResult ? (
        <div className="space-y-4">
          {currentResult.recommendations.map((rec) => (
            <RecommendationCard
              key={rec.id}
              rec={rec}
              purchaseAmount={Number(currentResult.amount)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No active purchase analysis yet"
          description="Enter a purchase amount and merchant in the Smart Payment Assistant to view full ranked results."
          action={
            <Link href="/analyse">
              <Button leftIcon={<Sparkles className="w-4 h-4" />}>Analyse a Purchase</Button>
            </Link>
          }
        />
      )}
    </AppShell>
  )
}
