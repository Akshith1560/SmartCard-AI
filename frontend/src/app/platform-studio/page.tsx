'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Wrench,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SmartIcon } from '@/components/ui/SmartIcon'
import { nextgenApi } from '@/lib/api/endpoints'
import { useAuthStore } from '@/lib/stores/authStore'
import { formatINR } from '@/lib/utils'

type StudioTab = 'simulator' | 'conflicts' | 'mcc' | 'health'

export default function PlatformStudioPage() {
  const { user } = useAuthStore()
  const [tab, setTab] = useState<StudioTab>('simulator')

  // 130: Rule Change Simulator — Split Caps, Rail Gating, Stale Detection, Breakdown
  const [simMerchant, setSimMerchant] = useState('Amazon India')
  const [simAmount, setSimAmount] = useState('25000')
  const [simPerTxnCap, setSimPerTxnCap] = useState('750')
  const [simMonthlyCap, setSimMonthlyCap] = useState('')
  const [simMonthlyUsed, setSimMonthlyUsed] = useState('0')
  const [simPtVal, setSimPtVal] = useState('0.20')
  const [simFeePct, setSimFeePct] = useState('1.5')
  const [simGstPct, setSimGstPct] = useState('18')
  const [railHint, setRailHint] = useState<'AUTO' | 'UPI' | 'CREDIT_CARD'>('AUTO')
  const [simRes, setSimRes] = useState<Record<string, unknown> | null>(null)
  const [lastRunKey, setLastRunKey] = useState<string | null>(null)
  const [lastRunSummary, setLastRunSummary] = useState<{ merchant: string; amount: string } | null>(null)
  const [simLoading, setSimLoading] = useState(false)
  const [simError, setSimError] = useState<string | null>(null)

  // 131: Offer Data Conflict Resolver
  const [conflicts, setConflicts] = useState<Record<string, unknown>[]>([])
  const [confTitle, setConfTitle] = useState('')
  const [confSrcA, setConfSrcA] = useState('Merchant Banner')
  const [confClaimA, setConfClaimA] = useState('')
  const [confSrcB, setConfSrcB] = useState('Bank T&C PDF')
  const [confClaimB, setConfClaimB] = useState('')
  const [confNotice, setConfNotice] = useState<string | null>(null)

  // 132: Merchant Category Intelligence
  const [mccMerchant, setMccMerchant] = useState('IndianOil')
  const [mccRes, setMccRes] = useState<Record<string, unknown> | null>(null)
  const [mccError, setMccError] = useState<string | null>(null)

  // 133: Integration Health Centre
  const [intHealth, setIntHealth] = useState<Record<string, unknown> | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)

  const currentInputKey = useMemo(
    () =>
      JSON.stringify({
        simMerchant: simMerchant.trim(),
        simAmount,
        simPerTxnCap,
        simMonthlyCap,
        simMonthlyUsed,
        simPtVal,
        simFeePct,
        simGstPct,
        railHint,
      }),
    [simMerchant, simAmount, simPerTxnCap, simMonthlyCap, simMonthlyUsed, simPtVal, simFeePct, simGstPct, railHint]
  )

  const isResultStale = Boolean(simRes && lastRunKey && lastRunKey !== currentInputKey)
  const isPointInputDisabled =
    railHint === 'UPI' || Boolean(simRes && !isResultStale && simRes.supports_reward_points === false && railHint === 'AUTO')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [c, h] = await Promise.all([nextgenApi.listOfferConflicts(), nextgenApi.integrationHealth()])
        if (!cancelled) {
          setConflicts((c.conflicts as Record<string, unknown>[]) || [])
          setIntHealth(h)
          setHealthError(null)
        }
      } catch {
        if (!cancelled) {
          setHealthError('Live Platform Telemetry backend endpoint is currently unreachable.')
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const runRuleSim = async (overrides?: {
    merchant?: string
    amount?: string
    perTxnCap?: string
    feePct?: string
    rail?: 'AUTO' | 'UPI' | 'CREDIT_CARD'
  }) => {
    const m = overrides?.merchant ?? simMerchant
    const a = overrides?.amount ?? simAmount
    const ptc = overrides?.perTxnCap ?? simPerTxnCap
    const fp = overrides?.feePct ?? simFeePct
    const rh = overrides?.rail ?? railHint

    setSimLoading(true)
    setSimError(null)
    try {
      const payload: Record<string, unknown> = {
        merchant_name: m.trim() || 'Amazon India',
        amount: Number(a) > 0 ? Number(a) : 1000,
        per_txn_cap_inr: ptc !== '' ? Number(ptc) : undefined,
        monthly_cap_inr: simMonthlyCap !== '' ? Number(simMonthlyCap) : undefined,
        monthly_used_inr: Number(simMonthlyUsed) || 0,
        simulated_convenience_fee_pct: Number(fp) || 0,
        gst_rate_pct: simGstPct !== '' ? Number(simGstPct) : 18,
        evaluated_rail_hint: rh === 'AUTO' ? undefined : rh,
      }
      if (rh !== 'UPI' && simPtVal !== '') {
        payload.simulated_point_value_inr = Number(simPtVal)
      }
      const res = await nextgenApi.ruleSimulate(payload)
      const nextKey = JSON.stringify({
        simMerchant: m.trim(),
        simAmount: a,
        simPerTxnCap: ptc,
        simMonthlyCap,
        simMonthlyUsed,
        simPtVal,
        simFeePct: fp,
        simGstPct,
        railHint: rh,
      })
      setSimRes(res)
      setLastRunKey(nextKey)
      setLastRunSummary({ merchant: m.trim() || 'Amazon India', amount: a })
    } catch {
      setSimError(
        'The rule simulator could not reach the server. No result is shown rather than an estimate.'
      )
    } finally {
      setSimLoading(false)
    }
  }

  const applyPreset = (merchant: string, amount: string, perTxnCap: string, feePct: string, rail: 'AUTO' | 'UPI' | 'CREDIT_CARD') => {
    setSimMerchant(merchant)
    setSimAmount(amount)
    setSimPerTxnCap(perTxnCap)
    setSimFeePct(feePct)
    setRailHint(rail)
    void runRuleSim({ merchant, amount, perTxnCap, feePct, rail })
  }

  const submitConflict = async () => {
    if (!confTitle.trim() || !confClaimA.trim() || !confClaimB.trim()) return
    setConfNotice(null)
    try {
      await nextgenApi.flagOfferConflict({
        title: confTitle,
        source_a_name: confSrcA,
        source_a_claim: confClaimA,
        source_b_name: confSrcB,
        source_b_claim: confClaimB,
        severity: 'MEDIUM',
      })
      setConfTitle('')
      setConfClaimA('')
      setConfClaimB('')
      const updated = await nextgenApi.listOfferConflicts()
      setConflicts((updated.conflicts as Record<string, unknown>[]) || [])
      setConfNotice('Conflict submitted to verification queue.')
    } catch {
      setConfNotice('Sign in required to submit new offer conflict flags.')
    }
  }

  const resolveConflict = async (id: string) => {
    setConfNotice(null)
    try {
      await nextgenApi.resolveOfferConflict(id, {
        status: 'RESOLVED',
        resolution_note: 'Verified against official bank T&Cs by admin.',
      })
      const updated = await nextgenApi.listOfferConflicts()
      setConflicts((updated.conflicts as Record<string, unknown>[]) || [])
    } catch {
      setConfNotice('Admin credentials required to resolve conflicts.')
    }
  }

  const runMccCheck = async () => {
    if (!mccMerchant.trim()) return
    setMccError(null)
    try {
      setMccRes(await nextgenApi.merchantCategoryIntel(mccMerchant))
    } catch {
      setMccError('Live MCC lookup endpoint unreachable right now.')
    }
  }

  const breakdown = (simRes?.breakdown || {}) as Record<string, unknown>
  const capStatus = (simRes?.cap_status || {}) as Record<string, unknown>
  const provenance = (simRes?.provenance || {}) as Record<string, unknown>
  const assumptions = (simRes?.assumptions as string[]) || []
  const isNetCost = Boolean(simRes?.is_net_cost) || Number(simRes?.simulated_net_benefit_inr || 0) < 0

  return (
    <AppShell
      title="Platform & Ecosystem Intelligence Studio"
      subtitle="Payment Rule Change Simulator, Offer Data Conflict Resolver, MCC Intelligence & Integration Health."
      actions={
        <Link href="/settings">
          <Button size="sm" variant="outline" leftIcon={<Wrench className="w-3.5 h-3.5" />}>
            Personalisation Studio (134)
          </Button>
        </Link>
      }
    >
      <div className="overflow-x-auto no-scrollbar pb-1">
        <SegmentedControl
          layoutId="platform-studio-tabs"
          ariaLabel="Platform studio features"
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'simulator', label: 'Rule Change Simulator' },
            { value: 'conflicts', label: 'Offer Conflict Resolver' },
            { value: 'mcc', label: 'Merchant Category Intel' },
            { value: 'health', label: 'Integration Health Centre' },
          ]}
        />
      </div>

      {/* Feature 130 */}
      {tab === 'simulator' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-6 space-y-4 min-w-0">
            <div className="space-y-1">
              <h2 className="text-base font-bold flex items-start gap-2.5 leading-snug">
                <SmartIcon icon={Sparkles} enclosed tone="primary" className="mt-0.5" />
                <span className="min-w-0">Payment Rule Change Simulator</span>
              </h2>
              <p className="text-xs text-[rgb(var(--text-secondary))]">
                Stress-test per-transaction caps, monthly caps &amp; usage, reward point devaluation, and gateway convenience fees + GST.
              </p>
            </div>

            {/* Quick Verified Test Presets */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('Amazon India', '2500', '750', '1.5', 'UPI')}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full hairline-border bg-[rgb(var(--bg-surface-sub))] hover:bg-primary-50/70 dark:hover:bg-primary-500/15 transition-colors cursor-pointer"
              >
                Scenario: ₹2.5k @ 1.5% Fee
              </button>
              <button
                type="button"
                onClick={() => applyPreset('Amazon India', '2500', '750', '2.0', 'UPI')}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full hairline-border bg-[rgb(var(--bg-surface-sub))] hover:bg-primary-50/70 dark:hover:bg-primary-500/15 transition-colors cursor-pointer"
              >
                Scenario: ₹2.5k @ 2.0% Fee
              </button>
              <button
                type="button"
                onClick={() => applyPreset('Amazon India', '25000', '750', '1.5', 'UPI')}
                className="text-[11px] font-medium px-2.5 py-1 rounded-full hairline-border bg-[rgb(var(--bg-surface-sub))] hover:bg-primary-50/70 dark:hover:bg-primary-500/15 transition-colors cursor-pointer"
              >
                Scenario: ₹25k @ 1.5% Fee
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Merchant"
                value={simMerchant}
                onChange={(e) => setSimMerchant(e.target.value)}
              />
              <Input
                label="Purchase Amount (₹)"
                type="number"
                min="1"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
              />
              <Select
                label="Evaluated Rail Scope"
                value={railHint}
                onChange={(e) => setRailHint(e.target.value as 'AUTO' | 'UPI' | 'CREDIT_CARD')}
              >
                <option value="AUTO">Auto (Best Eligible Rail)</option>
                <option value="UPI">UPI Direct / RuPay QR</option>
                <option value="CREDIT_CARD">Credit Card Rail</option>
              </Select>
              <Input
                label="Per-Txn Promo Cap (₹)"
                type="number"
                min="0"
                value={simPerTxnCap}
                onChange={(e) => setSimPerTxnCap(e.target.value)}
                hint="Max benefit per order"
              />
              <Input
                label="Monthly Cap (₹, optional)"
                type="number"
                min="0"
                placeholder="No monthly limit"
                value={simMonthlyCap}
                onChange={(e) => setSimMonthlyCap(e.target.value)}
              />
              <Input
                label="Used This Month (₹)"
                type="number"
                min="0"
                disabled={!simMonthlyCap}
                value={simMonthlyUsed}
                onChange={(e) => setSimMonthlyUsed(e.target.value)}
                hint={!simMonthlyCap ? 'Enter Monthly Cap to track usage' : 'Deducted from Monthly Cap'}
              />
              <Input
                label="Hypothetical Fee (%)"
                type="number"
                step="0.1"
                min="0"
                value={simFeePct}
                onChange={(e) => setSimFeePct(e.target.value)}
              />
              <Input
                label="Fee GST Rate (%)"
                type="number"
                step="0.5"
                min="0"
                max="28"
                value={simGstPct}
                onChange={(e) => setSimGstPct(e.target.value)}
                hint="Default 18% GST on bank/PG fees"
              />
              <div className="sm:col-span-2">
                <Input
                  label="New Reward Point Value (₹ per point)"
                  type="number"
                  step="0.05"
                  min="0"
                  disabled={isPointInputDisabled}
                  value={isPointInputDisabled ? '' : simPtVal}
                  placeholder={isPointInputDisabled ? 'N/A for UPI rail (no reward points)' : '0.20'}
                  onChange={(e) => setSimPtVal(e.target.value)}
                  hint={
                    isPointInputDisabled
                      ? 'Disabled: UPI direct rail earns cashback/instant discount only — reward point value does not apply.'
                      : 'Only modifies card rails earning reward points.'
                  }
                />
              </div>
            </div>

            {simError && (
              <div className="rounded-[12px] bg-danger-500/10 border border-danger-500/25 p-3 text-xs text-danger-700 dark:text-red-300">
                {simError}
              </div>
            )}

            <Button onClick={() => void runRuleSim()} isLoading={simLoading} className="w-full">
              {isResultStale ? 'Recalculate Updated Simulation' : 'Run Sensitivity Simulation'}
            </Button>
          </Card>

          <Card className="lg:col-span-6 space-y-4 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[rgb(var(--text-secondary))]">
                Before vs After Rule Impact
              </h3>
              {simRes && !isResultStale && (
                <Badge variant={isNetCost ? 'error' : 'success'}>
                  {isNetCost ? 'NET COST (FEES EXCEED BENEFIT)' : 'NET POSITIVE SAVING'}
                </Badge>
              )}
              {isResultStale && (
                <Badge variant="warning">STALE OUTPUT · INPUTS MODIFIED</Badge>
              )}
            </div>

            {isResultStale && (
              <div
                role="alert"
                className="rounded-[14px] border border-amber-500/35 bg-amber-500/12 p-3.5 text-xs space-y-2"
              >
                <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Inputs have changed since the last run ({lastRunSummary?.merchant} · ₹{Number(lastRunSummary?.amount || 0).toLocaleString('en-IN')}). The numbers dimmed below do not reflect your current form inputs.
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button size="sm" onClick={() => void runRuleSim()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
                    Recalculate Now
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSimRes(null)
                      setLastRunKey(null)
                    }}
                  >
                    Clear Stale Result
                  </Button>
                </div>
              </div>
            )}

            {!simRes ? (
              <div className="space-y-4">
                <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 space-y-2">
                  <p className="text-sm font-semibold text-[rgb(var(--text-primary))]">
                    Deterministic Sensitivity Analysis Ready
                  </p>
                  <p className="text-xs text-[rgb(var(--text-secondary))] leading-relaxed">
                    Configure merchant, amount, promo caps, and gateway fees on the left — or launch a preset scenario below — to compare baseline vs. post-rule net rupees.
                  </p>
                </div>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
                    <p className="font-semibold text-[rgb(var(--text-primary))]">Cap Split Math</p>
                    <p className="text-[11px] text-[rgb(var(--text-secondary))]">Models per-transaction caps alongside remaining monthly cycle limits.</p>
                  </div>
                  <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
                    <p className="font-semibold text-[rgb(var(--text-primary))]">Fee + 18% GST</p>
                    <p className="text-[11px] text-[rgb(var(--text-secondary))]">Flags immediately when convenience fees and GST outweigh cashback.</p>
                  </div>
                  <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
                    <p className="font-semibold text-[rgb(var(--text-primary))]">Point Devaluation</p>
                    <p className="text-[11px] text-[rgb(var(--text-secondary))]">Stress-tests issuer reward point value drops on card rails.</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className={`space-y-4 text-xs transition-opacity ${isResultStale ? 'opacity-50' : 'opacity-100'}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="font-bold text-sm">
                    Evaluated Rail: {String(simRes.baseline_best_rail)}
                  </p>
                  <Badge variant="neutral">
                    {simRes.supports_reward_points ? 'Points + Promo Rail' : 'Cashback / Direct Rail (No Points)'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
                  <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3">
                    <p className="text-[rgb(var(--text-secondary))]">Current Benefit</p>
                    <p className="font-bold text-base mt-0.5">{formatINR(Number(simRes.baseline_net_benefit_inr))}</p>
                  </div>
                  <div
                    className={`rounded-[14px] p-3 border ${
                      isNetCost
                        ? 'bg-danger-500/8 border-danger-500/25'
                        : 'bg-[rgb(var(--bg-surface-sub))] hairline-border'
                    }`}
                  >
                    <p className="text-[rgb(var(--text-secondary))]">
                      {isNetCost ? 'Simulated Net Cost' : 'Simulated Benefit'}
                    </p>
                    <p className={`font-bold text-base mt-0.5 ${isNetCost ? 'text-danger-600 dark:text-red-400' : ''}`}>
                      {formatINR(Number(simRes.simulated_net_benefit_inr))}
                    </p>
                  </div>
                  <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3">
                    <p className="text-[rgb(var(--text-secondary))]">Delta Impact</p>
                    <p className={`font-bold text-base mt-0.5 ${Number(simRes.impact_delta_inr) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-danger-600 dark:text-red-400'}`}>
                      {formatINR(Number(simRes.impact_delta_inr))}
                      {simRes.impact_delta_pct !== null && simRes.impact_delta_pct !== undefined
                        ? ` (${Number(simRes.impact_delta_pct) > 0 ? '+' : ''}${simRes.impact_delta_pct}%)`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Cap Split & Monthly Allowance Breakdown */}
                <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3.5 space-y-2 tabular-nums">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">Cap Constraints &amp; Monthly Allowance</p>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-[rgb(var(--text-secondary))] block">Per-Transaction Cap</span>
                      <strong>
                        {capStatus.per_txn_cap_inr !== null && capStatus.per_txn_cap_inr !== undefined
                          ? formatINR(Number(capStatus.per_txn_cap_inr))
                          : 'Uncapped'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[rgb(var(--text-secondary))] block">Monthly Cap / Used</span>
                      <strong>
                        {capStatus.monthly_cap_inr !== null && capStatus.monthly_cap_inr !== undefined
                          ? `${formatINR(Number(capStatus.monthly_cap_inr))} (Used ${formatINR(Number(capStatus.monthly_used_inr || 0))})`
                          : 'Not configured'}
                      </strong>
                    </div>
                  </div>
                  {capStatus.remaining_monthly_allowance_inr !== null && capStatus.remaining_monthly_allowance_inr !== undefined && (
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[11px]">
                        <span>Remaining Monthly Allowance: <strong>{formatINR(Number(capStatus.remaining_monthly_allowance_inr))}</strong></span>
                        <span>{String(capStatus.monthly_utilisation_pct || 0)}% used</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-primary-600 rounded-full"
                          style={{ width: `${Math.min(100, Number(capStatus.monthly_utilisation_pct || 0))}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-[rgb(var(--text-tertiary))]">
                        Cycle: {String(capStatus.billing_period_label)} · Est. Reset: {String(capStatus.estimated_reset_date)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Step-by-Step Arithmetic Breakdown */}
                <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3.5 space-y-1.5 tabular-nums text-[11px]">
                  <p className="font-semibold text-xs text-[rgb(var(--text-primary))]">Calculation Breakdown</p>
                  <div className="flex justify-between">
                    <span className="text-[rgb(var(--text-secondary))]">Baseline Promo (Instant Disc + Cashback)</span>
                    <span>{formatINR(Number(breakdown.baseline_promo_total_inr || 0))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[rgb(var(--text-secondary))]">Promo After Per-Txn &amp; Monthly Caps</span>
                    <span>{formatINR(Number(breakdown.simulated_promo_after_caps_inr || 0))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[rgb(var(--text-secondary))]">Reward Points Value ({String(breakdown.reward_points_earned || 0)} pts)</span>
                    <span>{formatINR(Number(breakdown.simulated_reward_value_inr || 0))}</span>
                  </div>
                  <div className="flex justify-between text-danger-600 dark:text-red-400">
                    <span>Gateway Fee ({String(breakdown.convenience_fee_pct || 0)}%)</span>
                    <span>-{formatINR(Number(breakdown.gross_convenience_fee_inr || 0))}</span>
                  </div>
                  <div className="flex justify-between text-danger-600 dark:text-red-400">
                    <span>GST on Fee ({String(breakdown.gst_rate_pct || 18)}%)</span>
                    <span>-{formatINR(Number(breakdown.gst_on_fee_inr || 0))}</span>
                  </div>
                  <div className="flex justify-between font-bold pt-1.5 border-t border-[rgb(var(--separator)/var(--separator-alpha))]">
                    <span>{isNetCost ? 'Net Out-of-Pocket Cost' : 'Simulated Net Benefit'}</span>
                    <span className={isNetCost ? 'text-danger-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}>
                      {formatINR(Number(simRes.simulated_net_benefit_inr))}
                    </span>
                  </div>
                </div>

                {/* Assumptions & Provenance */}
                <div className="rounded-[14px] hairline-border p-3 text-[11px] text-[rgb(var(--text-secondary))] space-y-1">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">Assumptions &amp; Data Provenance</p>
                  <p><strong>Engine:</strong> {String(provenance.engine || 'Deterministic Decimal Engine')}</p>
                  <p><strong>Offer Source:</strong> {String(provenance.offer_data_source || 'Verified active offers')}</p>
                  <p><strong>Wallet Scope:</strong> {String(provenance.wallet_scope || 'Benchmark rails')}</p>
                  {assumptions.map((a, idx) => (
                    <p key={idx}>• {a}</p>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Feature 131 */}
      {tab === 'conflicts' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-3 min-w-0">
            <h2 className="text-base font-bold flex items-start gap-2.5 leading-snug">
              <SmartIcon icon={AlertTriangle} enclosed tone="warning" className="mt-0.5" />
              <span className="min-w-0">Offer Data Conflict Queue</span>
            </h2>
            {confNotice && <p className="text-xs text-primary-600 dark:text-primary-400">{confNotice}</p>}
            {conflicts.length === 0 ? (
              <p className="text-xs text-[rgb(var(--text-secondary))]">No active offer conflicts loaded from backend.</p>
            ) : (
              conflicts.map((c) => (
                <div key={String(c.id)} className="rounded-xl hairline-border p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-sm">{String(c.title)}</span>
                    <Badge variant={c.status === 'RESOLVED' ? 'success' : 'warning'}>{String(c.status)}</Badge>
                  </div>
                  <p><strong>{String(c.source_a_name)}:</strong> {String(c.source_a_claim)}</p>
                  <p><strong>{String(c.source_b_name)}:</strong> {String(c.source_b_claim)}</p>
                  {user?.is_admin && c.status !== 'RESOLVED' && (
                    <Button size="sm" variant="outline" onClick={() => void resolveConflict(String(c.id))} leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                      Resolve as Admin
                    </Button>
                  )}
                </div>
              ))
            )}
          </Card>

          <Card className="space-y-3 min-w-0">
            <h3 className="text-base font-bold">Route New Offer Conflict for Verification</h3>
            <Input label="Conflict Summary Title" value={confTitle} onChange={(e) => setConfTitle(e.target.value)} placeholder="e.g. Flipkart Axis 5% Exclusion Conflict" />
            <Input label="Source A Name" value={confSrcA} onChange={(e) => setConfSrcA(e.target.value)} />
            <Input label="Source A Claim" value={confClaimA} onChange={(e) => setConfClaimA(e.target.value)} />
            <Input label="Source B Name" value={confSrcB} onChange={(e) => setConfSrcB(e.target.value)} />
            <Input label="Source B Claim" value={confClaimB} onChange={(e) => setConfClaimB(e.target.value)} />
            <Button onClick={() => void submitConflict()} className="w-full">Route to Verification Queue</Button>
          </Card>
        </div>
      )}

      {/* Feature 132 */}
      {tab === 'mcc' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4 min-w-0">
            <h2 className="text-base font-bold flex items-start gap-2.5 leading-snug">
              <SmartIcon icon={Tag} enclosed tone="primary" className="mt-0.5" />
              <span className="min-w-0">Merchant Category (MCC) Intelligence</span>
            </h2>
            <Input
              label="Merchant Name (Try: IndianOil, Amazon India, BigBasket, or Unknown Shop)"
              value={mccMerchant}
              onChange={(e) => setMccMerchant(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
            {mccError && <p className="text-xs text-danger-600 dark:text-red-400">{mccError}</p>}
            <Button onClick={() => void runMccCheck()} className="w-full">Inspect Category &amp; Exclusion Impact</Button>
          </Card>

          <Card className="space-y-3 min-w-0">
            {!mccRes ? (
              <p className="text-xs text-[rgb(var(--text-secondary))]">Look up any merchant to inspect verified MCC mapping or uncertain-code warnings.</p>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-sm">{String(mccRes.matched_merchant || mccRes.merchant_query)}</span>
                  <Badge variant={mccRes.certainty === 'VERIFIED_MERCHANT_MCC' ? 'success' : 'warning'}>
                    {String(mccRes.certainty)}
                  </Badge>
                </div>
                <p><strong>Category Code:</strong> {String(mccRes.category_code)} ({String(mccRes.category_name)})</p>
                <div className="space-y-1 pt-1">
                  {((mccRes.benefit_impact_warnings as string[]) || []).map((w, i) => (
                    <p key={i} className="text-[rgb(var(--text-secondary))]">• {w}</p>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Feature 133 */}
      {tab === 'health' && (
        <div className="space-y-5">
          {healthError && (
            <Card variant="bordered" className="text-xs text-danger-600 dark:text-red-400">
              {healthError}
            </Card>
          )}
          {intHealth && (
            <>
              {Boolean(intHealth.telemetry_disclosure) && (
                <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-4 py-2.5 text-xs text-[rgb(var(--text-secondary))]">
                  {String(intHealth.telemetry_disclosure)}
                </div>
              )}
              <div className="grid sm:grid-cols-3 gap-4">
                <Card>
                  <p className="text-xs font-bold uppercase text-[rgb(var(--text-secondary))]">Overall Health</p>
                  <div className="mt-1"><Badge variant={intHealth.overall_platform_health === 'HEALTHY' ? 'success' : 'warning'}>{String(intHealth.overall_platform_health)}</Badge></div>
                </Card>
                <Card>
                  <p className="text-xs font-bold uppercase text-[rgb(var(--text-secondary))]">Unverified Offers Backlog</p>
                  <p className="text-2xl font-extrabold tabular-nums mt-1">{String(intHealth.unverified_offers_queue)}</p>
                </Card>
                <Card>
                  <p className="text-xs font-bold uppercase text-[rgb(var(--text-secondary))]">Unresolved Conflicts</p>
                  <p className="text-2xl font-extrabold tabular-nums mt-1">{String(intHealth.unresolved_offer_conflicts)}</p>
                </Card>
              </div>

              <Card className="space-y-3">
                <h2 className="text-base font-bold flex items-start gap-2.5 leading-snug">
                  <SmartIcon icon={Activity} enclosed tone="primary" className="mt-0.5" />
                  <span className="min-w-0">Connected Services &amp; Sync Telemetry</span>
                </h2>
                {Array.isArray(intHealth.ai_providers) && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pb-2">
                    {(intHealth.ai_providers as Record<string, unknown>[]).map((ap) => (
                      <div key={String(ap.provider)} className="rounded-xl hairline-border p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold uppercase">{String(ap.provider)}</span>
                          <Badge variant={ap.authorized ? 'success' : 'warning'}>{String(ap.status)}</Badge>
                        </div>
                        <p className="text-[11px] text-[rgb(var(--text-secondary))]">{String(ap.billing_mode)}</p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="divide-y divide-[rgb(var(--separator)/var(--separator-alpha))]">
                  {((intHealth.services as Record<string, unknown>[]) || []).map((s) => (
                    <div key={String(s.id)} className="py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm flex items-center gap-2 flex-wrap">
                          <span>{String(s.name)}</span>
                          <Badge variant="neutral">{String(s.type)}</Badge>
                        </p>
                        {Boolean(s.telemetry_source) && (
                          <p className="text-[11px] text-[rgb(var(--text-tertiary))]">{String(s.telemetry_source)}</p>
                        )}
                        {Boolean(s.incident_summary) && <p className="text-amber-600 dark:text-amber-400">{String(s.incident_summary)}</p>}
                      </div>
                      <div className="flex items-center gap-3 tabular-nums shrink-0 flex-wrap">
                        <span>{String(s.latency_ms)}ms</span>
                        <span>{String(s.success_rate_pct)}% ok</span>
                        <span>{String(s.error_count_24h)} errs/24h</span>
                        <Badge variant={s.status === 'OPERATIONAL' ? 'success' : 'warning'}>{String(s.status)}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </div>
      )}
    </AppShell>
  )
}
