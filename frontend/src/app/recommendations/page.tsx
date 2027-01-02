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
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
        aria-labelledby="recommendations-hero-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="space-y-5 text-center sm:text-left max-w-3xl mx-auto sm:mx-auto sm:text-left">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
              Recommendation Results
            </p>
            <h1
              id="recommendations-hero-heading"
              className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
            >
              Transparent ranking, real net rupees
            </h1>
            <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/75">
              Every eligible payment method ranked by real net benefit — fees, GST, cashback, and rewards included.
            </p>
          </div>
        </div>
      </section>

      {/* Band 2 · #f5f5f7 studio light gray results */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
        aria-label="Ranked payment recommendations"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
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
        </div>
      </section>
    </AppShell>
  )
}
