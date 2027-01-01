'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Database,
  LineChart,
  MapPin,
  Package,
  Receipt,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShoppingBag,
  Tag,
  Trash2,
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
import { Slider } from '@/components/ui/Slider'
import { PanelStatus, usePanelRequests } from '@/components/ui/PanelStatus'
import { Symbol } from '@/components/ui/Symbol'
import { useActivityStore } from '@/lib/stores/activityStore'
import { useAuthStore } from '@/lib/stores/authStore'
import { Switch } from '@/components/ui/Switch'
import { ApiError } from '@/lib/api/client'
import { nextgenApi } from '@/lib/api/endpoints'
import { formatDate, formatINR } from '@/lib/utils'
import {
  createLatestGenerationGuard,
  getHouseholdMemberKey,
  makeIdempotencyKey,
  parseNonNegativeNumber,
  parseOptionalNonNegativeNumber,
  parseOptionalPositiveNumber,
  parsePositiveNumber,
  removeCashEntryFromBridge,
  resolveSelectedHouseholdMember,
} from './priceIntelHelpers'

type PriceTab = 'unit_promo' | 'bundle_tax' | 'sku_region' | 'cash_bridge' | 'household'

/** Re-run a calculation shortly after its inputs change, but only once the user has run it once. */
function useLiveRecalc(enabled: boolean, deps: unknown[], fn: () => void) {
  const ref = React.useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (!enabled) return
    const t = setTimeout(() => ref.current(), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

async function trackStrict<T>(
  kind: string,
  fn: () => Promise<T>,
  opts?: { detail?: string; successDetail?: (r: T) => string | undefined; warn?: (r: T) => boolean }
): Promise<T> {
  const { start, finish, dismiss } = useActivityStore.getState()
  const id = start(kind, opts?.detail)
  try {
    const r = await fn()
    finish(id, opts?.warn?.(r) ? 'warning' : 'success', opts?.successDetail?.(r))
    return r
  } catch (e) {
    if (e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError') {
      dismiss(id)
    } else {
      finish(id, 'error', e instanceof Error ? e.message : 'Request failed')
    }
    throw e
  }
}

const GST_SLABS = [0, 5, 12, 18, 28]

function describeActionError(error: unknown, fallback: string): { message: string; auth: boolean } {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) {
      return { message: 'Sign in or check your access to perform this action.', auth: true }
    }
    if (error.status === 429) {
      return { message: 'Too many requests right now. Please wait a moment and try again.', auth: false }
    }
    return { message: error.detail || fallback, auth: false }
  }
  return { message: fallback, auth: false }
}

