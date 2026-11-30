'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  CheckCircle2,
  Package,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { nextgenApi } from '@/lib/api/endpoints'
import { formatDate, formatINR } from '@/lib/utils'

type PriceTab = 'unit_promo' | 'bundle_tax' | 'sku_region' | 'cash_bridge' | 'household'

export default function PriceHouseholdPage() {
  const [tab, setTab] = useState<PriceTab>('unit_promo')

  // 117 Unit Price
  const [unitAName, setUnitAName] = useState('Basmati Rice 1 kg Pack')
  const [unitAPrice, setUnitAPrice] = useState('145')
  const [unitAQty, setUnitAQty] = useState('1')
  const [unitAUnit, setUnitAUnit] = useState('kg')

  const [unitBName, setUnitBName] = useState('Basmati Rice 5 kg Family Bag')
  const [unitBPrice, setUnitBPrice] = useState('585')
  const [unitBQty, setUnitBQty] = useState('5')
  const [unitBUnit, setUnitBUnit] = useState('kg')
  const [unitRes, setUnitRes] = useState<Record<string, unknown> | null>(null)

  // 118 Promo Price Authenticity
  const [paQuery, setPaQuery] = useState('Samsung 990 PRO')
  const [paListed, setPaListed] = useState('9499')
  const [paMrp, setPaMrp] = useState('15999')
  const [paRes, setPaRes] = useState<Record<string, unknown> | null>(null)

  // 119 Bundle Value + 120 Tax & Fee Breakdown
  const [bunName, setBunName] = useState('Work-From-Home Tech Combo')
  const [bunPrice, setBunPrice] = useState('27990')
  const [comp1Price, setComp1Price] = useState('24999')
  const [comp2Price, setComp2Price] = useState('4500')
  const [comp2Need, setComp2Need] = useState(false)
  const [bunRes, setBunRes] = useState<Record<string, unknown> | null>(null)

  const [txListed, setTxListed] = useState('4999')
  const [txGst, setTxGst] = useState('18')
  const [txIncl, setTxIncl] = useState(true)
  const [txFee, setTxFee] = useState('99')
  const [txDisc, setTxDisc] = useState('250')
  const [txRes, setTxRes] = useState<Record<string, unknown> | null>(null)

  // 121 Product Match + 122 Regional Price
  const [skuSearch, setSkuSearch] = useState('')
  const [regionFilter, setRegionFilter] = useState('')
  const [skuRes, setSkuRes] = useState<Record<string, unknown> | null>(null)

  // 124 Cash & Digital Bridge
  const [bridgeData, setBridgeData] = useState<Record<string, unknown> | null>(null)
  const [cashMerch, setCashMerch] = useState('Local Kirana')
  const [cashCat, setCashCat] = useState('GROCERIES')
  const [cashAmt, setCashAmt] = useState('350')

  // 125 Shared Household Purchase Planner
  const [hhData, setHhData] = useState<Record<string, unknown> | null>(null)
  const [memName, setMemName] = useState('')
  const [memRails, setMemRails] = useState('RuPay UPI / Debit')
  const [planItem, setPlanItem] = useState('')
  const [planMerch, setPlanMerch] = useState('Amazon India')
  const [planAmt, setPlanAmt] = useState('12000')
  const [planMember, setPlanMember] = useState('Aarav Mehta')
  const [authNeeded, setAuthNeeded] = useState(false)

  const loadProducts = async (q = skuSearch, reg = regionFilter) => {
    try {
      setSkuRes(await nextgenApi.productMatch(q || undefined, reg || undefined))
    } catch {
      setSkuRes(null)
    }
  }

  useEffect(() => {
    let cancelled = false
    const init = async () => {
      try {
        const pm = await nextgenApi.productMatch()
        if (!cancelled) setSkuRes(pm)
      } catch {
        // ignore
      }
      try {
        const [cd, hh] = await Promise.all([nextgenApi.cashDigitalBridge(), nextgenApi.getHousehold()])
        if (!cancelled) {
          setAuthNeeded(false)
          setBridgeData(cd)
          setHhData(hh)
        }
      } catch {
        if (!cancelled) setAuthNeeded(true)
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [])

  const runUnitCompare = async () => {
    try {
      setUnitRes(
        await nextgenApi.compareUnitPrices([
          { label: unitAName, total_price: Number(unitAPrice) || 1, quantity: Number(unitAQty) || 1, unit: unitAUnit },
          { label: unitBName, total_price: Number(unitBPrice) || 1, quantity: Number(unitBQty) || 1, unit: unitBUnit },
        ])
      )
    } catch {
      // ignore
    }
  }

  const runPromoAuth = async () => {
    try {
      setPaRes(
        await nextgenApi.promoAuthenticity({
          product_query: paQuery,
          listed_price: Number(paListed) || 1000,
          stated_mrp: paMrp ? Number(paMrp) : undefined,
        })
      )
    } catch {
      // ignore
    }
  }

  const runBundle = async () => {
    try {
      setBunRes(
        await nextgenApi.bundleValue({
          bundle_name: bunName,
          bundle_price: Number(bunPrice) || 1000,
          components: [
            { name: 'Primary Product', standalone_price: Number(comp1Price) || 0, needed_by_user: true },
            { name: 'Bundled Extra Accessory', standalone_price: Number(comp2Price) || 0, needed_by_user: comp2Need },
          ],
        })
      )
    } catch {
      // ignore
    }
  }

  const runTaxFee = async () => {
    try {
      setTxRes(
        await nextgenApi.taxFeeBreakdown({
          listed_price: Number(txListed) || 1000,
          gst_rate_pct: Number(txGst) || 0,
          gst_inclusive: txIncl,
          platform_or_convenience_fee: Number(txFee) || 0,
          discount_applied: Number(txDisc) || 0,
        })
      )
    } catch {
      // ignore
    }
  }

  const addCash = async () => {
    try {
      await nextgenApi.addCashExpense({
        merchant_name: cashMerch,
        category: cashCat,
        amount: Number(cashAmt) || 100,
      })
      setBridgeData(await nextgenApi.cashDigitalBridge())
    } catch {
      // ignore
    }
  }

  const addMember = async () => {
    if (!memName.trim()) return
    try {
      await nextgenApi.addHouseholdMember({
        display_name: memName,
        preferred_payment_summary: memRails,
        consent_share_plans: true,
      })
      setMemName('')
      setHhData(await nextgenApi.getHousehold())
    } catch {
      // ignore
    }
  }

  const addPurchase = async () => {
    if (!planItem.trim()) return
    try {
      await nextgenApi.addHouseholdPurchase({
        item_name: planItem,
        target_merchant: planMerch,
        estimated_amount: Number(planAmt) || 1000,
        assigned_member_name: planMember,
        recommended_rail: 'Optimal Member Card / UPI',
        estimated_savings: Number(planAmt) * 0.05,
      })
      setPlanItem('')
      setHhData(await nextgenApi.getHousehold())
    } catch {
      // ignore
    }
  }

  return (
    <AppShell
      title="Price, Cash Bridge & Household Intelligence"
      subtitle="Unit-cost normaliser, fake-discount detector, bundle & GST deconstructor, SKU/regional matching, cash tracker & shared family planner (Features 117–125)."
    >
      {authNeeded && (
        <Card className="border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
          <span>Sign in to save offline cash entries or coordinate Shared Household plans.</span>
          <Link href="/auth"><Button size="sm" variant="outline">Sign In</Button></Link>
        </Card>
      )}

      <SegmentedControl
        layoutId="price-intel-tabs"
        ariaLabel="Price and household intelligence tools"
        size="sm"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'unit_promo', label: 'Unit & Promo Truth' },
          { value: 'bundle_tax', label: 'Bundle & GST/Fee' },
          { value: 'sku_region', label: 'SKU & Regional' },
          { value: 'cash_bridge', label: 'Cash & Digital' },
          { value: 'household', label: 'Household Planner' },
        ]}
      />

      {/* Tab 1: 117 Unit Price + 118 Promo Price Authenticity */}
      {tab === 'unit_promo' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-headline flex items-center gap-2">
              <Scale className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Feature 117 · Unit Price Intelligence
            </h2>
            <div className="grid sm:grid-cols-4 gap-2.5">
              <div className="sm:col-span-2">
                <Input label="Pack A Name" value={unitAName} onChange={(e) => setUnitAName(e.target.value)} />
              </div>
              <Input label="Price (₹)" type="number" value={unitAPrice} onChange={(e) => setUnitAPrice(e.target.value)} />
              <div className="grid grid-cols-2 gap-1.5">
                <Input label="Qty" type="number" value={unitAQty} onChange={(e) => setUnitAQty(e.target.value)} />
                <Select label="Unit" value={unitAUnit} onChange={(e) => setUnitAUnit(e.target.value)}>
                  {['g', 'kg', 'ml', 'l', 'pcs', 'pack'].map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </div>
            </div>
            <div className="grid sm:grid-cols-4 gap-2.5">
              <div className="sm:col-span-2">
                <Input label="Pack B Name" value={unitBName} onChange={(e) => setUnitBName(e.target.value)} />
              </div>
              <Input label="Price (₹)" type="number" value={unitBPrice} onChange={(e) => setUnitBPrice(e.target.value)} />
              <div className="grid grid-cols-2 gap-1.5">
                <Input label="Qty" type="number" value={unitBQty} onChange={(e) => setUnitBQty(e.target.value)} />
                <Select label="Unit" value={unitBUnit} onChange={(e) => setUnitBUnit(e.target.value)}>
                  {['g', 'kg', 'ml', 'l', 'pcs', 'pack'].map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </div>
            </div>
            <Button onClick={runUnitCompare} className="w-full">Compare Normalised Cost</Button>
            {unitRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-2">
                {Boolean(unitRes.warning) && <p className="text-amber-600">{String(unitRes.warning)}</p>}
                {((unitRes.ranked_options as Record<string, unknown>[]) || []).map((r, i) => (
                  <div key={i} className="flex justify-between">
                    <span className="font-semibold">#{i + 1} {String(r.label)}</span>
                    <span className="font-bold text-emerald-600 tabular-nums">
                      {formatINR(Number(r.normalized_unit_price_inr))} ({String(r.normalized_unit_label)})
                    </span>
                  </div>
                ))}
                <p className="text-slate-500">Winner saves <strong>{String(unitRes.savings_vs_worst_pct)}%</strong> per unit.</p>
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary-500" /> Feature 118 · Promotional Price Authenticity
            </h2>
            <Input label="Product / SKU Search (Try: Samsung 990 PRO or Sony WH-1000XM5)" value={paQuery} onChange={(e) => setPaQuery(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Current Listed Price (₹)" type="number" value={paListed} onChange={(e) => setPaListed(e.target.value)} />
              <Input label="Banner MRP (₹)" type="number" value={paMrp} onChange={(e) => setPaMrp(e.target.value)} />
            </div>
            <Button onClick={runPromoAuth} variant="outline" className="w-full">Audit Against 30d / 90d Price History</Button>
            {paRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Authenticity Verdict</span>
                  <Badge variant={String(paRes.authenticity_verdict).includes('GENUINE') ? 'success' : 'warning'}>
                    {String(paRes.authenticity_verdict)}
                  </Badge>
                </div>
                <p>30-Day Avg: {paRes.avg_30d_price_inr ? formatINR(Number(paRes.avg_30d_price_inr)) : 'N/A'} · 90-Day Low: {paRes.low_90d_price_inr ? formatINR(Number(paRes.low_90d_price_inr)) : 'N/A'}</p>
                <p className="text-slate-600 dark:text-zinc-300">{String(paRes.explanation)}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 2: 119 Bundle Value + 120 Tax & Fee Breakdown */}
      {tab === 'bundle_tax' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Package className="w-4 h-4 text-primary-500" /> Feature 119 · Bundle Value Intelligence
            </h2>
            <Input label="Bundle Offer Title" value={bunName} onChange={(e) => setBunName(e.target.value)} />
            <div className="grid grid-cols-3 gap-2">
              <Input label="Bundle Price (₹)" type="number" value={bunPrice} onChange={(e) => setBunPrice(e.target.value)} />
              <Input label="Item 1 Standalone (₹)" type="number" value={comp1Price} onChange={(e) => setComp1Price(e.target.value)} />
              <Input label="Item 2 Extra (₹)" type="number" value={comp2Price} onChange={(e) => setComp2Price(e.target.value)} />
            </div>
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-1">
              <Switch
                label="I genuinely want & would buy Item 2 even separately"
                checked={comp2Need}
                onCheckedChange={setComp2Need}
              />
            </div>
            <Button onClick={runBundle} className="w-full">Check Bundle vs Standalone Value</Button>
            {bunRes && (
              <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 text-xs space-y-1.5">
                <Badge variant={bunRes.verdict === 'WORTH_BUYING_BUNDLE' ? 'success' : 'warning'}>{String(bunRes.verdict)}</Badge>
                <p>True Personal Net Value: <strong>{formatINR(Number(bunRes.true_personal_net_value_inr))}</strong></p>
                <p className="text-[rgb(var(--text-secondary))]">{String(bunRes.explanation)}</p>
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-headline">Feature 120 · Tax &amp; Fee Breakdown</h2>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Listed Price (₹)" type="number" value={txListed} onChange={(e) => setTxListed(e.target.value)} />
              <Input label="GST Slab (%)" type="number" value={txGst} onChange={(e) => setTxGst(e.target.value)} />
              <Input label="Convenience / Platform Fee (₹)" type="number" value={txFee} onChange={(e) => setTxFee(e.target.value)} />
              <Input label="Discount Applied (₹)" type="number" value={txDisc} onChange={(e) => setTxDisc(e.target.value)} />
            </div>
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-1">
              <Switch
                label="Listed price already includes GST (MRP-inclusive India norm)"
                checked={txIncl}
                onCheckedChange={setTxIncl}
              />
            </div>
            <Button onClick={runTaxFee} variant="outline" className="w-full">Deconstruct Taxes &amp; Fees</Button>
            {txRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs grid grid-cols-2 gap-2 tabular-nums">
                <div><span className="text-slate-500">Base Pre-Tax:</span> <strong>{formatINR(Number(txRes.base_pre_tax_inr))}</strong></div>
                <div><span className="text-slate-500">Product GST:</span> <strong>{formatINR(Number(txRes.product_gst_inr))}</strong></div>
                <div><span className="text-slate-500">Fee + 18% GST:</span> <strong>{formatINR(Number(txRes.platform_convenience_fee_inr) + Number(txRes.gst_on_fee_18pct_inr))}</strong></div>
                <div><span className="text-slate-500">Final Payable:</span> <strong className="text-emerald-600">{formatINR(Number(txRes.final_payable_inr))}</strong></div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 3: 121 Product Identity Matching + 122 Regional Price Intelligence */}
      {tab === 'sku_region' && (
        <div className="space-y-4">
          <Card className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <Input label="Search SKU / Model" value={skuSearch} onChange={(e) => setSkuSearch(e.target.value)} placeholder="Sony, Samsung, Daawat…" leftIcon={<Search className="w-4 h-4" />} />
            </div>
            <div className="flex-1 min-w-[160px]">
              <Input label="Region Filter" value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} placeholder="Bengaluru, Jaipur, Delhi…" />
            </div>
            <Button onClick={() => loadProducts()}>Match Exact SKUs &amp; Regions</Button>
          </Card>

          <div className="space-y-4">
            {((skuRes?.products as Record<string, unknown>[]) || []).map((p) => (
              <Card key={String(p.sku)} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold">{String(p.product_name)}</h3>
                    <p className="text-xs text-slate-500 font-mono">SKU: {String(p.sku)} · {JSON.stringify(p.specs)}</p>
                  </div>
                  {Boolean(p.lowest_landed_option) && (
                    <Badge variant="success">
                      Best Landed: {formatINR(Number((p.lowest_landed_option as Record<string, unknown>).landed_price_inr))} at {String((p.lowest_landed_option as Record<string, unknown>).merchant_name)}
                    </Badge>
                  )}
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {((p.matched_listings as Record<string, unknown>[]) || []).map((l, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3 space-y-1">
                      <p className="font-bold">{String(l.merchant_name)} · {String(l.region)}</p>
                      <p className="tabular-nums">Listed: {formatINR(Number(l.listed_price_inr))} + Ship {formatINR(Number(l.delivery_fee_inr))}</p>
                      <p className="font-bold text-primary-600 tabular-nums">Landed: {formatINR(Number(l.landed_price_inr))}</p>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: 124 Cash & Digital Spending Bridge */}
      {tab === 'cash_bridge' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Wallet className="w-4 h-4 text-primary-500" /> Feature 124 · Log Offline Cash Purchase
            </h2>
            <Input label="Merchant / Store" value={cashMerch} onChange={(e) => setCashMerch(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Category" value={cashCat} onChange={(e) => setCashCat(e.target.value)} />
              <Input label="Cash Paid (₹)" type="number" value={cashAmt} onChange={(e) => setCashAmt(e.target.value)} />
            </div>
            <Button onClick={addCash} className="w-full">Add Cash Spend Entry</Button>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-base font-bold">Cash vs Digital Spend Visibility</h3>
            {!bridgeData ? (
              <p className="text-xs text-slate-500">Sign in to combine manual cash logs with your digital spend records.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                  <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3">
                    <p className="text-slate-500">Digital ({String(bridgeData.digital_share_pct)}%)</p>
                    <p className="font-bold text-sm">{formatINR(Number(bridgeData.digital_spent_inr))}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3">
                    <p className="text-slate-500">Cash ({String(bridgeData.cash_share_pct)}%)</p>
                    <p className="font-bold text-sm">{formatINR(Number(bridgeData.cash_spent_inr))}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3">
                    <p className="text-slate-500">Combined</p>
                    <p className="font-bold text-sm">{formatINR(Number(bridgeData.combined_total_inr))}</p>
                  </div>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-zinc-800 max-h-60 overflow-y-auto text-xs">
                  {((bridgeData.cash_entries as Record<string, unknown>[]) || []).map((c) => (
                    <div key={String(c.id)} className="py-2 space-y-0.5">
                      <div className="flex justify-between font-bold">
                        <span>{String(c.merchant_name)} ({String(c.category)})</span>
                        <span className="tabular-nums">{formatINR(Number(c.amount))}</span>
                      </div>
                      <p className="text-slate-500">{String(c.missed_digital_benefit_hint)} · {formatDate(String(c.spent_at))}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Tab 5: 125 Shared Household Purchase Planner */}
      {tab === 'household' && (
        <div className="space-y-5">
          {!hhData ? (
            <Card><p className="text-xs text-slate-500">Sign in to coordinate your Shared Household Purchase Planner.</p></Card>
          ) : (
            <div className="grid lg:grid-cols-2 gap-6">
              <Card className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Users className="w-4 h-4 text-primary-500" /> {String(hhData.name)}
                  </h2>
                  <Badge variant="primary">Code: {String(hhData.invite_code)}</Badge>
                </div>
                <p className="text-xs text-slate-500">{String(hhData.privacy_notice)}</p>

                <div className="space-y-2 text-xs">
                  <p className="font-bold uppercase text-slate-500">Consenting Household Members</p>
                  {((hhData.members as Record<string, unknown>[]) || []).map((m) => (
                    <div key={String(m.id)} className="flex items-center justify-between rounded-xl border border-slate-100 dark:border-zinc-800 p-2.5">
                      <div>
                        <p className="font-bold">{String(m.display_name)} <Badge variant="info">{String(m.role)}</Badge></p>
                        <p className="text-slate-500">{String(m.preferred_payment_summary)}</p>
                      </div>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                  <p className="text-xs font-bold">Add Consenting Family Member</p>
                  <div className="flex gap-2">
                    <Input placeholder="Name" value={memName} onChange={(e) => setMemName(e.target.value)} />
                    <Input placeholder="Best Card/UPI Summary" value={memRails} onChange={(e) => setMemRails(e.target.value)} />
                    <Button onClick={addMember} variant="outline">Add</Button>
                  </div>
                </div>
              </Card>

              <Card className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold flex items-center gap-2"><ShoppingBag className="w-4 h-4 text-primary-500" /> Planned Purchases</h3>
                  <Badge variant="success">
                    Projected Savings: {formatINR(Number((hhData.summary as Record<string, unknown>)?.projected_household_savings_inr || 0))}
                  </Badge>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                  {((hhData.planned_purchases as Record<string, unknown>[]) || []).map((p) => (
                    <div key={String(p.id)} className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3 space-y-1">
                      <div className="flex justify-between font-bold">
                        <span>{String(p.item_name)} ({String(p.target_merchant)})</span>
                        <span className="tabular-nums">{formatINR(Number(p.estimated_amount))}</span>
                      </div>
                      <p className="text-slate-500">Assigned: <strong>{String(p.assigned_member_name)}</strong> · Rail: {String(p.recommended_rail)}</p>
                      <p className="text-emerald-600 font-semibold">Est. Household Saving: {formatINR(Number(p.estimated_savings))}</p>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 grid grid-cols-2 gap-2">
                  <Input placeholder="Planned Item" value={planItem} onChange={(e) => setPlanItem(e.target.value)} />
                  <Input placeholder="Merchant" value={planMerch} onChange={(e) => setPlanMerch(e.target.value)} />
                  <Input placeholder="Amount (₹)" type="number" value={planAmt} onChange={(e) => setPlanAmt(e.target.value)} />
                  <Input placeholder="Assigned Member" value={planMember} onChange={(e) => setPlanMember(e.target.value)} />
                  <Button onClick={addPurchase} className="col-span-2">Add Shared Planned Purchase</Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </AppShell>
  )
}
