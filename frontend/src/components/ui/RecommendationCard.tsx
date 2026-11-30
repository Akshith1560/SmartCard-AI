'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Info,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Badge, type BadgeVariant } from './Badge'
import type { RecommendationResult } from '@/lib/types'
import { SPRING_SMOOTH } from '@/lib/motion'
import { cn, formatDate, formatINR } from '@/lib/utils'

const confidenceBadge: Record<string, { variant: BadgeVariant; label: string }> = {
  HIGH: { variant: 'success', label: 'High Confidence' },
  MEDIUM: { variant: 'info', label: 'Medium Confidence' },
  LOW: { variant: 'warning', label: 'Low Confidence' },
  INSUFFICIENT_DATA: { variant: 'neutral', label: 'Limited Data' },
}

export function RecommendationCard({
  rec,
  purchaseAmount,
}: {
  rec: RecommendationResult
  purchaseAmount: number
}) {
  const [expanded, setExpanded] = useState(rec.is_recommended)
  const conf = confidenceBadge[rec.confidence_level] || confidenceBadge.MEDIUM
  const totalFees =
    rec.processing_fee + rec.convenience_fee + rec.fuel_surcharge + rec.gst_on_charges + rec.emi_interest

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING_SMOOTH, delay: Math.min(rec.rank * 0.04, 0.24) }}
      className={cn(
        'rounded-[18px] bg-[rgb(var(--bg-surface))] p-5 sm:p-6 transition-shadow duration-200',
        rec.is_recommended ? 'best-choice-glow hairline-border' : 'shadow-card'
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {rec.is_recommended ? (
              <Badge variant="primary">
                <Sparkles className="w-3 h-3" aria-hidden="true" /> Best Choice · #1
              </Badge>
            ) : (
              <Badge variant="neutral">Option #{rec.rank}</Badge>
            )}
            <Badge variant={conf.variant}>
              <ShieldCheck className="w-3 h-3" aria-hidden="true" /> {conf.label}
            </Badge>
            {rec.is_conditional && (
              <Badge variant="warning">
                <AlertCircle className="w-3 h-3" aria-hidden="true" /> Conditional
              </Badge>
            )}
          </div>

          <h3 className="text-headline sm:text-title-2 text-[rgb(var(--text-primary))]">
            {rec.rail_label || rec.payment_method?.nickname || 'UPI / Direct Payment'}
          </h3>
          {rec.offer && (
            <p className="text-footnote font-medium text-primary-600 dark:text-primary-400">
              {rec.offer.title}
            </p>
          )}
        </div>

        <div className="sm:text-right flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0">
          <div>
            <p className="text-caption text-[rgb(var(--text-secondary))]">Net Benefit</p>
            <p
              className={cn(
                'text-2xl font-bold tracking-tight tabular-nums',
                rec.net_benefit >= 0
                  ? 'text-accent-700 dark:text-accent-400'
                  : 'text-danger-600 dark:text-red-400'
              )}
            >
              {rec.net_benefit >= 0 ? '+' : ''}
              {formatINR(rec.net_benefit)}
            </p>
          </div>
          <p className="text-caption font-medium text-[rgb(var(--text-secondary))] tabular-nums">
            Payable now: <span className="font-semibold text-[rgb(var(--text-primary))]">{formatINR(rec.final_payable_amount)}</span> (
            {Number(rec.effective_benefit_pct).toFixed(2)}%)
          </p>
        </div>
      </div>

      {/* Grouped Calculation Breakdown */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3.5 text-xs">
        <div>
          <p className="text-[rgb(var(--text-secondary))]">Immediate Discount</p>
          <p className="mt-0.5 font-semibold text-[rgb(var(--text-primary))] tabular-nums">
            {formatINR(rec.instant_discount)}
          </p>
        </div>
        <div>
          <p className="text-[rgb(var(--text-secondary))]">Cashback (Post-Txn)</p>
          <p className="mt-0.5 font-semibold text-[rgb(var(--text-primary))] tabular-nums">
            {formatINR(rec.cashback_amount)}
          </p>
        </div>
        <div>
          <p className="text-[rgb(var(--text-secondary))]">Realisable Rewards</p>
          <p className="mt-0.5 font-semibold text-[rgb(var(--text-primary))] tabular-nums">
            {rec.reward_points_earned > 0
              ? `${rec.reward_points_earned} pts (≈${formatINR(rec.reward_monetary_value)})`
              : '₹0'}
          </p>
        </div>
        <div>
          <p className="text-[rgb(var(--text-secondary))]">Charges / GST / Interest</p>
          <p className="mt-0.5 font-semibold text-[rgb(var(--text-primary))] tabular-nums">
            {totalFees > 0 ? `-${formatINR(totalFees)}` : '₹0'}
          </p>
        </div>
      </div>

      {purchaseAmount > 0 && rec.net_benefit > 0 && (
        <div className="mt-3">
          <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full gradient-accent transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(4, (rec.net_benefit / purchaseAmount) * 100 * 3))}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-caption text-[rgb(var(--text-secondary))] flex items-center gap-1.5 min-w-0">
          <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            Source: {rec.data_source}
            {rec.last_verified_at ? ` · Verified ${formatDate(rec.last_verified_at)}` : ''}
          </span>
        </p>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-primary-600 dark:text-primary-400 hover:bg-primary-500/10 focus-ring transition-colors shrink-0"
        >
          <span>{expanded ? 'Hide details' : 'Why this option?'}</span>
          <ChevronDown
            className={cn('w-3.5 h-3.5 transition-transform duration-200', expanded && 'rotate-180')}
            aria-hidden="true"
          />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={SPRING_SMOOTH}
            className="overflow-hidden"
          >
            <div className="mt-4 pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3 text-xs">
              {rec.explanation && (
                <p className="text-[rgb(var(--text-primary))] leading-relaxed">{rec.explanation}</p>
              )}

              {rec.conditions.length > 0 && (
                <div>
                  <p className="font-semibold text-[rgb(var(--text-primary))] mb-1.5">
                    Important Conditions &amp; Fine Print
                  </p>
                  <ul className="space-y-1.5 text-[rgb(var(--text-secondary))]">
                    {rec.conditions.map((cond, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-accent-600 dark:text-accent-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{cond}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {rec.calculations && rec.calculations.length > 0 && (
                <div>
                  <p className="font-semibold text-[rgb(var(--text-primary))] mb-1.5">
                    Calculation Audit Trail
                  </p>
                  <div className="rounded-[14px] hairline-border overflow-hidden hairline-divider bg-[rgb(var(--bg-surface-sub))]">
                    {rec.calculations.map((step) => (
                      <div key={step.step_order} className="flex items-center justify-between px-3.5 py-2.5 gap-4">
                        <div className="min-w-0">
                          <span className="font-medium text-[rgb(var(--text-primary))]">
                            {step.step_order}. {step.step_name}
                          </span>
                          <p className="text-[11px] text-[rgb(var(--text-secondary))]">
                            {step.formula_note}
                          </p>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-[rgb(var(--text-primary))] shrink-0">
                          {formatINR(step.amount_inr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