export default function PriceHouseholdPage() {
  const [tab, setTab] = useState<PriceTab>('unit_promo')
  const { isDemoMode, isAuthenticated } = useAuthStore()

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
  const [unitRan, setUnitRan] = useState(false)

  // 118 Promo Price Authenticity
  const [paQuery, setPaQuery] = useState('Samsung 990 PRO')
  const [paListed, setPaListed] = useState('9499')
  const [paMrp, setPaMrp] = useState('15999')
  const [paRes, setPaRes] = useState<Record<string, unknown> | null>(null)
  const [paRan, setPaRan] = useState(false)

  // 119 Bundle Value + 120 Tax & Fee Breakdown
  const [bunName, setBunName] = useState('Work-From-Home Tech Combo')
  const [bunPrice, setBunPrice] = useState('27990')
  const [comp1Price, setComp1Price] = useState('24999')
  const [comp2Price, setComp2Price] = useState('4500')
  const [comp2Need, setComp2Need] = useState(false)
  const [bunRes, setBunRes] = useState<Record<string, unknown> | null>(null)
  const [bunRan, setBunRan] = useState(false)

  const [txListed, setTxListed] = useState('4999')
  const [txGst, setTxGst] = useState('18')
  const [txIncl, setTxIncl] = useState(true)
  const [txFee, setTxFee] = useState('99')
  const [txApplyFeeGst, setTxApplyFeeGst] = useState(true)
  const [txDisc, setTxDisc] = useState('250')
  const [txRes, setTxRes] = useState<Record<string, unknown> | null>(null)
  const [txRan, setTxRan] = useState(false)

  // 121 Product Match + 122 Regional Price
  const [skuSearch, setSkuSearch] = useState('')
  const [regionFilter, setRegionFilter] = useState('')
  const [skuRes, setSkuRes] = useState<Record<string, unknown> | null>(null)

  // 124 Cash & Digital Bridge
  const [bridgeData, setBridgeData] = useState<Record<string, unknown> | null>(null)
  const [cashMerch, setCashMerch] = useState('Local Kirana')
  const [cashCat, setCashCat] = useState('GROCERIES')
  const [cashAmt, setCashAmt] = useState('350')
  const [cashIdempotencyKey, setCashIdempotencyKey] = useState(() => makeIdempotencyKey('cash'))
  const [cashSubmitting, setCashSubmitting] = useState(false)
  const [cashFeedback, setCashFeedback] = useState<{ tone: 'error' | 'warning' | 'success'; text: string; showRefreshRetry?: boolean } | null>(null)

  // 125 Shared Household Purchase Planner
  const [hhData, setHhData] = useState<Record<string, unknown> | null>(null)
  const [memName, setMemName] = useState('')
  const [memRails, setMemRails] = useState('RuPay UPI / Debit')
  const [memConsent, setMemConsent] = useState(false)
  const [memSubmitting, setMemSubmitting] = useState(false)
  const [memFeedback, setMemFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  const [planItem, setPlanItem] = useState('')
  const [planMerch, setPlanMerch] = useState('Amazon India')
  const [planAmt, setPlanAmt] = useState('12000')
  const [planMemberKey, setPlanMemberKey] = useState('')
  const [planEstSavings, setPlanEstSavings] = useState('')
  const [planSubmitting, setPlanSubmitting] = useState(false)
  const [planFeedback, setPlanFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [authNeeded, setAuthNeeded] = useState(false)

  const { states, run, setValidationError, reset } = usePanelRequests()
  const visited = React.useRef(new Set<PriceTab>())
  const bridgeGuardRef = React.useRef(createLatestGenerationGuard())

  const householdMembers = useMemo(
    () => ((hhData?.members as Record<string, unknown>[]) || []),
    [hhData]
  )

  useEffect(() => {
    if (!householdMembers.length) return
    const keys = householdMembers.map((m, idx) => getHouseholdMemberKey(m, idx))
    if (!planMemberKey || !keys.includes(planMemberKey)) {
      setPlanMemberKey(keys[0])
    }
  }, [householdMembers, planMemberKey])

  const loadProducts = (q = skuSearch, reg = regionFilter) =>
    run('products', (signal) => nextgenApi.productMatch(q.trim() || undefined, reg.trim() || undefined, signal), setSkuRes, () => setSkuRes(null))

  const loadBridge = () => {
    const gen = bridgeGuardRef.current.next()
    return run(
      'bridge',
      (signal) => nextgenApi.cashDigitalBridge(signal),
      (data) => {
        if (bridgeGuardRef.current.isCurrent(gen)) setBridgeData(data)
      },
      () => {
        if (bridgeGuardRef.current.isCurrent(gen)) setBridgeData(null)
      }
    )
  }

  const loadHousehold = () =>
    run('household', (signal) => nextgenApi.getHousehold(signal), setHhData, () => setHhData(null))

  useEffect(() => {
    if (visited.current.has(tab)) return
    visited.current.add(tab)
    if (tab === 'sku_region') void loadProducts()
    if (tab === 'cash_bridge') void loadBridge()
    if (tab === 'household') void loadHousehold()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  const runUnitCompare = async () => {
    setUnitRan(true)
    if (!unitAName.trim() || !unitBName.trim()) {
      setUnitRes(null)
      setValidationError('unit', 'Enter names for both Pack A and Pack B.')
      return
    }
    const pA = parsePositiveNumber(unitAPrice, 'Pack A price')
    const qA = parsePositiveNumber(unitAQty, 'Pack A quantity')
    const pB = parsePositiveNumber(unitBPrice, 'Pack B price')
    const qB = parsePositiveNumber(unitBQty, 'Pack B quantity')
    const err = !pA.ok ? pA.error : !qA.ok ? qA.error : !pB.ok ? pB.error : !qB.ok ? qB.error : null
    if (err) {
      setUnitRes(null)
      setValidationError('unit', err)
      return
    }
    if (!pA.ok || !qA.ok || !pB.ok || !qB.ok) return

    await run(
      'unit',
      (signal) =>
        trackStrict(
          'Price comparison',
          () =>
            nextgenApi.compareUnitPrices(
              [
                { label: unitAName.trim(), total_price: pA.value, quantity: qA.value, unit: unitAUnit },
                { label: unitBName.trim(), total_price: pB.value, quantity: qB.value, unit: unitBUnit },
              ],
              signal
            ),
          {
            successDetail: (x) => {
              const rec = x as Record<string, unknown>
              return rec.comparable_same_dimension
                ? `Winner saves ${String(rec.savings_vs_worst_pct)}% per unit`
                : 'Incompatible units compared'
            },
          }
        ),
      setUnitRes
    )
  }

  const runPromoAuth = async () => {
    setPaRan(true)
    if (!paQuery.trim()) {
      setPaRes(null)
      setValidationError('promo', 'Enter a product name or SKU to audit.')
      return
    }
    const listed = parsePositiveNumber(paListed, 'Listed price')
    const mrp = parseOptionalPositiveNumber(paMrp, 'Banner MRP')
    if (!listed.ok) {
      setPaRes(null)
      setValidationError('promo', listed.error)
      return
    }
    if (!mrp.ok) {
      setPaRes(null)
      setValidationError('promo', mrp.error)
      return
    }

    await run(
      'promo',
      (signal) =>
        trackStrict(
          'Historical price analysis',
          () =>
            nextgenApi.promoAuthenticity(
              {
                product_query: paQuery.trim(),
                listed_price: listed.value,
                stated_mrp: mrp.value,
              },
              signal
            ),
          {
            successDetail: (x) => String((x as Record<string, unknown>).authenticity_verdict).replace(/_/g, ' ').toLowerCase(),
            warn: (x) =>
              String((x as Record<string, unknown>).authenticity_verdict).startsWith('MISLEADING') ||
              String((x as Record<string, unknown>).authenticity_verdict) === 'INSUFFICIENT_HISTORY',
          }
        ),
      setPaRes
    )
  }

  const runBundle = async () => {
    setBunRan(true)
    if (!bunName.trim()) {
      setBunRes(null)
      setValidationError('bundle', 'Enter a bundle offer title.')
      return
    }
    const bp = parsePositiveNumber(bunPrice, 'Bundle price')
    const c1 = parseNonNegativeNumber(comp1Price, 'Item 1 standalone price')
    const c2 = parseNonNegativeNumber(comp2Price, 'Item 2 standalone price')
    const err = !bp.ok ? bp.error : !c1.ok ? c1.error : !c2.ok ? c2.error : null
    if (err) {
      setBunRes(null)
      setValidationError('bundle', err)
      return
    }
    if (!bp.ok || !c1.ok || !c2.ok) return

    await run(
      'bundle',
      (signal) =>
        trackStrict('Bundle analysis', () =>
          nextgenApi.bundleValue(
            {
              bundle_name: bunName.trim(),
              bundle_price: bp.value,
              components: [
                { name: 'Primary Product', standalone_price: c1.value, needed_by_user: true },
                { name: 'Bundled Extra Accessory', standalone_price: c2.value, needed_by_user: comp2Need },
              ],
            },
            signal
          )
        ),
      setBunRes
    )
  }

  const runTaxFee = async () => {
    setTxRan(true)
    const listed = parsePositiveNumber(txListed, 'Listed price')
    const gst = parseNonNegativeNumber(txGst, 'GST slab', { max: 28 })
    const fee = parseNonNegativeNumber(txFee, 'Convenience / platform fee')
    const disc = parseNonNegativeNumber(txDisc, 'Discount applied')
    const err = !listed.ok ? listed.error : !gst.ok ? gst.error : !fee.ok ? fee.error : !disc.ok ? disc.error : null
    if (err) {
      setTxRes(null)
      setValidationError('tax', err)
      return
    }
    if (!listed.ok || !gst.ok || !fee.ok || !disc.ok) return

    await run(
      'tax',
      (signal) =>
        trackStrict('GST decomposition', () =>
          nextgenApi.taxFeeBreakdown(
            {
              listed_price: listed.value,
              gst_rate_pct: gst.value,
              gst_inclusive: txIncl,
              platform_or_convenience_fee: fee.value,
              discount_applied: disc.value,
              apply_fee_gst: txApplyFeeGst,
              fee_gst_rate_pct: txApplyFeeGst ? 18 : 0,
            },
            signal
          )
        ),
      setTxRes
    )
  }

  const addCash = async () => {
    if (cashSubmitting) return
    setCashFeedback(null)
    if (!cashMerch.trim()) {
      setCashFeedback({ tone: 'error', text: 'Merchant / store name is required.' })
      return
    }
    const amt = parsePositiveNumber(cashAmt, 'Cash paid')
    if (!amt.ok) {
      setCashFeedback({ tone: 'error', text: amt.error })
      return
    }

    setCashSubmitting(true)
    try {
      await trackStrict('Cash entry', () =>
        nextgenApi.addCashExpense(
          {
            merchant_name: cashMerch.trim(),
            category: cashCat.trim() || 'GROCERIES',
            amount: amt.value,
            client_request_id: cashIdempotencyKey,
          },
          cashIdempotencyKey
        )
      )
      // Rotate key only after confirmed write so retries of an interrupted request deduplicate cleanly.
      setCashIdempotencyKey(makeIdempotencyKey('cash'))
      const refreshGen = bridgeGuardRef.current.next()
      try {
        const refreshed = await nextgenApi.cashDigitalBridge()
        if (!bridgeGuardRef.current.isCurrent(refreshGen)) return
        setBridgeData(refreshed)
        setCashFeedback({ tone: 'success', text: `Saved ${formatINR(amt.value)} cash spend at ${cashMerch.trim()}.` })
      } catch {
        if (!bridgeGuardRef.current.isCurrent(refreshGen)) return
        setCashFeedback({
          tone: 'warning',
          text: 'Cash entry was saved, but the summary could not refresh right now.',
          showRefreshRetry: true,
        })
      }
    } catch (error) {
      const info = describeActionError(error, 'Could not save cash entry. Please try again.')
      if (info.auth) setAuthNeeded(true)
      setCashFeedback({ tone: 'error', text: info.message })
    } finally {
      setCashSubmitting(false)
    }
  }

  const refreshBridgeOnly = async () => {
    const refreshGen = bridgeGuardRef.current.next()
    try {
      const refreshed = await nextgenApi.cashDigitalBridge()
      if (!bridgeGuardRef.current.isCurrent(refreshGen)) return
      setBridgeData(refreshed)
      setCashFeedback({ tone: 'success', text: 'Cash vs digital summary refreshed.' })
    } catch (error) {
      if (!bridgeGuardRef.current.isCurrent(refreshGen)) return
      const info = describeActionError(error, 'Still unable to refresh the summary. Please try again.')
      if (info.auth) setAuthNeeded(true)
      setCashFeedback({ tone: 'warning', text: info.message, showRefreshRetry: true })
    }
  }

  const deleteCash = async (id: string) => {
    setCashFeedback(null)
    try {
      await nextgenApi.deleteCashExpense(id)
    } catch (error) {
      const info = describeActionError(error, 'Could not remove cash entry. Please try again.')
      if (info.auth) setAuthNeeded(true)
      setCashFeedback({ tone: 'error', text: info.message })
      return
    }
    // Invalidate any in-flight older summary refresh before mutating local state.
    const refreshGen = bridgeGuardRef.current.next()
    setBridgeData((prev) => removeCashEntryFromBridge(prev, id))
    try {
      const refreshed = await nextgenApi.cashDigitalBridge()
      if (!bridgeGuardRef.current.isCurrent(refreshGen)) return
      setBridgeData(refreshed)
      setCashFeedback({ tone: 'success', text: 'Cash spend entry removed.' })
    } catch {
      if (!bridgeGuardRef.current.isCurrent(refreshGen)) return
      setCashFeedback({
        tone: 'warning',
        text: 'Cash spend entry was removed, but the summary could not refresh right now.',
        showRefreshRetry: true,
      })
    }
  }

  const addMember = async () => {
    if (memSubmitting) return
    setMemFeedback(null)
    if (!memName.trim()) {
      setMemFeedback({ tone: 'error', text: 'Enter the family member’s name.' })
      return
    }
    if (!memConsent) {
      setMemFeedback({ tone: 'error', text: 'Confirm explicit consent before adding a household member.' })
      return
    }
    setMemSubmitting(true)
    try {
      await nextgenApi.addHouseholdMember({
        display_name: memName.trim(),
        preferred_payment_summary: memRails.trim() || 'UPI / Debit Card',
        consent_share_plans: true,
      })
      setMemName('')
      setMemConsent(false)
      setHhData(await nextgenApi.getHousehold())
      setMemFeedback({ tone: 'success', text: 'Consenting member added to household.' })
    } catch (error) {
      const info = describeActionError(error, 'Could not add household member. Please try again.')
      if (info.auth) setAuthNeeded(true)
      setMemFeedback({ tone: 'error', text: info.message })
    } finally {
      setMemSubmitting(false)
    }
  }

  const addPurchase = async () => {
    if (planSubmitting) return
    setPlanFeedback(null)
    if (!planItem.trim()) {
      setPlanFeedback({ tone: 'error', text: 'Enter a planned item name.' })
      return
    }
    if (!planMerch.trim()) {
      setPlanFeedback({ tone: 'error', text: 'Enter a target merchant.' })
      return
    }
    const amt = parsePositiveNumber(planAmt, 'Estimated amount')
    if (!amt.ok) {
      setPlanFeedback({ tone: 'error', text: amt.error })
      return
    }
    const estSav = parseOptionalNonNegativeNumber(planEstSavings, 'Expected offer saving')
    if (!estSav.ok) {
      setPlanFeedback({ tone: 'error', text: estSav.error })
      return
    }
    const selected = resolveSelectedHouseholdMember(householdMembers, planMemberKey)
    if (!selected.member || !selected.displayName.trim()) {
      setPlanFeedback({ tone: 'error', text: 'Select an assigned household member.' })
      return
    }

    setPlanSubmitting(true)
    try {
      const hh = await trackStrict('Household planning', async () => {
        await nextgenApi.addHouseholdPurchase({
          item_name: planItem.trim(),
          target_merchant: planMerch.trim(),
          estimated_amount: amt.value,
          assigned_member_name: selected.displayName,
          assigned_member_id: selected.memberId,
          recommended_rail: selected.recommendedRail,
          estimated_savings: estSav.value,
        })
        return nextgenApi.getHousehold()
      })
      if (hh) {
        setPlanItem('')
        setPlanEstSavings('')
        setHhData(hh)
        setPlanFeedback({ tone: 'success', text: 'Planned purchase added to household.' })
      }
    } catch (error) {
      const info = describeActionError(error, 'Could not add planned purchase. Please try again.')
      if (info.auth) setAuthNeeded(true)
      setPlanFeedback({ tone: 'error', text: info.message })
    } finally {
      setPlanSubmitting(false)
    }
  }

  useLiveRecalc(unitRan, [unitAName, unitAPrice, unitAQty, unitAUnit, unitBName, unitBPrice, unitBQty, unitBUnit], runUnitCompare)
  useLiveRecalc(paRan, [paQuery, paListed, paMrp], runPromoAuth)
  useLiveRecalc(txRan, [txListed, txGst, txFee, txApplyFeeGst, txDisc, txIncl], runTaxFee)
  useLiveRecalc(bunRan, [bunName, bunPrice, comp1Price, comp2Price, comp2Need], runBundle)

  const sliderNum = (v: string, d = 0) => (Number.isFinite(Number(v)) && v.trim() !== '' ? Number(v) : d)
  const slabIdx = Math.max(0, GST_SLABS.indexOf(sliderNum(txGst, 18)))

  return (
    <AppShell
      title="Price Intelligence"
      subtitle="Understand prices, detect misleading discounts and make smarter household purchasing decisions."
    >
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
        aria-labelledby="price-intel-hero-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="space-y-5 text-center sm:text-left max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
              Price Intelligence
            </p>
            <h1
              id="price-intel-hero-heading"
              className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
            >
              Make every price add up
            </h1>
            <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/75">
              Compare unit costs, verify discounts and understand what a bundle really costs.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center gap-3 justify-center sm:justify-start">
              <Button
                onClick={() => {
                  setUnitRes(null)
                  setUnitRan(false)
                  setPaRes(null)
                  setPaRan(false)
                  setBunRes(null)
                  setBunRan(false)
                  setTxRes(null)
                  setTxRan(false)
                  reset('unit')
                  reset('promo')
                  reset('bundle')
                  reset('tax')
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" /> Reset All Results
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2 · #f5f5f7 studio light gray status & tabs band */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-12 sm:py-16"
        aria-label="Price intelligence status and tools"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-5">
          <div
            className="inline-flex items-start gap-2 rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] px-3.5 py-2 text-[12px] font-medium text-[#1d1d1f]"
            role="status"
          >
            <Symbol
              icon={Database}
              mode="hierarchical"
              tone={isAuthenticated && !isDemoMode && !authNeeded ? 'green' : 'orange'}
              size={14}
              className="mt-0.5"
            />
            <span>
              {isDemoMode
                ? 'Demo account: calculations run on the connected API, but household and cash records are sample data, not a real user\'s.'
                : authNeeded || !isAuthenticated
                ? 'Guest Mode: product matching and price history come from the API catalogue, not a live merchant feed. Personal cash and household records need sign-in.'
                : 'Signed in: personal cash and household records use your account. Catalogue prices are stored API data, not live merchant quotes.'}
            </span>
          </div>

          {(authNeeded || Object.values(states).some((s) => s.auth)) && (
            <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-4 flex items-center justify-between gap-2 text-[13px] text-[#1d1d1f]">
              <span>Sign in to save offline cash entries or coordinate Shared Household plans.</span>
              <Link href="/auth"><Button size="sm" variant="outline">Sign In</Button></Link>
            </div>
          )}

          <SegmentedControl
            layoutId="price-intel-tabs"
            ariaLabel="Price and household intelligence tools"
            size="sm"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'unit_promo', label: 'Unit & Promo Truth', icon: <Symbol icon={Scale} size={14} mode={tab === 'unit_promo' ? 'hierarchical' : 'monochrome'} /> },
              { value: 'bundle_tax', label: 'Bundle & GST/Fee', icon: <Symbol icon={Receipt} size={14} mode={tab === 'bundle_tax' ? 'hierarchical' : 'monochrome'} /> },
              { value: 'sku_region', label: 'SKU & Regional', icon: <Symbol icon={MapPin} size={14} mode={tab === 'sku_region' ? 'hierarchical' : 'monochrome'} /> },
              { value: 'cash_bridge', label: 'Cash & Digital', icon: <Symbol icon={Banknote} size={14} mode={tab === 'cash_bridge' ? 'hierarchical' : 'monochrome'} /> },
              { value: 'household', label: 'Household Planner', icon: <Symbol icon={Users} size={14} mode={tab === 'household' ? 'hierarchical' : 'monochrome'} /> },
            ]}
          />
        </div>
      </section>

      {/* Band 3 · #ffffff pure white tab content */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-16 sm:py-24"
        aria-label="Price intelligence tools and results"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">

          {/* Tab 1: 117 Unit Price + 118 Promo Price Authenticity */}
          {tab === 'unit_promo' && (
            <div key="t1" className="grid lg:grid-cols-2 gap-6 stagger">
              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
              >
                <h2 className="text-headline flex items-center gap-2 text-[#1d1d1f]">
                  <Symbol icon={Scale} mode="multicolor" tone="blue" weight="semibold" /> Unit Price Intelligence
                </h2>
                <div className="grid sm:grid-cols-4 gap-2.5">
                  <div className="sm:col-span-2">
                    <Input
                      label="Pack A Name"
                      value={unitAName}
                      onChange={(e) => setUnitAName(e.target.value)}
                    />
                  </div>
                  <Input
                    label="Price (₹)"
                    type="number"
                    min="0.01"
                    step="any"
                    value={unitAPrice}
                    onChange={(e) => setUnitAPrice(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      label="Qty"
                      type="number"
                      min="0.01"
                      step="any"
                      value={unitAQty}
                      onChange={(e) => setUnitAQty(e.target.value)}
                    />
                    <Select
                      label="Unit"
                      value={unitAUnit}
                      onChange={(e) => setUnitAUnit(e.target.value)}
                    >
                      {['mg', 'g', 'kg', 'ml', 'l', 'pcs', 'unit', 'pack'].map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-4 gap-2.5">
                  <div className="sm:col-span-2">
                    <Input
                      label="Pack B Name"
                      value={unitBName}
                      onChange={(e) => setUnitBName(e.target.value)}
                    />
                  </div>
                  <Input
                    label="Price (₹)"
                    type="number"
                    min="0.01"
                    step="any"
                    value={unitBPrice}
                    onChange={(e) => setUnitBPrice(e.target.value)}
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <Input
                      label="Qty"
                      type="number"
                      min="0.01"
                      step="any"
                      value={unitBQty}
                      onChange={(e) => setUnitBQty(e.target.value)}
                    />
                    <Select
                      label="Unit"
                      value={unitBUnit}
                      onChange={(e) => setUnitBUnit(e.target.value)}
                    >
                      {['mg', 'g', 'kg', 'ml', 'l', 'pcs', 'unit', 'pack'].map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </Select>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 pt-1">
                  <Slider
                    label="Pack A price"
                    value={Math.max(1, sliderNum(unitAPrice, 1))}
                    min={1}
                    max={2000}
                    step={1}
                    format={(v) => formatINR(v)}
                    onChange={(v) => setUnitAPrice(String(v))}
                  />
                  <Slider
                    label="Pack B price"
                    value={Math.max(1, sliderNum(unitBPrice, 1))}
                    min={1}
                    max={2000}
                    step={1}
                    format={(v) => formatINR(v)}
                    onChange={(v) => setUnitBPrice(String(v))}
                  />
                  <Slider
                    label="Pack A quantity"
                    value={Math.max(1, sliderNum(unitAQty, 1))}
                    min={1}
                    max={25}
                    step={1}
                    format={(v) => `${v} ${unitAUnit}`}
                    onChange={(v) => setUnitAQty(String(v))}
                  />
                  <Slider
                    label="Pack B quantity"
                    value={Math.max(1, sliderNum(unitBQty, 1))}
                    min={1}
                    max={25}
                    step={1}
                    format={(v) => `${v} ${unitBUnit}`}
                    onChange={(v) => setUnitBQty(String(v))}
                  />
                </div>
                <Button
                  onClick={runUnitCompare}
                  disabled={states.unit?.phase === 'loading'}
                  className="w-full min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                >
                  {states.unit?.phase === 'loading' ? 'Comparing…' : 'Compare Normalised Cost'}
                </Button>
                {states.unit?.phase === 'error' && (
                  <PanelStatus state={states.unit} onRetry={runUnitCompare} />
                )}
                {unitRes && states.unit?.phase !== 'error' && (
                  <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-4 text-[12px] space-y-2" aria-live="polite">
                    {Boolean(unitRes.warning) && <p className="text-[#b45309] font-medium">{String(unitRes.warning)}</p>}
                    {((unitRes.ranked_options as Record<string, unknown>[]) || []).map((r, i) => (
                      <div key={i} className="flex justify-between gap-2">
                        <span className="font-semibold">
                          {unitRes.comparable_same_dimension ? `#${i + 1} ` : ''}{String(r.label)}
                        </span>
                        <span className="font-bold text-[#15803d] tabular-nums">
                          {formatINR(Number(r.normalized_unit_price_inr))} ({String(r.normalized_unit_label)})
                        </span>
                      </div>
                    ))}
                    {Boolean(unitRes.comparable_same_dimension) && Boolean(unitRes.best_value_option) ? (
                      <>
                        <p className="text-[#333333]">Winner saves <strong>{String(unitRes.savings_vs_worst_pct)}%</strong> per unit.</p>
                        <p className="flex items-center gap-1.5 font-semibold text-[#15803d]">
                          <Symbol icon={BadgeCheck} mode="hierarchical" tone="green" size={14} effect="scale" effectKey={String(unitRes.savings_vs_worst_pct)} />
                          Recommended: {String((unitRes.best_value_option as Record<string, unknown>).label)}
                        </p>
                      </>
                    ) : (
                      <p className="text-[#333333]">No single winner can be recommended across different measurement dimensions.</p>
                    )}
                  </div>
                )}
              </Card>

              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
              >
                <h2 className="text-headline flex items-center gap-2 text-[#1d1d1f]">
                  <Symbol
                    icon={BadgeCheck}
                    mode="multicolor"
                    tone="green"
                    weight="semibold"
                    effect={paRes ? 'scale' : 'none'}
                    effectKey={paRes ? String(paRes.authenticity_verdict) : undefined}
                  />
                  Promotional Price Authenticity
                </h2>
                <Input
                  label="Product / SKU Search (Try: Samsung 990 PRO or Sony WH-1000XM5)"
                  value={paQuery}
                  onChange={(e) => setPaQuery(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Current Listed Price (₹)"
                    type="number"
                    min="0.01"
                    step="any"
                    value={paListed}
                    onChange={(e) => setPaListed(e.target.value)}
                  />
                  <Input
                    label="Banner MRP (₹, optional)"
                    type="number"
                    min="0.01"
                    step="any"
                    value={paMrp}
                    onChange={(e) => setPaMrp(e.target.value)}
                  />
                </div>
                <Slider
                  label="Listed price"
                  value={Math.min(Math.max(100, sliderNum(paListed, 100)), Math.max(sliderNum(paMrp, 20000) * 1.2, 100))}
                  min={100}
                  max={Math.max(Math.round((sliderNum(paMrp, 20000) * 1.2) / 100) * 100, 1000)}
                  step={50}
                  format={(v) => formatINR(v)}
                  onChange={(v) => setPaListed(String(v))}
                  hint="Drag to test how the verdict changes at other prices."
                />
                <Button
                  onClick={runPromoAuth}
                  disabled={states.promo?.phase === 'loading'}
                  variant="outline"
                  className="w-full min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                >
                  {states.promo?.phase === 'loading' ? 'Auditing…' : 'Audit Against 30d / 90d Price History'}
                </Button>
                {states.promo?.phase === 'error' && (
                  <PanelStatus state={states.promo} onRetry={runPromoAuth} />
                )}
                {paRes && states.promo?.phase !== 'error' && (() => {
                  const verdict = String(paRes.authenticity_verdict)
                  const good = verdict.startsWith('GENUINE')
                  const none = verdict === 'INSUFFICIENT_HISTORY'
                  const avg = paRes.avg_30d_price_inr != null ? Number(paRes.avg_30d_price_inr) : null
                  const low = paRes.low_90d_price_inr != null ? Number(paRes.low_90d_price_inr) : null
                  const listed = Number(paRes.listed_price_inr)
                  const mrp = paRes.stated_mrp_inr != null ? Number(paRes.stated_mrp_inr) : null
                  const delta = avg != null ? avg - listed : null
                  return (
                    <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-4 text-[12px] space-y-3" aria-live="polite">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold flex items-center gap-1.5">
                          <Symbol
                            icon={none ? LineChart : good ? BadgeCheck : ShieldAlert}
                            mode="hierarchical"
                            tone={none ? 'gray' : good ? 'green' : 'orange'}
                            weight="semibold"
                            variable={none ? 0.25 : undefined}
                            effect={none ? 'none' : 'bounce'}
                            effectKey={verdict}
                          />
                          Authenticity verdict
                        </span>
                        <Badge variant={good ? 'success' : 'warning'}>{verdict.replace(/_/g, ' ')}</Badge>
                      </div>
                      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                        <div>
                          <dt className="text-[#7a7a7a]">Listed</dt>
                          <dd className="font-bold">{formatINR(listed)}</dd>
                        </div>
                        <div>
                          <dt className="text-[#7a7a7a]">Banner MRP</dt>
                          <dd className="font-bold">{mrp != null ? formatINR(mrp) : 'Not provided'}</dd>
                        </div>
                        <div>
                          <dt className="text-[#7a7a7a]">30-day average</dt>
                          <dd className="font-bold">{avg != null ? formatINR(avg) : 'Unavailable'}</dd>
                        </div>
                        <div>
                          <dt className="text-[#7a7a7a]">90-day low</dt>
                          <dd className="font-bold">{low != null ? formatINR(low) : 'Unavailable'}</dd>
                        </div>
                      </dl>
                      {mrp != null && (
                        <p>
                          Banner discount: <strong>{String(paRes.advertised_mrp_discount_pct)}%</strong> off MRP
                          {delta != null && (
                            <> · Against the 30-day average you {delta >= 0 ? 'save' : 'pay'} <strong>{formatINR(Math.abs(delta))}</strong>{delta >= 0 ? '' : ' more'}</>
                          )}
                        </p>
                      )}
                      <p>{String(paRes.explanation)}</p>
                      <p className="text-[#333333] border-t border-[#e0e0e0]/80 pt-2">
                        <strong>Source:</strong> {String(paRes.history_source)}
                        {paRes.matched_sku ? <> · SKU {String(paRes.matched_sku)}</> : <> · No catalogue SKU matched</>}
                        {paRes.history_as_of ? <> · Recorded {formatDate(String(paRes.history_as_of))}</> : null}
                        {none && ' · Price history is not available for this product, so no movement is shown.'}
                      </p>
                    </div>
                  )
                })()}
              </Card>
            </div>
          )}

          {/* Tab 2: 119 Bundle Value + 120 Tax & Fee Breakdown */}
          {tab === 'bundle_tax' && (
            <div className="grid lg:grid-cols-2 gap-6 stagger">
              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
              >
                <h2 className="text-headline flex items-center gap-2 text-[#1d1d1f]">
                  <Symbol icon={Package} mode="multicolor" tone="orange" weight="semibold" /> Bundle Value Intelligence
                </h2>
                <Input label="Bundle Offer Title" value={bunName} onChange={(e) => setBunName(e.target.value)} />
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    label="Bundle Price (₹)"
                    type="number"
                    min="0.01"
                    step="any"
                    value={bunPrice}
                    onChange={(e) => setBunPrice(e.target.value)}
                  />
                  <Input
                    label="Item 1 Standalone (₹)"
                    type="number"
                    min="0"
                    step="any"
                    value={comp1Price}
                    onChange={(e) => setComp1Price(e.target.value)}
                  />
                  <Input
                    label="Item 2 Extra (₹)"
                    type="number"
                    min="0"
                    step="any"
                    value={comp2Price}
                    onChange={(e) => setComp2Price(e.target.value)}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
                  <Slider
                    label="Bundle price"
                    value={Math.min(Math.max(100, sliderNum(bunPrice, 100)), 100000)}
                    min={100}
                    max={100000}
                    step={100}
                    format={(v) => formatINR(v)}
                    onChange={(v) => setBunPrice(String(v))}
                  />
                  <Slider
                    label="Item 1 standalone"
                    value={Math.min(Math.max(0, sliderNum(comp1Price, 0)), 100000)}
                    min={0}
                    max={100000}
                    step={100}
                    format={(v) => formatINR(v)}
                    onChange={(v) => setComp1Price(String(v))}
                  />
                  <Slider
                    label="Item 2 standalone"
                    value={Math.min(Math.max(0, sliderNum(comp2Price, 0)), 100000)}
                    min={0}
                    max={100000}
                    step={100}
                    format={(v) => formatINR(v)}
                    onChange={(v) => setComp2Price(String(v))}
                  />
                </div>
                <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] px-3.5 py-1">
                  <Switch
                    label="I genuinely want & would buy Item 2 even separately"
                    checked={comp2Need}
                    onCheckedChange={setComp2Need}
                  />
                </div>
                <Button
                  onClick={runBundle}
                  disabled={states.bundle?.phase === 'loading'}
                  className="w-full min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                >
                  {states.bundle?.phase === 'loading' ? 'Checking…' : 'Check Bundle vs Standalone Value'}
                </Button>
                {states.bundle?.phase === 'error' && (
                  <PanelStatus state={states.bundle} onRetry={runBundle} />
                )}
                {bunRes && states.bundle?.phase !== 'error' && (
                  <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-4 text-[12px] space-y-1.5" aria-live="polite">
                    <Badge
                      variant={
                        bunRes.verdict === 'WORTH_BUYING_BUNDLE'
                          ? 'success'
                          : bunRes.verdict === 'BREAK_EVEN_BUNDLE'
                          ? 'info'
                          : 'warning'
                    }
                    >
                      {String(bunRes.verdict).replace(/_/g, ' ')}
                    </Badge>
                    <p>True Personal Net Value: <strong>{formatINR(Number(bunRes.true_personal_net_value_inr))}</strong></p>
                    <p className="text-[#333333]">{String(bunRes.explanation)}</p>
                  </div>
                )}
              </Card>

              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
              >
                <h2 className="text-headline flex items-center gap-2 text-[#1d1d1f]">
                  <Symbol icon={Receipt} mode="multicolor" tone="teal" weight="semibold" /> Tax &amp; Fee Breakdown
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Listed Price (₹)"
                    type="number"
                    min="0.01"
                    step="any"
                    value={txListed}
                    onChange={(e) => setTxListed(e.target.value)}
                  />
                  <Input
                    label="GST Slab (%)"
                    type="number"
                    min="0"
                    max="28"
                    step="any"
                    value={txGst}
                    onChange={(e) => setTxGst(e.target.value)}
                  />
                  <Input
                    label="Convenience / Platform Fee (₹)"
                    type="number"
                    min="0"
                    step="any"
                    value={txFee}
                    onChange={(e) => setTxFee(e.target.value)}
                  />
                  <Input
                    label="Discount Applied (₹)"
                    type="number"
                    min="0"
                    step="any"
                    value={txDisc}
                    onChange={(e) => setTxDisc(e.target.value)}
                  />
                </div>
                <Slider
                  label="GST slab"
                  value={slabIdx}
                  min={0}
                  max={GST_SLABS.length - 1}
                  step={1}
                  format={(i) => `${GST_SLABS[i]}%`}
                  onChange={(i) => setTxGst(String(GST_SLABS[i]))}
                />
                <Slider
                  label="Discount applied"
                  value={Math.min(Math.max(0, sliderNum(txDisc, 0)), 5000)}
                  min={0}
                  max={5000}
                  step={50}
                  format={(v) => formatINR(v)}
                  onChange={(v) => setTxDisc(String(v))}
                />
                <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] px-3.5 py-1 space-y-1">
                  <Switch
                    label="Listed price already includes GST (MRP-inclusive India norm)"
                    checked={txIncl}
                    onCheckedChange={setTxIncl}
                  />
                  <Switch
                    label="Apply 18% GST on convenience / platform fee"
                    checked={txApplyFeeGst}
                    onCheckedChange={setTxApplyFeeGst}
                  />
                </div>
                <Button
                  onClick={runTaxFee}
                  disabled={states.tax?.phase === 'loading'}
                  variant="outline"
                  className="w-full min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                >
                  {states.tax?.phase === 'loading' ? 'Calculating…' : 'Deconstruct Taxes & Fees'}
                </Button>
                {states.tax?.phase === 'error' && (
                  <PanelStatus state={states.tax} onRetry={runTaxFee} />
                )}
                {txRes && states.tax?.phase !== 'error' && (
                  <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-4 text-[12px] grid grid-cols-2 gap-2 tabular-nums" aria-live="polite">
                    <div>
                      <span className="text-[#7a7a7a]">Base Pre-Tax:</span> <strong>{formatINR(Number(txRes.base_pre_tax_inr))}</strong>
                    </div>
                    <div>
                      <span className="text-[#7a7a7a]">Product GST:</span> <strong>{formatINR(Number(txRes.product_gst_inr))}</strong>
                    </div>
                    <div>
                      <span className="text-[#7a7a7a]">
                        Fee{txRes.apply_fee_gst ? ` + ${String(txRes.fee_gst_rate_pct)}% GST` : ' (no fee GST)'}:
                      </span>{' '}
                      <strong>
                        {formatINR(Number(txRes.platform_convenience_fee_inr) + Number(txRes.gst_on_fee_inr ?? txRes.gst_on_fee_18pct_inr))}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#7a7a7a]">Final Payable:</span> <strong className="text-[#15803d]">{formatINR(Number(txRes.final_payable_inr))}</strong>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* Tab 3: 121 Product Identity Matching + 122 Regional Price Intelligence */}
          {tab === 'sku_region' && (
            <div className="space-y-4">
              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 flex flex-wrap gap-3 items-end"
              >
                <div className="flex-1 min-w-[200px]">
                  <Input
                    label="Search SKU / Model"
                    value={skuSearch}
                    onChange={(e) => setSkuSearch(e.target.value)}
                    placeholder="Sony, Samsung, Daawat…"
                    leftIcon={<Search className="w-4 h-4" />}
                  />
                </div>
                <div className="flex-1 min-w-[160px]">
                  <Input
                    label="Region Filter"
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    placeholder="Bengaluru, Jaipur, Delhi…"
                  />
                </div>
                <Button onClick={() => loadProducts()} disabled={states.products?.phase === 'loading'}>
                  {states.products?.phase === 'loading' ? 'Matching…' : 'Match Exact SKUs & Regions'}
                </Button>
              </Card>

              <div className="space-y-4">
                <PanelStatus
                  state={states.products}
                  empty={!((skuRes?.products as unknown[]) || []).length}
                  emptyMessage={
                    skuRes?.requested_region
                      ? `No catalogue listings matched region "${String(skuRes.requested_region)}". Try clearing the region filter.`
                      : 'No matching products in the catalogue.'
                  }
                  onRetry={() => loadProducts()}
                />
                {((skuRes?.products as Record<string, unknown>[]) || []).map((p) => (
                  <Card
                    key={String(p.sku)}
                    variant="glass"
                    className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#1d1d1f]">{String(p.product_name)}</h3>
                        <p className="text-xs text-[#7a7a7a] font-mono">SKU: {String(p.sku)} · {JSON.stringify(p.specs)}</p>
                      </div>
                      {Boolean(p.lowest_landed_option) && (
                        <Badge variant="success">
                          Best Landed: {formatINR(Number((p.lowest_landed_option as Record<string, unknown>).landed_price_inr))} at {String((p.lowest_landed_option as Record<string, unknown>).merchant_name)}
                        </Badge>
                      )}
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      {((p.matched_listings as Record<string, unknown>[]) || []).map((l, idx) => (
                        <div key={idx} className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3 space-y-1">
                          <p className="font-bold text-[#1d1d1f]">{String(l.merchant_name)} · {String(l.region)}</p>
                          <p className="tabular-nums">Listed: {formatINR(Number(l.listed_price_inr))} + Ship {formatINR(Number(l.delivery_fee_inr))}</p>
                          <p className="font-bold text-[#0066cc] tabular-nums">Landed: {formatINR(Number(l.landed_price_inr))}</p>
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
            <div className="grid lg:grid-cols-2 gap-6 stagger">
              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
              >
                <h2 className="text-headline flex items-center gap-2 text-[#1d1d1f]">
                  <Symbol icon={Wallet} mode="multicolor" tone="green" weight="semibold" /> Log Offline Cash Purchase
                </h2>
                <Input
                  label="Merchant / Store"
                  value={cashMerch}
                  onChange={(e) => {
                    setCashMerch(e.target.value)
                    setCashIdempotencyKey(makeIdempotencyKey('cash'))
                  }}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Category"
                    value={cashCat}
                    onChange={(e) => {
                      setCashCat(e.target.value)
                      setCashIdempotencyKey(makeIdempotencyKey('cash'))
                    }}
                  />
                  <Input
                    label="Cash Paid (₹)"
                    type="number"
                    min="0.01"
                    step="any"
                    value={cashAmt}
                    onChange={(e) => {
                      setCashAmt(e.target.value)
                      setCashIdempotencyKey(makeIdempotencyKey('cash'))
                    }}
                  />
                </div>
                <Slider
                  label="Cash paid"
                  value={Math.min(Math.max(10, sliderNum(cashAmt, 100)), 5000)}
                  min={10}
                  max={5000}
                  step={10}
                  format={(v) => formatINR(v)}
                  onChange={(v) => {
                    setCashAmt(String(v))
                    setCashIdempotencyKey(makeIdempotencyKey('cash'))
                  }}
                />
                <Button
                  onClick={addCash}
                  disabled={cashSubmitting}
                  className="w-full min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                >
                  {cashSubmitting ? 'Saving…' : 'Add Cash Spend Entry'}
                </Button>
                {cashFeedback && (
                  <div
                    role={cashFeedback.tone === 'error' ? 'alert' : 'status'}
                    className={
                      'text-xs rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] px-3 py-2 flex items-center justify-between gap-2 ' +
                      (cashFeedback.tone === 'error'
                        ? 'text-[#b45309]'
                        : cashFeedback.tone === 'warning'
                        ? 'text-[#b45309]'
                        : 'text-[#15803d]')
                    }
                  >
                    <span>{cashFeedback.text}</span>
                    {cashFeedback.showRefreshRetry && (
                      <Button size="sm" variant="outline" onClick={() => void refreshBridgeOnly()}>
                        Refresh summary
                      </Button>
                    )}
                  </div>
                )}
              </Card>

              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-3"
              >
                <h3 className="text-headline text-[#1d1d1f]">Cash vs Digital Spend Visibility</h3>
                {!bridgeData ? (
                  <PanelStatus state={states.bridge} empty onRetry={loadBridge} />
                ) : (
                  <>
                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3">
                        <p className="text-[#7a7a7a]">Digital ({String(bridgeData.digital_share_pct)}%)</p>
                        <p className="font-bold text-sm">{formatINR(Number(bridgeData.digital_spent_inr))}</p>
                      </div>
                      <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3">
                        <p className="text-[#7a7a7a]">Cash ({String(bridgeData.cash_share_pct)}%)</p>
                        <p className="font-bold text-sm">{formatINR(Number(bridgeData.cash_spent_inr))}</p>
                      </div>
                      <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3">
                        <p className="text-[#7a7a7a]">Combined</p>
                        <p className="font-bold text-sm">{formatINR(Number(bridgeData.combined_total_inr))}</p>
                      </div>
                    </div>
                    <div className="divide-y divide-[#e0e0e0]/80 max-h-60 overflow-y-auto text-xs">
                      {((bridgeData.cash_entries as Record<string, unknown>[]) || []).map((c) => (
                        <div key={String(c.id)} className="py-2 space-y-0.5">
                          <div className="flex justify-between items-center gap-2 font-bold">
                            <span className="text-[#1d1d1f]">{String(c.merchant_name)} ({String(c.category)})</span>
                            <div className="flex items-center gap-2">
                              <span className="tabular-nums text-[#333333]">{formatINR(Number(c.amount))}</span>
                              <button
                                type="button"
                                aria-label={`Delete cash entry for ${String(c.merchant_name)}`}
                                onClick={() => void deleteCash(String(c.id))}
                                className="p-1 rounded-md text-[#7a7a7a] hover:text-[#b45309] focus-ring"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <p className="text-[#7a7a7a]">
                            {String(c.missed_digital_benefit_hint)} · {formatDate(String(c.spent_at))}
                          </p>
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
                <Card variant="glass" className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8">
                  <PanelStatus state={states.household} empty onRetry={loadHousehold} />
                </Card>
              ) : (
                <div className="grid lg:grid-cols-2 gap-6 stagger">
                  <Card
                    variant="glass"
                    className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-headline flex items-center gap-2 text-[#1d1d1f]">
                        <Symbol icon={Users} mode="multicolor" tone="indigo" weight="semibold" /> {String(hhData.name)}
                      </h2>
                      <Badge variant="primary">Code: {String(hhData.invite_code)}</Badge>
                    </div>
                    <p className="text-xs text-[#333333]">{String(hhData.privacy_notice)}</p>

                    <div className="space-y-2 text-xs">
                      <p className="font-bold uppercase text-[#7a7a7a]">Consenting Household Members</p>
                      {householdMembers.map((m, idx) => (
                        <div key={String(m.id ?? `owner-${idx}`)} className="flex items-center justify-between rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-2.5">
                          <div>
                            <p className="font-bold text-[#1d1d1f]">
                              {String(m.display_name)} <Badge variant="info">{String(m.role)}</Badge>
                            </p>
                            <p className="text-[#333333]">{String(m.preferred_payment_summary)}</p>
                          </div>
                          <Symbol icon={CheckCircle2} mode="hierarchical" tone="green" weight="semibold" />
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-[#e0e0e0]/80 space-y-2.5">
                      <p className="text-xs font-bold text-[#1d1d1f]">Add Consenting Family Member</p>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <Input placeholder="Name" value={memName} onChange={(e) => setMemName(e.target.value)} />
                        <Input placeholder="Best Card/UPI Summary" value={memRails} onChange={(e) => setMemRails(e.target.value)} />
                      </div>
                      <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] px-3 py-1">
                        <Switch
                          label="Member explicitly consents to sharing planned purchases"
                          checked={memConsent}
                          onCheckedChange={setMemConsent}
                        />
                      </div>
                      <Button
                        onClick={addMember}
                        disabled={memSubmitting || !memConsent}
                        variant="outline"
                        className="w-full min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                      >
                        {memSubmitting ? 'Adding…' : 'Add Member'}
                      </Button>
                      {memFeedback && (
                        <p
                          role={memFeedback.tone === 'error' ? 'alert' : 'status'}
                          className={
                            'text-xs rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] px-3 py-2 ' +
                            (memFeedback.tone === 'error' ? 'text-[#b45309]' : 'text-[#15803d]')
                          }
                        >
                          {memFeedback.text}
                        </p>
                      )}
                    </div>
                  </Card>

                  <Card
                    variant="glass"
                    className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold flex items-center gap-2 text-[#1d1d1f]">
                        <Symbol icon={ShoppingBag} mode="multicolor" tone="orange" weight="semibold" /> Planned Purchases
                      </h3>
                      <Badge variant="success">
                        Entered Savings: {formatINR(Number((hhData.summary as Record<string, unknown>)?.projected_household_savings_inr || 0))}
                      </Badge>
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                      {((hhData.planned_purchases as Record<string, unknown>[]) || []).map((p) => (
                        <div key={String(p.id)} className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3 space-y-1">
                          <div className="flex justify-between font-bold">
                            <span className="text-[#1d1d1f]">{String(p.item_name)} ({String(p.target_merchant)})</span>
                            <span className="tabular-nums text-[#333333]">{formatINR(Number(p.estimated_amount))}</span>
                          </div>
                          <p className="text-[#333333]">Assigned: <strong>{String(p.assigned_member_name)}</strong> · Rail: {String(p.recommended_rail)}</p>
                          <p className={Number(p.estimated_savings) > 0 ? 'text-[#15803d] font-semibold' : 'text-[#7a7a7a]'}>
                            {Number(p.estimated_savings) > 0
                              ? `Expected Saving: ${formatINR(Number(p.estimated_savings))}`
                              : 'Expected Saving: Not set (no verified offer linked)'}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[#e0e0e0]/80 grid grid-cols-2 gap-2">
                      <Input placeholder="Planned Item" value={planItem} onChange={(e) => setPlanItem(e.target.value)} />
                      <Input placeholder="Merchant" value={planMerch} onChange={(e) => setPlanMerch(e.target.value)} />
                      <Input
                        placeholder="Amount (₹)"
                        type="number"
                        min="0.01"
                        step="any"
                        value={planAmt}
                        onChange={(e) => setPlanAmt(e.target.value)}
                      />
                      <Select label="Assigned Member" value={planMemberKey} onChange={(e) => setPlanMemberKey(e.target.value)}>
                        {householdMembers.map((m, idx) => {
                          const memberKey = getHouseholdMemberKey(m, idx)
                          const nameCount = householdMembers.filter((other) => String(other.display_name) === String(m.display_name)).length
                          const label =
                            nameCount > 1 && m.preferred_payment_summary
                              ? `${String(m.display_name)} (${String(m.role)} · ${String(m.preferred_payment_summary)})`
                              : `${String(m.display_name)} (${String(m.role)})`
                          return (
                            <option key={memberKey} value={memberKey}>
                              {label}
                            </option>
                          )
                        })}
                      </Select>
                      <div className="col-span-2">
                        <Input
                          label="Expected Offer Saving (₹, optional — leave blank if unknown)"
                          type="number"
                          min="0"
                          step="any"
                          placeholder="0"
                          value={planEstSavings}
                          onChange={(e) => setPlanEstSavings(e.target.value)}
                        />
                      </div>
                      <div className="col-span-2">
                        <Slider
                          label="Estimated amount"
                          value={Math.min(Math.max(500, sliderNum(planAmt, 1000)), 100000)}
                          min={500}
                          max={100000}
                          step={500}
                          format={(v) => formatINR(v)}
                          onChange={(v) => setPlanAmt(String(v))}
                        />
                      </div>
                      <Button
                        onClick={addPurchase}
                        disabled={planSubmitting}
                        className="col-span-2 min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                      >
                        {planSubmitting ? 'Saving…' : 'Add Shared Planned Purchase'}
                      </Button>
                      {planFeedback && (
                        <p
                          role={planFeedback.tone === 'error' ? 'alert' : 'status'}
                          className={
                            'col-span-2 text-xs rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] px-3 py-2 ' +
                            (planFeedback.tone === 'error' ? 'text-[#b45309]' : 'text-[#15803d]')
                          }
                        >
                          {planFeedback.text}
                        </p>
                      )}
                    </div>
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </AppShell>
  )
}
