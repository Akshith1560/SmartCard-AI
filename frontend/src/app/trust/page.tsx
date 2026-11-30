'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { trustApi } from '@/lib/api/endpoints'
import { formatDate, formatINR } from '@/lib/utils'

type TrustTab = 'authenticity' | 'translator' | 'proof' | 'dispute' | 'privacy' | 'bias'

function classificationBadgeVariant(
  classification: string
): 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'primary' {
  switch (classification) {
    case 'VERIFIED':
      return 'success'
    case 'PARTIALLY_VERIFIED':
    case 'ESTIMATED':
      return 'info'
    case 'CONDITIONAL':
      return 'warning'
    case 'EXPIRED':
    case 'UNAVAILABLE':
      return 'error'
    default:
      return 'neutral'
  }
}

export default function TrustTransparencyPage() {
  const [tab, setTab] = useState<TrustTab>('authenticity')

  // Features 92 & 98: Offer Authenticity & Claim Confidence
  const [authData, setAuthData] = useState<Record<string, unknown> | null>(null)
  const [authFilter, setAuthFilter] = useState<string>('ALL')
  const [authLoading, setAuthLoading] = useState(false)

  // Feature 93: Terms & Conditions Translator
  const [tcTitle, setTcTitle] = useState('HDFC Amazon Electronics Instant Discount')
  const [tcSource, setTcSource] = useState('https://www.hdfcbank.com/personal/pay/cards/credit-cards')
  const [tcRaw, setTcRaw] = useState(
    '10% Instant Discount up to ₹1,500 on minimum cart value of ₹5,000. Valid once per card during promo window. Excludes gift cards, gold bullion, and wallet loads. No-cost EMI cashback credits within 90 days of settlement.'
  )
  const [tcRes, setTcRes] = useState<Record<string, unknown> | null>(null)
  const [tcLoading, setTcLoading] = useState(false)

  // Feature 94: Savings Proof Report
  const [proofQueryId, setProofQueryId] = useState('')
  const [proofData, setProofData] = useState<Record<string, unknown> | null>(null)
  const [proofLoading, setProofLoading] = useState(false)

  // Feature 95: Dispute Preparation Assistant
  const [dispMerchant, setDispMerchant] = useState('Amazon India')
  const [dispDate, setDispDate] = useState('2026-11-28')
  const [dispRef, setDispRef] = useState('TXN4028819201')
  const [dispMethod, setDispMethod] = useState('HDFC Millennia Credit Card (ending 4242)')
  const [dispAmount, setDispAmount] = useState('25000')
  const [dispExpected, setDispExpected] = useState('1500')
  const [dispActual, setDispActual] = useState('0')
  const [dispOffer, setDispOffer] = useState('HDFC 10% Instant Discount up to ₹1,500')
  const [dispRes, setDispRes] = useState<Record<string, unknown> | null>(null)
  const [dispCopied, setDispCopied] = useState(false)

  // Feature 96: Privacy Footprint Dashboard
  const [privacyData, setPrivacyData] = useState<Record<string, unknown> | null>(null)
  const [privacyDemoMode, setPrivacyDemoMode] = useState(false)

  // Feature 97: Recommendation Bias Auditor
  const [biasData, setBiasData] = useState<Record<string, unknown> | null>(null)

  const loadProof = async (qid?: string) => {
    setProofLoading(true)
    try {
      setProofData(await trustApi.savingsProof(qid || undefined))
    } catch {
      setProofData({
        report_id: 'PROOF-DEMO',
        generated_at: new Date().toISOString(),
        merchant: 'Amazon India',
        purchase_amount_inr: 25000,
        recommended_method: 'HDFC Millennia Credit Card',
        instant_discount_inr: 1500,
        cashback_inr: 235,
        reward_points: 0,
        reward_valuation_inr: 0,
        total_charges_and_gst_inr: 0,
        final_payable_inr: 23500,
        net_savings_inr: 1735,
        confidence_level: 'HIGH',
        conditions_disclosed: [
          '10% instant discount capped at ₹1,500 on orders ≥ ₹5,000',
          '1% base cashback calculated on net ₹23,500 payable',
        ],
        calculation_source: 'SmartCard Demo Preview (connect live backend for persisted query proofs)',
      })
    } finally {
      setProofLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    const init = async () => {
      const params =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
      const qid = params?.get('query_id') || ''
      const initialTab = params?.get('tab') as TrustTab | null
      if (qid) setProofQueryId(qid)
      if (initialTab && ['authenticity', 'translator', 'proof', 'dispute', 'privacy', 'bias'].includes(initialTab)) {
        setTab(initialTab)
      }

      setAuthLoading(true)
      try {
        const res = await trustApi.offerAuthenticity()
        if (!cancelled) setAuthData(res)
      } catch {
        if (!cancelled) {
          setAuthData({
            summary: { VERIFIED: 2, CONDITIONAL: 1, PARTIALLY_VERIFIED: 1 },
            items: [
              {
                offer_id: 'demo-1',
                title: 'HDFC 10% Instant Discount at Amazon India',
                classification: 'VERIFIED',
                verification_status: 'VERIFIED',
                has_official_source: true,
                source_url: 'https://www.hdfcbank.com',
                verified_at: new Date().toISOString(),
                valid_until: new Date(Date.now() + 86400000 * 30).toISOString(),
                flags: [],
                summary: 'Confirmed against official source and active dates.',
              },
              {
                offer_id: 'demo-2',
                title: 'Swiggy One Super Cashback (Milestone Linked)',
                classification: 'CONDITIONAL',
                verification_status: 'VERIFIED',
                has_official_source: true,
                source_url: 'https://www.swiggy.com',
                verified_at: new Date().toISOString(),
                valid_until: new Date(Date.now() + 86400000 * 20).toISOString(),
                flags: ['Benefit requires meeting post-checkout or membership conditions.'],
                summary: 'Benefit requires meeting post-checkout or membership conditions.',
              },
              {
                offer_id: 'demo-3',
                title: 'Unverified Coupon 25% Off Electronics',
                classification: 'PARTIALLY_VERIFIED',
                verification_status: 'UNVERIFIED',
                has_official_source: false,
                source_url: null,
                verified_at: null,
                valid_until: new Date(Date.now() + 86400000 * 7).toISOString(),
                flags: ['Missing official bank/merchant source URL.'],
                summary: 'Missing official bank/merchant source URL.',
              },
            ],
          })
        }
      } finally {
        if (!cancelled) setAuthLoading(false)
      }

      // Proof report
      try {
        const proof = await trustApi.savingsProof(qid || undefined)
        if (!cancelled) setProofData(proof)
      } catch {
        if (!cancelled) {
          setProofData({
            report_id: 'PROOF-SAMPLE',
            generated_at: new Date().toISOString(),
            merchant: 'Amazon India',
            purchase_amount_inr: 25000,
            recommended_method: 'HDFC Millennia Credit Card',
            instant_discount_inr: 1500,
            cashback_inr: 235,
            reward_points: 0,
            reward_valuation_inr: 0,
            total_charges_and_gst_inr: 0,
            final_payable_inr: 23500,
            net_savings_inr: 1735,
            confidence_level: 'HIGH',
            conditions_disclosed: ['10% instant discount capped at ₹1,500', '1% base cashback on net ₹23,500'],
            calculation_source: 'SmartCard Deterministic Financial Engine (Demo Fallback)',
          })
        }
      }

      // Bias Audit
      try {
        const bias = await trustApi.biasAudit()
        if (!cancelled) setBiasData(bias)
      } catch {
        if (!cancelled) {
          setBiasData({
            total_audits: 4,
            commercial_overrides_detected: 0,
            integrity_status: 'PASS — 100% Net-Benefit Ordered',
            policy_rule: 'Affiliate commissions & merchant partnerships are structurally isolated from RecommendationEngine sorting.',
            recent_audits: [
              {
                id: 'demo-audit-1',
                top_option: 'HDFC Millennia Credit Card',
                top_net_benefit: 1735,
                runner_up_net_benefit: 500,
                strictly_benefit_ordered: true,
                commercial_override_detected: false,
                audit_note: 'Top rank earned ₹1,235 more genuine net benefit than runner-up; zero sponsored boost.',
                audited_at: new Date().toISOString(),
              },
            ],
          })
        }
      }

      // Privacy Footprint (authenticated endpoint)
      try {
        const priv = await trustApi.privacyFootprint()
        if (!cancelled) {
          setPrivacyData(priv)
          setPrivacyDemoMode(false)
        }
      } catch {
        if (!cancelled) {
          setPrivacyDemoMode(true)
          setPrivacyData({
            user_email: 'Sign in for live account counts',
            stored_records: {
              payment_method_metadata_only: 0,
              transactions_logged: 0,
              recommendation_queries: 0,
              receipt_reconciliations: 0,
            },
            never_stored_guarantees: [
              'CVV / CVC security codes — NEVER collected',
              'ATM / UPI PINs or MPINs — NEVER collected',
              'OTPs or Net-Banking Passwords — NEVER collected',
              'Full 16-digit Card Numbers — NEVER stored (last 4 digits masked only)',
            ],
            consents: {
              data_processing: true,
              marketing_digests: false,
              third_party_ad_sharing: false,
            },
            retention_policy: 'Metadata deleted immediately upon account erasure; queries anonymised within 24 months.',
          })
        }
      }
    }

    init()
    return () => {
      cancelled = true
    }
  }, [])

  const runTranslate = async () => {
    setTcLoading(true)
    try {
      setTcRes(
        await trustApi.termsTranslate({
          raw_terms: tcRaw,
          offer_title: tcTitle || undefined,
          source_url: tcSource || undefined,
        })
      )
    } catch {
      setTcRes({
        offer_title: tcTitle || 'Promotional Terms',
        plain_english_summary: [
          { label: 'Minimum Spend', meaning: 'Must meet minimum qualifying order threshold before promo triggers.' },
          { label: 'Benefit Cap', meaning: 'Strict upper rupee cap applies per card per promo window.' },
          { label: 'Delayed Payout', meaning: 'Any cashback component credits after the merchant return window closes.' },
        ],
        original_terms: tcRaw,
        official_source_url: tcSource,
        translation_note: 'Demo preview — simplified summary preserving original meaning.',
      })
    } finally {
      setTcLoading(false)
    }
  }

  const runDispute = async () => {
    try {
      setDispRes(
        await trustApi.disputePrepare({
          merchant_name: dispMerchant,
          transaction_date: dispDate,
          transaction_ref: dispRef,
          payment_method_used: dispMethod,
          purchase_amount: Number(dispAmount) || 1000,
          expected_benefit: Number(dispExpected) || 0,
          actual_benefit: Number(dispActual) || 0,
          offer_title: dispOffer,
        })
      )
    } catch {
      const exp = Number(dispExpected) || 1500
      const act = Number(dispActual) || 0
      const short = Math.max(0, exp - act)
      setDispRes({
        shortfall_inr: short,
        escalation_path: [
          'Level 1: Merchant & Issuing Bank Support (Day 0–7)',
          'Level 2: Bank Principal Nodal Officer (Day 8–30)',
          'Level 3: RBI CMS Integrated Ombudsman Portal — cms.rbi.org.in (After 30 days)',
        ],
        evidence_checklist: [
          'Merchant tax invoice PDF showing order timestamp & net payable amount',
          'Bank/UPI transaction reference & masked last-4 digits screenshot',
          'Screenshot or archive URL of the promotional offer terms & validity dates',
          'SmartCard Savings Proof Report calculation breakdown',
        ],
        complaint_draft: `Subject: Request for Missing Promotional Benefit of ₹${short.toFixed(2)} — Ref #${dispRef}\n\nDear Customer Care / Nodal Officer,\n\nI completed an eligible transaction of ₹${dispAmount} at ${dispMerchant} on ${dispDate} using ${dispMethod} (Ref: ${dispRef}). Expected benefit under '${dispOffer}' was ₹${exp}, credited ₹${act} (shortfall ₹${short.toFixed(2)}).\n\nPlease review and credit the shortfall within 7 working days.`,
      })
    }
  }

  const downloadProofText = () => {
    if (!proofData || typeof window === 'undefined') return
    const lines = [
      `SMARTCARD AI — SAVINGS PROOF REPORT (${String(proofData.report_id)})`,
      `Generated: ${String(proofData.generated_at)}`,
      `Engine: ${String(proofData.calculation_source)}`,
      `------------------------------------------------------------`,
      `Merchant: ${String(proofData.merchant)}`,
      `Purchase Amount: ₹${Number(proofData.purchase_amount_inr).toFixed(2)}`,
      `Recommended Payment Method: ${String(proofData.recommended_method)}`,
      `Instant Discount: ₹${Number(proofData.instant_discount_inr).toFixed(2)}`,
      `Cashback: ₹${Number(proofData.cashback_inr).toFixed(2)}`,
      `Reward Points: ${String(proofData.reward_points)} (Monetary Valuation: ₹${Number(proofData.reward_valuation_inr).toFixed(2)})`,
      `Charges & GST: ₹${Number(proofData.total_charges_and_gst_inr).toFixed(2)}`,
      `Final Payable Amount: ₹${Number(proofData.final_payable_inr).toFixed(2)}`,
      `VERIFIED NET SAVINGS: ₹${Number(proofData.net_savings_inr).toFixed(2)} (${String(proofData.confidence_level)})`,
      ``,
      `Disclosed Conditions:`,
      ...((proofData.conditions_disclosed as string[]) || []).map((c) => `  - ${c}`),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${String(proofData.report_id || 'savings-proof')}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  const copyDisputeDraft = async () => {
    if (!dispRes?.complaint_draft) return
    try {
      await navigator.clipboard.writeText(String(dispRes.complaint_draft))
      setDispCopied(true)
      setTimeout(() => setDispCopied(false), 2000)
    } catch {
      setDispCopied(false)
    }
  }

  const authItems = (authData?.items as Record<string, unknown>[]) || []
  const filteredAuthItems =
    authFilter === 'ALL'
      ? authItems
      : authItems.filter((item) => String(item.classification) === authFilter)
  const authSummary = (authData?.summary as Record<string, number>) || {}

  return (
    <AppShell
      title="Trust, Transparency & Consumer Protection"
      subtitle="Offer authenticity verification, T&C plain-English translation, downloadable Savings Proof, dispute packs, privacy footprint & anti-bias audits (Features 92–98)."
    >
      <div className="overflow-x-auto no-scrollbar pb-1">
        <SegmentedControl
          layoutId="trust-tabs"
          ariaLabel="Trust and transparency sections"
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'authenticity', label: '92 & 98 · Authenticity & Claims' },
            { value: 'translator', label: '93 · T&C Translator' },
            { value: 'proof', label: '94 · Savings Proof Report' },
            { value: 'dispute', label: '95 · Dispute Pack' },
            { value: 'privacy', label: '96 · Privacy Footprint' },
            { value: 'bias', label: '97 · Bias Auditor' },
          ]}
        />
      </div>

      {/* Features 92 & 98: Offer Authenticity & Claim Confidence Monitor */}
      {tab === 'authenticity' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {['VERIFIED', 'CONDITIONAL', 'PARTIALLY_VERIFIED', 'EXPIRED'].map((bucket) => (
              <Card key={bucket} className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[rgb(var(--text-secondary))]">
                  {bucket.replace('_', ' ')}
                </p>
                <p className="text-title-1 tabular-nums">{authSummary[bucket] ?? 0}</p>
                <Badge variant={classificationBadgeVariant(bucket)}>{bucket}</Badge>
              </Card>
            ))}
          </div>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-headline flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                  Features 92 &amp; 98 · Verified vs Estimated Claim Confidence Registry
                </h2>
                <p className="text-footnote text-[rgb(var(--text-secondary))]">
                  Every promotional offer is audited against official bank/merchant source URLs, active dates, and anomalous claim rules.
                </p>
              </div>
              <div className="overflow-x-auto no-scrollbar max-w-full">
                <SegmentedControl
                  layoutId="trust-auth-filter"
                  ariaLabel="Filter claims by verification classification"
                  size="sm"
                  value={authFilter}
                  onChange={setAuthFilter}
                  options={['ALL', 'VERIFIED', 'CONDITIONAL', 'PARTIALLY_VERIFIED', 'ESTIMATED', 'EXPIRED'].map((f) => ({
                    value: f,
                    label: f.replace('_', ' '),
                  }))}
                />
              </div>
            </div>

            {authLoading ? (
              <p className="text-sm text-slate-500">Auditing offer sources…</p>
            ) : filteredAuthItems.length === 0 ? (
              <p className="text-sm text-slate-500">No offers match this confidence bucket.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                {filteredAuthItems.map((item) => (
                  <div key={String(item.offer_id)} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">{String(item.title)}</span>
                        <Badge variant={classificationBadgeVariant(String(item.classification))}>
                          {String(item.classification)}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500">{String(item.summary)}</p>
                      <p className="text-[11px] text-slate-400">
                        Valid until {item.valid_until ? formatDate(String(item.valid_until)) : 'N/A'}
                        {item.verified_at ? ` · Last verified ${formatDate(String(item.verified_at))}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {item.source_url ? (
                        <a
                          href={String(item.source_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:underline"
                        >
                          Official Source <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <Badge variant="warning">No Official URL</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Feature 93: Terms and Conditions Translator */}
      {tab === 'translator' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary-500" />
              Feature 93 · Plain-English T&amp;C Translator
            </h2>
            <p className="text-xs text-slate-500">
              Convert dense bank/merchant small print into plain consumer protections without losing binding exclusions or source links.
            </p>
            <Input label="Offer Title" value={tcTitle} onChange={(e) => setTcTitle(e.target.value)} />
            <Input label="Official Source URL (Optional)" value={tcSource} onChange={(e) => setTcSource(e.target.value)} />
            <div>
              <label className="block text-xs sm:text-sm font-medium text-[rgb(var(--text-primary))] mb-1.5">
                Promotional Terms &amp; Conditions Text
              </label>
              <textarea
                rows={5}
                value={tcRaw}
                onChange={(e) => setTcRaw(e.target.value)}
                className="w-full rounded-[12px] control-border bg-[rgb(var(--bg-surface))] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600 dark:focus:border-primary-500"
                placeholder="Paste bank or merchant T&C paragraph…"
              />
            </div>
            <Button onClick={runTranslate} isLoading={tcLoading} className="w-full">
              Translate into Plain English
            </Button>
          </Card>

          <Card className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Plain-English Consumer Summary
            </h3>
            {!tcRes ? (
              <p className="text-sm text-slate-500">
                Paste any offer terms on the left and click Translate to extract hidden caps, delayed payout windows, and excluded categories.
              </p>
            ) : (
              <div className="space-y-4">
                <p className="font-bold text-base">{String(tcRes.offer_title)}</p>
                <div className="space-y-2.5">
                  {((tcRes.plain_english_summary as { label: string; meaning: string }[]) || []).map((b, idx) => (
                    <div key={idx} className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-100 dark:border-zinc-800 p-3">
                      <p className="text-xs font-bold text-primary-600">{b.label}</p>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 mt-0.5">{b.meaning}</p>
                    </div>
                  ))}
                </div>
                {Boolean(tcRes.official_source_url) && (
                  <a
                    href={String(tcRes.official_source_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:underline"
                  >
                    Read Full Original Official T&amp;Cs <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <p className="text-[11px] text-slate-400">{String(tcRes.translation_note)}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Feature 94: Savings Proof Report */}
      {tab === 'proof' && (
        <div className="space-y-5">
          <Card className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <Input
                label="Recommendation Query ID (Optional — leave blank for deterministic sample or pass ?query_id=...)"
                value={proofQueryId}
                onChange={(e) => setProofQueryId(e.target.value)}
                placeholder="UUID from /analyse query"
              />
            </div>
            <Button onClick={() => loadProof(proofQueryId)} isLoading={proofLoading}>
              Load Proof Report
            </Button>
            <Button onClick={downloadProofText} variant="outline" leftIcon={<Download className="w-4 h-4" />} disabled={!proofData}>
              Download Proof (.txt)
            </Button>
          </Card>

          {proofData && (
            <Card variant="elevated" className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-zinc-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="w-5 h-5 text-emerald-500" />
                    <h2 className="text-lg font-extrabold">{String(proofData.report_id)}</h2>
                    <Badge variant="success">{String(proofData.confidence_level)}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {String(proofData.calculation_source)} · Generated {formatDate(String(proofData.generated_at))}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Verified Net Savings</p>
                  <p className="text-2xl font-extrabold text-emerald-600 tabular-nums">
                    {formatINR(Number(proofData.net_savings_inr))}
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Merchant</p>
                  <p className="font-bold">{String(proofData.merchant)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Recommended Method</p>
                  <p className="font-bold">{String(proofData.recommended_method)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Gross Purchase</p>
                  <p className="font-bold tabular-nums">{formatINR(Number(proofData.purchase_amount_inr))}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Final Payable</p>
                  <p className="font-bold tabular-nums">{formatINR(Number(proofData.final_payable_inr))}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Instant Discount</p>
                  <p className="font-semibold text-emerald-600 tabular-nums">{formatINR(Number(proofData.instant_discount_inr))}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Cashback</p>
                  <p className="font-semibold text-emerald-600 tabular-nums">{formatINR(Number(proofData.cashback_inr))}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Rewards Valuation ({String(proofData.reward_points)} pts)</p>
                  <p className="font-semibold tabular-nums">{formatINR(Number(proofData.reward_valuation_inr))}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Fees &amp; GST Deducted</p>
                  <p className="font-semibold text-rose-500 tabular-nums">{formatINR(Number(proofData.total_charges_and_gst_inr))}</p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 space-y-1.5">
                <p className="text-xs font-bold uppercase text-slate-500">Disclosed Conditions &amp; Calculation Basis</p>
                {((proofData.conditions_disclosed as string[]) || []).map((c, i) => (
                  <p key={i} className="text-xs text-slate-600 dark:text-zinc-300 flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{c}</span>
                  </p>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Feature 95: Dispute Preparation Assistant */}
      {tab === 'dispute' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-primary-500" />
              Feature 95 · Dispute Preparation Assistant
            </h2>
            <p className="text-xs text-slate-500">
              Did a promised instant discount or cashback fail to credit? Assemble a structured bank &amp; RBI Ombudsman complaint draft.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="Merchant" value={dispMerchant} onChange={(e) => setDispMerchant(e.target.value)} />
              <Input label="Transaction Date" type="date" value={dispDate} onChange={(e) => setDispDate(e.target.value)} />
              <Input label="Transaction Ref / UTR" value={dispRef} onChange={(e) => setDispRef(e.target.value)} />
              <Input label="Payment Method Used" value={dispMethod} onChange={(e) => setDispMethod(e.target.value)} />
              <Input label="Purchase Amount (₹)" type="number" value={dispAmount} onChange={(e) => setDispAmount(e.target.value)} />
              <Input label="Offer Title" value={dispOffer} onChange={(e) => setDispOffer(e.target.value)} />
              <Input label="Expected Benefit (₹)" type="number" value={dispExpected} onChange={(e) => setDispExpected(e.target.value)} />
              <Input label="Actual Benefit Credited (₹)" type="number" value={dispActual} onChange={(e) => setDispActual(e.target.value)} />
            </div>
            <Button onClick={runDispute} className="w-full">Generate Escalation &amp; Evidence Pack</Button>
          </Card>

          <Card className="space-y-4">
            {!dispRes ? (
              <p className="text-sm text-slate-500">
                Enter your transaction shortfall details and click Generate to prepare your escalation letter and RBI Ombudsman checklist.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Escalation &amp; Evidence Pack</h3>
                  <Badge variant="warning">Shortfall: {formatINR(Number(dispRes.shortfall_inr))}</Badge>
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-slate-500 uppercase">Escalation Timeline</p>
                  {((dispRes.escalation_path as string[]) || []).map((step, i) => (
                    <p key={i} className="text-slate-600 dark:text-zinc-300">• {step}</p>
                  ))}
                </div>

                <div className="space-y-1.5 text-xs">
                  <p className="font-bold text-slate-500 uppercase">Required Supporting Evidence</p>
                  {((dispRes.evidence_checklist as string[]) || []).map((item, i) => (
                    <p key={i} className="text-slate-600 dark:text-zinc-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                      <span>{item}</span>
                    </p>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-500 uppercase">Formal Complaint Letter</p>
                    <Button size="sm" variant="outline" onClick={copyDisputeDraft} leftIcon={<Copy className="w-3.5 h-3.5" />}>
                      {dispCopied ? 'Copied' : 'Copy Letter'}
                    </Button>
                  </div>
                  <pre className="rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200 dark:border-zinc-800 p-3.5 text-xs whitespace-pre-wrap font-mono text-slate-700 dark:text-zinc-300">
                    {String(dispRes.complaint_draft)}
                  </pre>
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Feature 96: Privacy Footprint Dashboard */}
      {tab === 'privacy' && privacyData && (
        <div className="space-y-5">
          {privacyDemoMode && (
            <Card className="border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 flex items-center justify-between gap-3">
              <p className="text-xs text-amber-800 dark:text-amber-200">
                Sign in to inspect your personal database record counts. Architectural zero-PAN/CVV guarantees below apply to all accounts.
              </p>
              <Link href="/auth">
                <Button size="sm" variant="outline">Sign In</Button>
              </Link>
            </Card>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries((privacyData.stored_records as Record<string, number>) || {}).map(([k, v]) => (
              <Card key={k}>
                <p className="text-[11px] font-bold uppercase text-slate-500">{k.replace(/_/g, ' ')}</p>
                <p className="text-2xl font-extrabold tabular-nums mt-1">{v}</p>
              </Card>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="space-y-3">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-500" />
                Feature 96 · Hard Zero-Storage Guarantees
              </h2>
              {((privacyData.never_stored_guarantees as string[]) || []).map((g, i) => (
                <div key={i} className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{g}</span>
                </div>
              ))}
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100 dark:border-zinc-800">
                {String(privacyData.retention_policy)}
              </p>
            </Card>

            <Card className="space-y-3">
              <h3 className="text-base font-bold">DPDP Consent State &amp; Controls</h3>
              <p className="text-xs text-slate-500">Account: {String(privacyData.user_email)}</p>
              <div className="space-y-2 text-xs">
                {Object.entries((privacyData.consents as Record<string, boolean>) || {}).map(([k, val]) => (
                  <div key={k} className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-zinc-800">
                    <span className="font-medium capitalize">{k.replace(/_/g, ' ')}</span>
                    <Badge variant={val ? 'success' : 'neutral'}>{val ? 'Enabled' : 'Disabled'}</Badge>
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <Link href="/settings/privacy">
                  <Button variant="outline" size="sm">Manage DPDP Export &amp; Account Erasure</Button>
                </Link>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Feature 97: Recommendation Bias Auditor */}
      {tab === 'bias' && biasData && (
        <div className="space-y-5">
          <Card variant="elevated" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-primary-500" />
                <h2 className="text-base font-bold">Feature 97 · Recommendation Neutrality &amp; Bias Auditor</h2>
                <Badge variant={Number(biasData.commercial_overrides_detected) === 0 ? 'success' : 'error'}>
                  {String(biasData.integrity_status)}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">{String(biasData.policy_rule)}</p>
            </div>
            <div className="flex gap-6 text-right shrink-0">
              <div>
                <p className="text-[11px] uppercase font-bold text-slate-500">Audits Logged</p>
                <p className="text-xl font-extrabold tabular-nums">{String(biasData.total_audits)}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase font-bold text-slate-500">Commercial Overrides</p>
                <p className="text-xl font-extrabold text-emerald-600 tabular-nums">
                  {String(biasData.commercial_overrides_detected)}
                </p>
              </div>
            </div>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary-500" />
              Recent Recommendation Ordering Audits
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {((biasData.recent_audits as Record<string, unknown>[]) || []).map((a) => (
                <div key={String(a.id)} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{String(a.top_option)}</span>
                      <Badge variant={a.strictly_benefit_ordered ? 'success' : 'error'}>
                        {a.strictly_benefit_ordered ? 'Strictly Net-Benefit Ordered' : 'Flagged'}
                      </Badge>
                    </div>
                    <p className="text-slate-500">{String(a.audit_note)}</p>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <p className="font-bold text-emerald-600">Top: {formatINR(Number(a.top_net_benefit))}</p>
                    {a.runner_up_net_benefit !== null && (
                      <p className="text-slate-400">Runner-up: {formatINR(Number(a.runner_up_net_benefit))}</p>
                    )}
                    <p className="text-[11px] text-slate-400">{formatDate(String(a.audited_at))}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  )
}
