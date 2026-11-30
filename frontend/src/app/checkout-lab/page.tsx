'use client'

import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  BadgeCheck,
  Layers,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SmartIcon } from '@/components/ui/SmartIcon'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { paymentIntelApi, shoppingIntelApi } from '@/lib/api/endpoints'
import { formatINR } from '@/lib/utils'

type TabKey = 'checkout' | 'acceptance' | 'recovery' | 'fx' | 'simulator' | 'reconcile'

export default function CheckoutLabPage() {
  const [tab, setTab] = useState<TabKey>('checkout')

  // Checkout & Stacking (71, 74)
  const [chkAmt, setChkAmt] = useState('25000')
  const [chkMerch, setChkMerch] = useState('Amazon India')
  const [chkCoupon, setChkCoupon] = useState('SMART500')
  const [chkRes, setChkRes] = useState<Record<string, unknown> | null>(null)
  const [chkLoading, setChkLoading] = useState(false)

  // Acceptance Predictor (72)
  const [accMerch, setAccMerch] = useState('BigBasket')
  const [accRes, setAccRes] = useState<Record<string, unknown> | null>(null)

  // Failure Recovery (73)
  const [failCode, setFailCode] = useState('3DS_TIMEOUT')
  const [failMethod, setFailMethod] = useState('HDFC Millennia')
  const [failAmt, setFailAmt] = useState('15000')
  const [debited, setDebited] = useState(true)
  const [recRes, setRecRes] = useState<Record<string, unknown> | null>(null)

  // Currency / DCC Trap (75)
  const [fxAmt, setFxAmt] = useState('150')
  const [fxCur, setFxCur] = useState('USD')
  const [fxMarkup, setFxMarkup] = useState('3.5')
  const [fxRes, setFxRes] = useState<Record<string, unknown> | null>(null)

  // Checkout & Delivery Simulator + Threshold (86, 87, 90)
  const [simMerch, setSimMerch] = useState('Swiggy')
  const [simSub, setSimSub] = useState('420')
  const [simMember, setSimMember] = useState(false)
  const [simRes, setSimRes] = useState<Record<string, unknown> | null>(null)

  // Receipt Reconciliation + Refund Impact + Loyalty (88, 89, 91)
  const [rcpMerch, setRcpMerch] = useState('Amazon India')
  const [rcpAmt, setRcpAmt] = useState('25000')
  const [rcpApplied, setRcpApplied] = useState('0')
  const [rcpText, setRcpText] = useState('Order #402-8819201 Total ₹25,000 Discount ₹0')
  const [rcpRes, setRcpRes] = useState<Record<string, unknown> | null>(null)

  const [refOrig, setRefOrig] = useState('6000')
  const [refAmt, setRefAmt] = useState('2000')
  const [refDisc, setRefDisc] = useState('600')
  const [refMin, setRefMin] = useState('5000')
  const [refRes, setRefRes] = useState<Record<string, unknown> | null>(null)

  const [loyaltyRes, setLoyaltyRes] = useState<Record<string, unknown> | null>(null)

  const runCheckout = async () => {
    setChkLoading(true)
    try {
      const res = await paymentIntelApi.checkoutAnalyze({
        amount: Number(chkAmt) || 1000,
        merchant_name: chkMerch,
        coupon_code: chkCoupon || undefined,
      })
      setChkRes(res)
    } catch {
      const a = Number(chkAmt) || 25000
      setChkRes({
        merchant_name: chkMerch,
        amount: a,
        recommended_option: {
          rail_label: 'HDFC Millennia',
          net_benefit: Math.min(a * 0.1, 1500),
          final_payable: a - Math.min(a * 0.1, 1500),
          confidence: 'HIGH',
          explanation: 'Demo preview: 10% instant discount capped at ₹1,500.',
        },
        stacking_scenarios: [
          {
            scenario_name: 'Coupon + Bank Offer (Non-double-counted)',
            layers: ['1. Coupon on cart', '2. Bank instant discount on net payable'],
            combined_net_savings: Math.min(a * 0.1, 1500) + (chkCoupon ? 500 : 0),
            final_payable: a - Math.min(a * 0.1, 1500) - (chkCoupon ? 500 : 0),
            stacking_rule: 'CONDITIONAL — Bank offer applies on post-coupon net amount.',
          },
          {
            scenario_name: 'Gift Card Balance + Bank Instant Discount',
            layers: ['Gift voucher checkout', 'Bank discount'],
            combined_net_savings: 0,
            final_payable: a,
            stacking_rule: 'INCOMPATIBLE — Gift balance checkouts exclude bank instant discounts.',
          },
        ],
      })
    } finally {
      setChkLoading(false)
    }
  }

  const runAcceptance = async () => {
    try {
      setAccRes(await paymentIntelApi.acceptancePredict(accMerch))
    } catch {
      setAccRes({
        merchant_name: accMerch,
        confidence: 'ESTIMATED',
        rails: { UPI: true, RUPAY_UPI: true, VISA: true, MASTERCARD: true, AMEX: false, DINERS: false, NET_BANKING: true, WALLETS: true, EMI: true, SPLIT_TENDER: true },
        notes: 'Demo acceptance estimate — connect backend for live verified registry.',
        wallet_compatibility: [],
      })
    }
  }

  const runRecovery = async () => {
    try {
      setRecRes(
        await paymentIntelApi.failureRecovery({
          failure_reason: failCode,
          failed_method_label: failMethod,
          merchant_name: 'Amazon India',
          amount: Number(failAmt) || 1000,
          amount_debited: debited,
        })
      )
    } catch {
      setRecRes({
        failure_code: failCode,
        probable_cause: 'ACS OTP timeout or gateway session disconnect.',
        duplicate_charge_risk: debited ? 'HIGH — Verify debit reversal before retrying' : 'LOW',
        safety_steps: ['Check SMS/statement for pending debit', 'RBI reversal TAT: T+1 UPI / T+5 cards'],
        safe_alternatives: [{ rank: 1, rail_label: 'HDFC UPI (GPay)', net_benefit: 150, final_payable: Number(failAmt) - 150, why_safe: 'Independent payment rail' }],
      })
    }
  }

  const runFx = async () => {
    try {
      setFxRes(
        await paymentIntelApi.currencyTrap({
          foreign_amount: Number(fxAmt) || 100,
          foreign_currency: fxCur,
          card_fx_markup_pct: Number(fxMarkup) || 0,
        })
      )
    } catch {
      const f = Number(fxAmt) || 150
      const base = f * 84.5
      const mk = base * ((Number(fxMarkup) || 3.5) / 100)
      const gst = mk * 0.18
      const fcTotal = base + mk + gst
      const dcc = base * 1.055
      setFxRes({
        foreign_currency: fxCur,
        spot_inr_equivalent: base,
        fx_markup_inr: mk,
        gst_on_markup_inr: gst,
        pay_in_foreign_currency_total_inr: fcTotal,
        pay_in_inr_dcc_total_inr: dcc,
        dcc_extra_cost_inr: dcc - fcTotal,
        recommended_billing_currency: fxCur,
        warnings: [`Paying in INR (DCC) costs ₹${(dcc - fcTotal).toFixed(2)} MORE than paying in ${fxCur}.`],
      })
    }
  }

  const runSim = async () => {
    try {
      setSimRes(
        await shoppingIntelApi.checkoutSimulate({
          merchant_name: simMerch,
          cart_subtotal: Number(simSub) || 400,
          has_merchant_membership: simMember,
        })
      )
    } catch {
      const sub = Number(simSub) || 420
      const deliv = simMember ? 0 : 39
      setSimRes({
        merchant_name: simMerch,
        cart_subtotal: sub,
        delivery_fee: deliv,
        platform_fee: 10,
        gross_checkout_total: sub + deliv + 10,
        recommended_payment: { rail_label: 'RUPAY125 / UPI', instant_discount: 0, cashback_and_rewards: 20, final_payable: sub + deliv + 10, net_benefit: 20 },
        delivery_intelligence: { delivery_note: simMember ? 'Membership waives delivery fee' : 'Membership saves ₹39 delivery fee' },
        cart_threshold_opportunities: sub < 499 ? [{ offer_title: 'Swiggy RUPAY125', extra_spend_needed: 499 - sub, benefit_unlocked: 125, recommendation: `Add ₹${499 - sub} only if needed — unlocks ₹125 off` }] : [],
      })
    }
  }

  const runReconcile = async () => {
    try {
      setRcpRes(
        await shoppingIntelApi.receiptReconcile({
          merchant_name: rcpMerch,
          payment_method_label: 'HDFC Millennia',
          purchase_amount: Number(rcpAmt) || 1000,
          actual_discount_or_cashback: Number(rcpApplied) || 0,
          raw_receipt_text: rcpText,
        })
      )
    } catch {
      setRcpRes({
        status: 'SHORTFALL',
        expected_benefit: 1500,
        actual_benefit_applied: Number(rcpApplied) || 0,
        discrepancy_amount: Math.max(0, 1500 - (Number(rcpApplied) || 0)),
        findings: ['Demo reconciliation: expected ₹1,500 instant discount vs applied amount.'],
      })
    }
  }

  const runRefund = async () => {
    try {
      setRefRes(
        await shoppingIntelApi.refundImpact({
          original_amount: Number(refOrig) || 1000,
          refund_amount: Number(refAmt) || 500,
          original_discount_received: Number(refDisc) || 0,
          min_offer_threshold: Number(refMin) || undefined,
        })
      )
    } catch {
      const rem = (Number(refOrig) || 6000) - (Number(refAmt) || 2000)
      const broken = rem > 0 && rem < (Number(refMin) || 5000)
      setRefRes({
        remaining_kept_spend: rem,
        threshold_broken: broken,
        discount_clawback_inr: broken ? Number(refDisc) : 200,
        expected_net_refund_to_source_inr: (Number(refAmt) || 2000) - (broken ? Number(refDisc) : 200),
        explanation: broken ? 'Remaining spend dropped below offer minimum — full discount claws back.' : 'Proportional clawback.',
      })
    }
  }

  useEffect(() => {
    runCheckout()
    runAcceptance()
    runRecovery()
    runFx()
    runSim()
    shoppingIntelApi.loyaltyOverlaps().then(setLoyaltyRes).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
    { key: 'checkout', label: 'Checkout & Stacking', icon: Layers },
    { key: 'acceptance', label: 'Acceptance Predictor', icon: CheckCircle2 },
    { key: 'recovery', label: 'Failure Recovery', icon: RefreshCw },
    { key: 'fx', label: 'FX / DCC Trap', icon: Globe },
    { key: 'simulator', label: 'Cart & Delivery Sim', icon: ShoppingCart },
    { key: 'reconcile', label: 'Receipt & Refund', icon: Receipt },
  ]

  return (
    <AppShell
      title="Checkout & Shopping Intelligence"
      subtitle="Acceptance, offer stacking, failure recovery, DCC traps, delivery & receipt audits"
    >
      <div className="overflow-x-auto no-scrollbar pb-1">
        <SegmentedControl
          layoutId="checkout-lab-tabs"
          ariaLabel="Checkout & shopping intelligence tools"
          size="sm"
          value={tab}
          onChange={setTab}
          options={TABS.map((t) => {
            const Icon = t.icon
            return { value: t.key, label: t.label, icon: <Icon className="w-3.5 h-3.5" /> }
          })}
        />
      </div>

      {tab === 'checkout' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-4 space-y-4 h-fit">
            <h2 className="text-base font-bold">Checkout & Stacking Input</h2>
            <Input label="Amount (₹)" type="number" value={chkAmt} onChange={(e) => setChkAmt(e.target.value)} />
            <Input label="Merchant" value={chkMerch} onChange={(e) => setChkMerch(e.target.value)} />
            <Input label="Coupon Code (Optional)" value={chkCoupon} onChange={(e) => setChkCoupon(e.target.value.toUpperCase())} />
            <Button onClick={runCheckout} isLoading={chkLoading} className="w-full" leftIcon={<Sparkles className="w-4 h-4" />}>
              Analyse Checkout & Stacking
            </Button>
          </Card>

          <div className="lg:col-span-8 space-y-4">
            {chkRes && (
              <>
                <Card className="border-primary-300 dark:border-primary-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="primary">Best Legitimate Option</Badge>
                    <Badge variant="success">
                      {String((chkRes.recommended_option as Record<string, unknown>)?.confidence || 'HIGH')}
                    </Badge>
                  </div>
                  <h3 className="text-xl font-bold">
                    {String((chkRes.recommended_option as Record<string, unknown>)?.rail_label)}
                  </h3>
                  <p className="text-sm text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                    Net Benefit: {formatINR(Number((chkRes.recommended_option as Record<string, unknown>)?.net_benefit || 0))} · Payable: {formatINR(Number((chkRes.recommended_option as Record<string, unknown>)?.final_payable || 0))}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-zinc-400">
                    {String((chkRes.recommended_option as Record<string, unknown>)?.explanation || '')}
                  </p>
                </Card>

                <Card className="space-y-3">
                  <h3 className="text-base font-bold">Offer Stacking Matrix (Zero Double-Counting)</h3>
                  <div className="space-y-3">
                    {((chkRes.stacking_scenarios as Record<string, unknown>[]) || []).map((sc, i) => {
                      const incompat = String(sc.stacking_rule).startsWith('INCOMPATIBLE')
                      return (
                        <div key={i} className="rounded-xl border border-slate-200/80 dark:border-zinc-800 p-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm">{String(sc.scenario_name)}</span>
                            <Badge variant={incompat ? 'error' : 'success'}>
                              {incompat ? 'Incompatible' : `Save ${formatINR(Number(sc.combined_net_savings))}`}
                            </Badge>
                          </div>
                          <ul className="text-xs text-slate-500 dark:text-zinc-400 list-disc pl-4">
                            {((sc.layers as string[]) || []).map((l, idx) => <li key={idx}>{l}</li>)}
                          </ul>
                          <p className="text-xs font-medium text-slate-700 dark:text-zinc-300">{String(sc.stacking_rule)}</p>
                        </div>
                      )
                    })}
                  </div>
                </Card>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'acceptance' && (
        <div className="space-y-4">
          <Card className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full">
              <Input label="Merchant Name" value={accMerch} onChange={(e) => setAccMerch(e.target.value)} placeholder="BigBasket, Amazon India, IRCTC, MakeMyTrip..." />
            </div>
            <Button onClick={runAcceptance}>Check Payment Acceptance</Button>
          </Card>

          {accRes && (
            <Card className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-lg font-bold">{String(accRes.merchant_name)}</h2>
                <Badge variant={accRes.confidence === 'VERIFIED' ? 'success' : 'warning'}>
                  {String(accRes.confidence)}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{String(accRes.notes || '')}</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {Object.entries((accRes.rails as Record<string, boolean>) || {}).map(([rail, ok]) => (
                  <div key={rail} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3 flex items-center justify-between text-xs">
                    <span className="font-medium">{rail.replace('_', ' ')}</span>
                    <Badge variant={ok ? 'success' : 'error'}>{ok ? 'Yes' : 'No'}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {tab === 'recovery' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5 space-y-4">
            <h2 className="text-base font-bold">Failed Transaction Details</h2>
            <Select label="Failure Symptom" value={failCode} onChange={(e) => setFailCode(e.target.value)}>
              <option value="3DS_TIMEOUT">3D-Secure OTP Timeout</option>
              <option value="UPI_BANK_SERVER_DOWN">UPI Bank Server Down</option>
              <option value="DAILY_LIMIT_EXCEEDED">Daily UPI / Card Limit Exceeded</option>
              <option value="INTL_TXN_DISABLED">International Txn Disabled</option>
              <option value="GATEWAY_DECLINE">Gateway / Network Decline</option>
            </Select>
            <Input label="Failed Payment Method" value={failMethod} onChange={(e) => setFailMethod(e.target.value)} />
            <Input label="Attempted Amount (₹)" type="number" value={failAmt} onChange={(e) => setFailAmt(e.target.value)} />
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-1">
              <Switch label="Money was debited / SMS received" checked={debited} onCheckedChange={setDebited} />
            </div>
            <Button onClick={runRecovery} className="w-full">Diagnose & Suggest Safe Backup</Button>
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            {recRes && (
              <>
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-500" />
                  <h3 className="text-base font-bold">Duplicate Charge Risk: {String(recRes.duplicate_charge_risk)}</h3>
                </div>
                <p className="text-sm text-slate-600 dark:text-zinc-300">{String(recRes.probable_cause)}</p>
                <ul className="space-y-1 text-xs text-slate-500 dark:text-zinc-400 list-disc pl-4">
                  {((recRes.safety_steps as string[]) || []).map((s, i) => <li key={i}>{s}</li>)}
                </ul>
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Safest Alternative Methods</p>
                  {((recRes.safe_alternatives as Record<string, unknown>[]) || []).map((alt, i) => (
                    <div key={i} className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold">#{String(alt.rank)} {String(alt.rail_label)}</p>
                        <p className="text-slate-500">{String(alt.why_safe)}</p>
                      </div>
                      <span className="font-bold text-emerald-600 tabular-nums">Save {formatINR(Number(alt.net_benefit))}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'fx' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5 space-y-4">
            <h2 className="text-base font-bold">Currency Conversion & DCC Trap Detector</h2>
            <Input label="Foreign Price" type="number" value={fxAmt} onChange={(e) => setFxAmt(e.target.value)} />
            <Select label="Local Merchant Currency" value={fxCur} onChange={(e) => setFxCur(e.target.value)}>
              {['USD', 'EUR', 'GBP', 'AED', 'SGD', 'THB'].map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Input label="Your Card FX Markup (%)" type="number" step="0.1" value={fxMarkup} onChange={(e) => setFxMarkup(e.target.value)} />
            <Button onClick={runFx} className="w-full">Detect Hidden FX / DCC Traps</Button>
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            {fxRes && (
              <>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 p-4">
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">Pay in {String(fxRes.foreign_currency)} (Recommended)</p>
                    <p className="text-2xl font-bold tabular-nums mt-1">{formatINR(Number(fxRes.pay_in_foreign_currency_total_inr))}</p>
                    <p className="text-xs text-slate-500 mt-1">Includes markup ₹{Number(fxRes.fx_markup_inr).toFixed(2)} + 18% GST ₹{Number(fxRes.gst_on_markup_inr).toFixed(2)}</p>
                  </div>
                  <div className="rounded-xl bg-red-50 dark:bg-red-500/10 p-4">
                    <p className="text-xs text-red-700 dark:text-red-300 font-semibold">Merchant DCC in INR (Trap)</p>
                    <p className="text-2xl font-bold tabular-nums mt-1">{formatINR(Number(fxRes.pay_in_inr_dcc_total_inr))}</p>
                    <p className="text-xs text-red-600 mt-1">Extra cost: +{formatINR(Number(fxRes.dcc_extra_cost_inr))}</p>
                  </div>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-zinc-300">
                  {((fxRes.warnings as string[]) || []).map((w, i) => (
                    <li key={i} className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" /><span>{w}</span></li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'simulator' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-4 space-y-4">
            <h2 className="text-base font-bold">Checkout & Delivery Simulator</h2>
            <Input label="Merchant" value={simMerch} onChange={(e) => setSimMerch(e.target.value)} />
            <Input label="Cart Subtotal (₹)" type="number" value={simSub} onChange={(e) => setSimSub(e.target.value)} />
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-1">
              <Switch label="Active Prime / Swiggy One / Zomato Gold pass" checked={simMember} onCheckedChange={setSimMember} />
            </div>
            <Button onClick={runSim} className="w-full">Simulate Full Checkout</Button>
          </Card>

          <Card className="lg:col-span-8 space-y-4">
            {simRes && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 dark:bg-zinc-950/60 p-4 rounded-xl">
                  <div><p className="text-slate-500">Subtotal</p><p className="font-bold tabular-nums">{formatINR(Number(simRes.cart_subtotal))}</p></div>
                  <div><p className="text-slate-500">Delivery + Platform</p><p className="font-bold tabular-nums">{formatINR(Number(simRes.delivery_fee) + Number(simRes.platform_fee))}</p></div>
                  <div><p className="text-slate-500">Recommended Rail</p><p className="font-bold">{String((simRes.recommended_payment as Record<string, unknown>)?.rail_label)}</p></div>
                  <div><p className="text-slate-500">Net Final Cost</p><p className="font-bold text-emerald-600 tabular-nums">{formatINR(Number((simRes.recommended_payment as Record<string, unknown>)?.final_payable))}</p></div>
                </div>
                <p className="text-xs text-slate-600 dark:text-zinc-300">
                  <strong>Delivery Intelligence:</strong> {String((simRes.delivery_intelligence as Record<string, unknown>)?.delivery_note)}
                </p>
                {((simRes.cart_threshold_opportunities as Record<string, unknown>[]) || []).length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase text-primary-600">Cart Threshold Intelligence</p>
                    {((simRes.cart_threshold_opportunities as Record<string, unknown>[]) || []).map((t, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3 text-xs space-y-1">
                        <p className="font-semibold">{String(t.offer_title)}</p>
                        <p className="text-slate-500">{String(t.recommendation)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'reconcile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch">
          <Card className="space-y-4 min-w-0 h-full flex flex-col" data-module="receipt-reconciliation">
            <h2 className="text-base font-bold flex items-center gap-2.5 leading-snug">
              <SmartIcon icon={Receipt} enclosed tone="primary" />
              <span className="min-w-0">Receipt-to-Offer Reconciliation</span>
            </h2>
            <Input label="Merchant" value={rcpMerch} onChange={(e) => setRcpMerch(e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Paid Amount (₹)" type="number" value={rcpAmt} onChange={(e) => setRcpAmt(e.target.value)} />
              <Input label="Discount/CB Applied (₹)" type="number" value={rcpApplied} onChange={(e) => setRcpApplied(e.target.value)} />
            </div>
            <Input label="Paste Receipt Snippet" value={rcpText} onChange={(e) => setRcpText(e.target.value)} />
            <Button onClick={runReconcile} className="w-full">Reconcile Receipt</Button>
            {rcpRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3.5 text-xs space-y-1.5">
                <Badge variant={rcpRes.status === 'MATCHED' ? 'success' : 'warning'}>{String(rcpRes.status)}</Badge>
                <p className="font-semibold">Shortfall Detected: {formatINR(Number(rcpRes.discrepancy_amount))}</p>
                {((rcpRes.findings as string[]) || []).map((f, i) => <p key={i} className="text-slate-500">{f}</p>)}
              </div>
            )}
          </Card>

          <Card className="space-y-4 min-w-0 h-full flex flex-col" data-module="refund-impact">
            <h2 className="text-base font-bold flex items-center gap-2.5 leading-snug">
              <SmartIcon icon={RotateCcw} enclosed tone="primary" />
              <span className="min-w-0">Refund Impact Calculator</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Original Order (₹)" type="number" value={refOrig} onChange={(e) => setRefOrig(e.target.value)} />
              <Input label="Refund Amount (₹)" type="number" value={refAmt} onChange={(e) => setRefAmt(e.target.value)} />
              <Input label="Discount Received (₹)" type="number" value={refDisc} onChange={(e) => setRefDisc(e.target.value)} />
              <Input label="Offer Min Threshold (₹)" type="number" value={refMin} onChange={(e) => setRefMin(e.target.value)} />
            </div>
            <Button onClick={runRefund} variant="outline" className="w-full">Calculate Refund Clawback</Button>
            {refRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3.5 text-xs space-y-1">
                <p className="font-semibold">Expected Net Refund: {formatINR(Number(refRes.expected_net_refund_to_source_inr))}</p>
                <p className="text-amber-600">Discount Clawback: {formatINR(Number(refRes.discount_clawback_inr))}</p>
                <p className="text-slate-500">{String(refRes.explanation)}</p>
              </div>
            )}
          </Card>

          <Card className="space-y-4 min-w-0 h-full flex flex-col md:col-span-2 xl:col-span-1" data-module="loyalty-overlap">
            <h2 className="text-base font-bold flex items-center gap-2.5 leading-snug">
              <SmartIcon icon={BadgeCheck} enclosed tone="primary" />
              <span className="min-w-0">Loyalty Overlap Summary</span>
            </h2>
            {loyaltyRes ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-500">{String(loyaltyRes.enrolled_count)} programmes enrolled</p>
                {((loyaltyRes.programmes as Record<string, unknown>[]) || []).slice(0, 3).map((p, i) => (
                  <p key={i} className="text-xs text-slate-500"><strong>{String(p.name)}:</strong> {String(p.overlap_notes)}</p>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Loyalty overlap data is not available yet.</p>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  )
}
