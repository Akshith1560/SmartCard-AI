'use client'

import React, { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Info,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { Badge, type BadgeVariant } from './Badge'
import type { RecommendationResult } from '@/lib/types'
import { formatDate, formatINR } from '@/lib/utils'

const confidenceBadge: Record<string, { variant: BadgeVariant; label: string }> = {
  HIGH: { variant: 'success', label: 'High Confidence' },
  MEDIUM: { variant: 'info', label: 'Medium Confidence' },
  LOW: { variant: 'warning', label: 'Low Confidence' },
  INSUFFICIENT_DATA: { variant: 'neutral', label: 'Limited Data' },
}

const SCALE_PRESETS = [1, 2, 5] as const

export function RecommendationCard({
  rec,
  purchaseAmount,
}: {
  rec: RecommendationResult
  purchaseAmount: number
}) {
  const [expanded, setExpanded] = useState(rec.is_recommended)
  const [scale, setScale] = useState<(typeof SCALE_PRESETS)[number]>(1)
  const [copied, setCopied] = useState(false)

  const conf = confidenceBadge[rec.confidence_level] || confidenceBadge.MEDIUM
  const totalFees =
    rec.processing_fee + rec.convenience_fee + rec.fuel_surcharge + rec.gst_on_charges + rec.emi_interest

  const scaledNet = rec.net_benefit * scale
  const scaledPayable = rec.final_payable_amount * scale
  const scaledDiscount = rec.instant_discount * scale
  const scaledCashback = rec.cashback_amount * scale
  const scaledRewardVal = rec.reward_monetary_value * scale
  const scaledFees = totalFees * scale

  // Proportional savings composition bar (instant vs cashback vs rewards vs fee drag)
  const composition = useMemo(() => {
    const gross = Math.max(
      0.01,
      Math.max(0, rec.instant_discount) +
        Math.max(0, rec.cashback_amount) +
        Math.max(0, rec.reward_monetary_value) +
        Math.max(0, totalFees)
    )
    return {
      instantPct: (Math.max(0, rec.instant_discount) / gross) * 100,
      cashbackPct: (Math.max(0, rec.cashback_amount) / gross) * 100,
      rewardsPct: (Math.max(0, rec.reward_monetary_value) / gross) * 100,
      feesPct: (Math.max(0, totalFees) / gross) * 100,
      hasAny:
        rec.instant_discount > 0 ||
        rec.cashback_amount > 0 ||
        rec.reward_monetary_value > 0 ||
        totalFees > 0,
    }
  }, [rec.instant_discount, rec.cashback_amount, rec.reward_monetary_value, totalFees])

  const handleCopySummary = async () => {
    const label = rec.rail_label || rec.payment_method?.nickname || 'UPI / Direct Payment'
    const summary = [
      `SmartCard AI #${rec.rank}: ${label}`,
      `Net Benefit: ${rec.net_benefit >= 0 ? '+' : ''}${formatINR(rec.net_benefit)} (${Number(rec.effective_benefit_pct).toFixed(2)}%)`,
      `Payable Now: ${formatINR(rec.final_payable_amount)}`,
      rec.offer?.title ? `Offer: ${rec.offer.title}` : null,
    ]
      .filter(Boolean)
      .join(' · ')

    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(rec.rank * 0.04, 0.24) }}
      className={`sc-scroll-card relative overflow-hidden rounded-2xl border bg-white/95 dark:bg-zinc-900/90 p-5 sm:p-6 transition-[border-color,box-shadow] duration-200 ${
        rec.is_recommended
          ? 'border-primary-500/65 best-choice-glow ring-1 ring-primary-500/20'
          : 'border-slate-200/80 dark:border-white/[0.08] shadow-card hover:border-slate-300 dark:hover:border-white/15'
      }`}
    >
      {/* Top specular accent bar for #1 Best Choice */}
      {rec.is_recommended && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400"
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {rec.is_recommended ? (
              <Badge variant="primary">
                <Sparkles className="w-3 h-3" /> Best Choice · #1
              </Badge>
            ) : (
              <Badge variant="neutral">Option #{rec.rank}</Badge>
            )}
            <Badge variant={conf.variant}>
              <ShieldCheck className="w-3 h-3" /> {conf.label}
            </Badge>
            {rec.is_conditional && (
              <Badge variant="warning">
                <AlertCircle className="w-3 h-3" /> Conditional Benefit
              </Badge>
            )}
            {totalFees === 0 && rec.net_benefit > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Zero Fee Drag
              </span>
            )}
          </div>

          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {rec.rail_label || rec.payment_method?.nickname || 'UPI / Direct Payment'}
          </h3>
          {rec.offer && (
            <p className="text-sm font-medium text-primary-600 dark:text-primary-400">
              {rec.offer.title}
            </p>
          )}
        </div>

        <div className="sm:text-right flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0">
          <div>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Net Benefit {scale > 1 ? `(${scale}× spend)` : ''}
            </p>
            <p
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${
                scaledNet >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {scaledNet >= 0 ? '+' : ''}
              {formatINR(scaledNet)}
            </p>
          </div>
          <p className="text-xs font-medium text-slate-600 dark:text-zinc-300 tabular-nums">
            Payable now: <span className="font-semibold">{formatINR(scaledPayable)}</span> (
            {Number(rec.effective_benefit_pct).toFixed(2)}%)
          </p>
        </div>
      </div>

      {/* Interactive Spend Projection Toggle + Quick Copy */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 dark:bg-zinc-950/70 p-1 border border-slate-200/70 dark:border-white/[0.06]">
          <span className="px-2 text-[11px] font-medium text-slate-500 dark:text-zinc-400 inline-flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            Scale:
          </span>
          {SCALE_PRESETS.map((mult) => (
            <button
              key={mult}
              type="button"
              onClick={() => setScale(mult)}
              className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors ${
                scale === mult
                  ? 'bg-white dark:bg-zinc-800 text-primary-600 dark:text-primary-300 shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {mult}×
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50/80 dark:bg-zinc-950/50 hover:bg-slate-100 dark:hover:bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-zinc-300 transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              Copied verdict
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy summary
            </>
          )}
        </button>
      </div>

      {/* Immediate vs Long-Term visual split */}
      <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl bg-slate-50/90 dark:bg-zinc-950/60 border border-slate-200/60 dark:border-white/[0.06] p-3.5 text-xs">
        <div>
          <p className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Immediate Discount
          </p>
          <p className="mt-1 font-semibold text-slate-900 dark:text-white tabular-nums">
            {formatINR(scaledDiscount)}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-500" />
            Cashback (Post-Txn)
          </p>
          <p className="mt-1 font-semibold text-slate-900 dark:text-white tabular-nums">
            {formatINR(scaledCashback)}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-violet-500" />
            Realisable Rewards
          </p>
          <p className="mt-1 font-semibold text-slate-900 dark:text-white tabular-nums">
            {rec.reward_points_earned > 0
              ? `${Math.round(rec.reward_points_earned * scale)} pts (≈${formatINR(scaledRewardVal)})`
              : '₹0'}
          </p>
        </div>
        <div>
          <p className="text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Charges / GST / Interest
          </p>
          <p className="mt-1 font-semibold text-slate-900 dark:text-white tabular-nums">
            {scaledFees > 0 ? `-${formatINR(scaledFees)}` : '₹0'}
          </p>
        </div>
      </div>

      {/* Multi-segment Savings Composition Bar */}
      {composition.hasAny && (
        <div className="mt-3 space-y-1">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            {composition.instantPct > 0 && (
              <div
                style={{ width: `${composition.instantPct}%` }}
                className="h-full bg-emerald-500 transition-[width] duration-300"
                title={`Immediate Discount: ${formatINR(scaledDiscount)}`}
              />
            )}
            {composition.cashbackPct > 0 && (
              <div
                style={{ width: `${composition.cashbackPct}%` }}
                className="h-full bg-sky-500 transition-[width] duration-300"
                title={`Cashback: ${formatINR(scaledCashback)}`}
              />
            )}
            {composition.rewardsPct > 0 && (
              <div
                style={{ width: `${composition.rewardsPct}%` }}
                className="h-full bg-violet-500 transition-[width] duration-300"
                title={`Realisable Rewards: ${formatINR(scaledRewardVal)}`}
              />
            )}
            {composition.feesPct > 0 && (
              <div
                style={{ width: `${composition.feesPct}%` }}
                className="h-full bg-rose-500/85 transition-[width] duration-300"
                title={`Fees & GST: -${formatINR(scaledFees)}`}
              />
            )}
          </div>
          {purchaseAmount > 0 && scale > 1 && (
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Linear {scale}× projection on {formatINR(purchaseAmount * scale)} (subject to offer caps).
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-1.5 min-w-0">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            Source: {rec.data_source}
            {rec.last_verified_at ? ` · Verified ${formatDate(rec.last_verified_at)}` : ''}
          </span>
        </p>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline focus-ring"
        >
          {expanded ? 'Hide details' : 'Why this option?'}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800 space-y-3 text-xs">
              {rec.explanation && (
                <p className="text-slate-700 dark:text-zinc-300 leading-relaxed">{rec.explanation}</p>
              )}

              {rec.conditions.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                    Important Conditions & Fine Print
                  </p>
                  <ul className="space-y-1 text-slate-600 dark:text-zinc-400">
                    {rec.conditions.map((cond, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{cond}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {rec.calculations && rec.calculations.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-800 dark:text-zinc-200 mb-1.5">
                    Calculation Audit Trail
                  </p>
                  <div className="rounded-xl border border-slate-200/70 dark:border-zinc-800 divide-y divide-slate-100 dark:divide-zinc-800 overflow-hidden">
                    {rec.calculations.map((step) => (
                      <div
                        key={step.step_order}
                        className="flex items-center justify-between gap-3 px-3 py-2 bg-white/50 dark:bg-zinc-950/30"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-800 dark:text-zinc-200">
                            {step.step_order}. {step.step_name}
                          </span>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                            {step.formula_note}
                          </p>
                        </div>
                        <span
                          className={`font-mono font-semibold tabular-nums shrink-0 ${
                            step.amount_inr < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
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
