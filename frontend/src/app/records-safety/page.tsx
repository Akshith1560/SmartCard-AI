'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  QrCode,
  Receipt,
  RefreshCw,
  Repeat,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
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

type SafetyTab = 'decoder' | 'vault' | 'qr_safety' | 'network_status' | 'mandates' | 'scam_centre'

const FALLBACK_SCAM_SCENARIOS: Record<string, unknown>[] = [
  {
    id: 'scam-upi-collect',
    title: 'Fake "Enter UPI PIN to Receive Refund / Prize" Request',
    risk_level: 'CRITICAL',
    channel: 'UPI Collect / QR Scan',
    red_flags: [
      'Caller or marketplace "buyer" asks you to scan a QR or enter your UPI PIN to receive money.',
      'Request note claims cashback, OLX advance, or KYC refund credit.',
    ],
    quiz_question: 'You sold an item online and the buyer sends a ₹8,500 UPI Collect link saying "Enter PIN to credit your bank". What happens if you enter your UPI PIN?',
    options: [
      '₹8,500 is credited into your linked bank account.',
      '₹8,500 is DEBITED out of your bank account immediately — receiving money NEVER requires a PIN.',
      'The transaction goes into an escrow hold.',
    ],
    correct_index: 1,
    explanation: 'Entering a UPI PIN ALWAYS authorises money LEAVING your account. Receiving funds requires zero PIN approval.',
  },
  {
    id: 'scam-kyc-screenshare',
    title: 'Urgent Bank Account KYC Suspension + AnyDesk / Screen Share',
    risk_level: 'HIGH',
    channel: 'SMS Link / Phone Call',
    red_flags: [
      'Urgent threat that debit/credit card or PAN KYC expires in 2 hours unless you tap an unfamiliar URL.',
      'Caller instructs you to install remote screen-sharing apps or forward an SMS OTP.',
    ],
    quiz_question: 'An SMS claims your HDFC/SBI KYC expires tonight and asks you to verify via a tinyurl link + OTP. What is the safest response?',
    options: [
      'Open your official bank app directly or call the helpline printed on the back of your physical card.',
      'Enter card last 4 digits and OTP quickly to avoid account freeze.',
      'Share screen briefly so the support agent can validate your KYC.',
    ],
    correct_index: 0,
    explanation: 'Banks never conduct KYC updates over third-party short links, OTP forwarding, or remote screen-sharing tools.',
  },
]

export default function RecordsSafetyPage() {
  const [tab, setTab] = useState<SafetyTab>('decoder')

  // 105: Transaction Decoder + 108: Merchant Identity Cross-Checker + 107: Patterns + 112: Duplicates
  const [rawDesc, setRawDesc] = useState('POS 4111 RAZPAY*ZOMAT BANGALOR IN 998123')
  const [txnAmt, setTxnAmt] = useState('640')
  const [txnChannel, setTxnChannel] = useState<'CARD' | 'UPI' | 'NETBANKING'>('CARD')
  const [decodeRes, setDecodeRes] = useState<Record<string, unknown> | null>(null)
  const [decodeLoading, setDecodeLoading] = useState(false)

  const [ccClaimed, setCcClaimed] = useState('Amazon India')
  const [ccDesc, setCcDesc] = useState('RAZP*AMZN PAY INDIA')
  const [ccDomain, setCcDomain] = useState('amazon.in')
  const [ccVpa, setCcVpa] = useState('amazonpay@apl')
  const [ccRes, setCcRes] = useState<Record<string, unknown> | null>(null)

  const [patternsData, setPatternsData] = useState<Record<string, unknown> | null>(null)
  const [dupData, setDupData] = useState<Record<string, unknown> | null>(null)
  const [authNeeded, setAuthNeeded] = useState(false)

  // 106 & 109: Invoice Intelligence + Unified Records Vault
  const [invMerchant, setInvMerchant] = useState('Amazon India')
  const [invRaw, setInvRaw] = useState(
    'Sony WH-1000XM5 Headphones ₹22456.78\nIGST 18% Tax ₹4042.22\nHDFC Bank Instant Discount -₹1500.00\nGrand Total ₹24999.00\nOrder #AMZ-402-8819201'
  )
  const [invSave, setInvSave] = useState(false)
  const [invRes, setInvRes] = useState<Record<string, unknown> | null>(null)
  const [invError, setInvError] = useState<string | null>(null)

  const [vaultSearch, setVaultSearch] = useState('')
  const [vaultTypeFilter, setVaultTypeFilter] = useState('')
  const [vaultItems, setVaultItems] = useState<Record<string, unknown>[]>([])
  const [vaultStatus, setVaultStatus] = useState<string | null>(null)

  // 110 & 111: QR Merchant Verify + Payment Request Explainer
  const [qrPayload, setQrPayload] = useState('upi://pay?pa=swiggy@icici&pn=Swiggy%20Limited&am=450&mc=5812&tn=Order%20Payment')
  const [qrRes, setQrRes] = useState<Record<string, unknown> | null>(null)

  const [reqName, setReqName] = useState('OLX Buyer Refund Support')
  const [reqAmt, setReqAmt] = useState('8500')
  const [reqType, setReqType] = useState<'UPI_COLLECT' | 'AUTOPAY_MANDATE' | 'PAYMENT_LINK'>('UPI_COLLECT')
  const [reqNote, setReqNote] = useState('Scan or enter PIN to receive refund into your account')
  const [reqClaimsSend, setReqClaimsSend] = useState(true)
  const [reqRes, setReqRes] = useState<Record<string, unknown> | null>(null)

  // 113 & 114: Network Health + Payment Status Reconciliation
  const [healthData, setHealthData] = useState<Record<string, unknown> | null>(null)
  const [stRail, setStRail] = useState<'UPI' | 'CARD' | 'NETBANKING'>('UPI')
  const [stDebited, setStDebited] = useState(true)
  const [stMerchantConf, setStMerchantConf] = useState(false)
  const [stHours, setStHours] = useState('30')
  const [stAmt, setStAmt] = useState('4500')
  const [stRes, setStRes] = useState<Record<string, unknown> | null>(null)

  // 115: Mandates
  const [mandates, setMandates] = useState<Record<string, unknown>[]>([])
  const [mandMerch, setMandMerch] = useState('')
  const [mandRef, setMandRef] = useState('')
  const [mandAmt, setMandAmt] = useState('299')
  const [mandRail, setMandRail] = useState<'UPI_AUTOPAY' | 'ENACH' | 'CARD_SI'>('UPI_AUTOPAY')

  // 116: Scam Education Centre
  const [scams, setScams] = useState<Record<string, unknown>[]>([])
  const [quizFeedback, setQuizFeedback] = useState<Record<string, Record<string, unknown>>>({})

  const loadVault = async (q = vaultSearch, rtype = vaultTypeFilter) => {
    try {
      const items = await nextgenApi.listVault(q || undefined, rtype || undefined)
      setVaultItems(items)
    } catch {
      setVaultItems([])
    }
  }

  useEffect(() => {
    let cancelled = false
    const init = async () => {
      try {
        const h = await nextgenApi.networkHealth()
        if (!cancelled) setHealthData(h)
      } catch {
        if (!cancelled) {
          setHealthData({
            overall_status: 'DEGRADED_ADVISORY',
            degraded_count: 1,
            providers: [
              { id: '1', provider_name: 'NPCI UPI Switch', provider_type: 'PAYMENT_RAIL', status: 'OPERATIONAL', latency_ms: 110, success_rate_pct: 99.45 },
              { id: '2', provider_name: 'SBI YONO & Debit Rail', provider_type: 'ISSUING_BANK', status: 'DEGRADED', latency_ms: 640, success_rate_pct: 94.8, incident_summary: 'Elevated 3DS OTP delay; use UPI rail instead.' },
            ],
          })
        }
      }

      try {
        const sc = await nextgenApi.scamEducation()
        const loaded = (sc.scenarios as Record<string, unknown>[]) || []
        if (!cancelled) setScams(loaded.length ? loaded : FALLBACK_SCAM_SCENARIOS)
      } catch {
        if (!cancelled) setScams(FALLBACK_SCAM_SCENARIOS)
      }

      try {
        const [v, m, pat, dup] = await Promise.all([
          nextgenApi.listVault(),
          nextgenApi.listMandates(),
          nextgenApi.transactionPatterns(),
          nextgenApi.duplicateCharges(),
        ])
        if (!cancelled) {
          setAuthNeeded(false)
          setVaultItems(v)
          setMandates(m)
          setPatternsData(pat)
          setDupData(dup)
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

  const runDecode = async () => {
    setDecodeLoading(true)
    try {
      setDecodeRes(
        await nextgenApi.decodeTransaction({
          raw_description: rawDesc,
          amount: txnAmt ? Number(txnAmt) : undefined,
          channel: txnChannel,
        })
      )
    } catch {
      setDecodeRes({
        decoded_merchant: 'Unavailable (Backend Unreachable)',
        category: 'UNKNOWN',
        probable_mcc: 'UNAVAILABLE',
        payment_intermediary: 'Unverified',
        plain_english_purpose: 'Live transaction decoder backend was unreachable; no claim verified.',
        confidence: 'UNVERIFIED_OFFLINE',
      })
    } finally {
      setDecodeLoading(false)
    }
  }

  const runCrossCheck = async () => {
    try {
      setCcRes(
        await nextgenApi.merchantCrossCheck({
          claimed_merchant: ccClaimed,
          statement_descriptor: ccDesc || undefined,
          website_domain: ccDomain || undefined,
          upi_vpa: ccVpa || undefined,
        })
      )
    } catch {
      setCcRes({
        claimed_merchant: ccClaimed,
        discrepancy_risk: 'UNKNOWN_OFFLINE',
        findings: ['Verification backend unreachable — do not treat merchant identity as verified until checked live.'],
      })
    }
  }

  const runInvoiceParse = async () => {
    setInvError(null)
    setVaultStatus(null)
    if (invRaw.trim().length < 5) {
      setInvError('Please paste invoice or receipt lines before analysing.')
      return
    }
    try {
      const res = await nextgenApi.parseInvoice({
        raw_text: invRaw,
        merchant_name: invMerchant || undefined,
        save_to_vault: invSave,
      })
      setInvRes(res)
      if (res.saved_vault_id) {
        setVaultStatus('Saved parsed invoice into Unified Payment Records Vault.')
        loadVault()
      }
    } catch {
      setInvError('Could not connect to backend parser; verify backend status.')
    }
  }

  const removeVaultItem = async (id: string) => {
    try {
      await nextgenApi.deleteVaultItem(id)
      setVaultItems((prev) => prev.filter((x) => String(x.id) !== id))
    } catch {
      // ignore if demo
    }
  }

  const runQrVerify = async () => {
    try {
      setQrRes(await nextgenApi.verifyQr({ qr_payload: qrPayload }))
    } catch {
      setQrRes({
        vpa: 'Unavailable',
        trust_classification: 'UNVERIFIED_OFFLINE',
        warnings: ['Live QR verification backend unreachable — never enter UPI PIN unless receiver identity is independently verified.'],
      })
    }
  }

  const runRequestExplain = async () => {
    try {
      setReqRes(
        await nextgenApi.explainPaymentRequest({
          requester_name: reqName,
          amount: Number(reqAmt) || 100,
          request_type: reqType,
          note: reqNote,
          claims_to_send_you_money: reqClaimsSend,
        })
      )
    } catch {
      setReqRes({
        risk_level: reqClaimsSend ? 'CRITICAL' : 'LOW',
        what_approval_does: `Approving DEBITS ₹${reqAmt} from your account immediately.`,
        red_flags: reqClaimsSend ? ['SCAM ALERT: Never approve a request to RECEIVE money.'] : [],
        pre_approval_checklist: ['Verify payee identity independently'],
      })
    }
  }

  const runReconcileStatus = async () => {
    try {
      setStRes(
        await nextgenApi.reconcileStatus({
          rail: stRail,
          initiated_status: 'INITIATED',
          gateway_status: stMerchantConf ? 'SUCCESS' : 'TIMEOUT',
          bank_settlement_status: stMerchantConf ? 'SETTLED' : 'PENDING',
          amount_debited_from_bank: stDebited,
          merchant_order_confirmed: stMerchantConf,
          hours_elapsed: Number(stHours) || 1,
          amount: Number(stAmt) || 0,
        })
      )
    } catch {
      setStRes({
        classification: stDebited && !stMerchantConf ? 'HANGING_DEBIT_AUTO_REVERSAL_PENDING' : 'SETTLED_MATCHED',
        explanation: 'Demo status reconciliation.',
      })
    }
  }

  const addMandate = async () => {
    if (!mandMerch.trim() || !mandRef.trim()) return
    try {
      await nextgenApi.createMandate({
        merchant_name: mandMerch,
        mandate_ref: mandRef,
        rail: mandRail,
        amount_limit: Number(mandAmt) || 199,
      })
      setMandMerch('')
      setMandRef('')
      setMandates(await nextgenApi.listMandates())
    } catch {
      // ignore unauthenticated
    }
  }

  const toggleMandate = async (id: string, nextStatus: string) => {
    try {
      await nextgenApi.updateMandateStatus(id, nextStatus)
      setMandates(await nextgenApi.listMandates())
    } catch {
      // ignore
    }
  }

  const answerScamQuiz = async (scenarioId: string, selectedIndex: number) => {
    try {
      const fb = await nextgenApi.evaluateScamQuiz(scenarioId, selectedIndex)
      setQuizFeedback((prev) => ({ ...prev, [scenarioId]: fb }))
    } catch {
      const found = scams.find((s) => String(s.id) === scenarioId)
      if (found) {
        const isCorrect = Number(found.correct_index) === selectedIndex
        setQuizFeedback((prev) => ({
          ...prev,
          [scenarioId]: {
            is_correct: isCorrect,
            explanation: String(found.explanation || 'Always verify requests through official banking channels before entering any PIN or OTP.'),
          },
        }))
      }
    }
  }

  return (
    <AppShell
      title="Records, Transaction Decoding & Safety"
      subtitle="Transaction Decoder, GST Invoice Intelligence, Searchable Vault, QR & Mandate Protection & Scam Defence (Features 105–116)."
    >
      {authNeeded && (
        <Card className="border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
          <span>Sign in to access your persistent Records Vault, Duplicate Charge Monitor, Transaction Patterns &amp; Active Mandates.</span>
          <Link href="/auth"><Button size="sm" variant="outline">Sign In</Button></Link>
        </Card>
      )}

      <SegmentedControl
        layoutId="records-safety-tabs"
        ariaLabel="Records and safety tools"
        size="sm"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'decoder', label: 'Decoder & Patterns' },
          { value: 'vault', label: 'Invoice & Vault' },
          { value: 'qr_safety', label: 'QR & Request Safety' },
          { value: 'network_status', label: 'Network & Status' },
          { value: 'mandates', label: 'Mandates' },
          { value: 'scam_centre', label: 'Scam Academy' },
        ]}
      />

      {/* Tab 1: Decoder, Identity Cross-Check, Patterns & Duplicates */}
      {tab === 'decoder' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="space-y-4">
              <h2 className="text-headline flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Feature 105 · Transaction Decoder
              </h2>
              <Input label="Bank / Card Narration String" value={rawDesc} onChange={(e) => setRawDesc(e.target.value)} />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Amount (₹)" type="number" value={txnAmt} onChange={(e) => setTxnAmt(e.target.value)} />
                <Select
                  label="Channel"
                  value={txnChannel}
                  onChange={(e) => setTxnChannel(e.target.value as 'CARD' | 'UPI' | 'NETBANKING')}
                >
                  <option value="CARD">Card POS / Online</option>
                  <option value="UPI">UPI</option>
                  <option value="NETBANKING">NetBanking</option>
                </Select>
              </div>
              <Button onClick={runDecode} isLoading={decodeLoading} className="w-full">Decode Description</Button>
              {decodeRes && (
                <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{String(decodeRes.decoded_merchant)}</span>
                    <Badge variant="info">{String(decodeRes.confidence)}</Badge>
                  </div>
                  <p><strong>Category / MCC:</strong> {String(decodeRes.category)} {decodeRes.probable_mcc ? `(MCC ${String(decodeRes.probable_mcc)})` : ''}</p>
                  <p><strong>Intermediary:</strong> {String(decodeRes.payment_intermediary)}</p>
                  <p className="text-slate-600 dark:text-zinc-300">{String(decodeRes.plain_english_purpose)}</p>
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <h2 className="text-base font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary-500" /> Feature 108 · Merchant Identity Cross-Checker
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <Input label="Claimed Merchant" value={ccClaimed} onChange={(e) => setCcClaimed(e.target.value)} />
                <Input label="Statement Descriptor" value={ccDesc} onChange={(e) => setCcDesc(e.target.value)} />
                <Input label="Website Domain" value={ccDomain} onChange={(e) => setCcDomain(e.target.value)} />
                <Input label="UPI VPA (Optional)" value={ccVpa} onChange={(e) => setCcVpa(e.target.value)} />
              </div>
              <Button onClick={runCrossCheck} variant="outline" className="w-full">Cross-Check Merchant Identity</Button>
              {ccRes && (
                <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Discrepancy Risk</span>
                    <Badge variant={ccRes.discrepancy_risk === 'LOW' ? 'success' : ccRes.discrepancy_risk === 'MEDIUM' ? 'warning' : 'error'}>
                      {String(ccRes.discrepancy_risk)}
                    </Badge>
                  </div>
                  {((ccRes.findings as string[]) || []).map((f, i) => (
                    <p key={i} className="text-slate-600 dark:text-zinc-300">• {f}</p>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary-500" /> Feature 107 · Authorised Transaction Pattern Explainer
              </h3>
              {!patternsData || !patternsData.has_sufficient_data ? (
                <p className="text-xs text-slate-500">Sign in or log authorised digital/cash spends to analyse recurring patterns and unusual spikes.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  <p className="text-slate-600 dark:text-zinc-300">{String(patternsData.summary)}</p>
                  {((patternsData.recurring_merchants as Record<string, unknown>[]) || []).map((r, i) => (
                    <div key={i} className="rounded-lg border border-slate-100 dark:border-zinc-800 p-2.5 flex justify-between">
                      <span><strong>{String(r.merchant)}</strong> ({String(r.occurrences)}x)</span>
                      <span className="tabular-nums">Avg {formatINR(Number(r.average_ticket_inr))}</span>
                    </div>
                  ))}
                  {((patternsData.unusual_changes as Record<string, unknown>[]) || []).map((u, i) => (
                    <p key={i} className="text-amber-600">⚠ {String(u.reason)}</p>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-primary-500" /> Feature 112 · Duplicate Charge Monitor
              </h3>
              {!dupData ? (
                <p className="text-xs text-slate-500">Sign in to scan authorised transactions for duplicate same-merchant debits within 48 hours.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span>Scanned {String(dupData.transactions_scanned)} transactions</span>
                    <Badge variant={dupData.status === 'CLEAN' ? 'success' : 'warning'}>{String(dupData.status)}</Badge>
                  </div>
                  {((dupData.flagged_pairs as Record<string, unknown>[]) || []).length === 0 ? (
                    <p className="text-emerald-600">No potential duplicate charges detected in your recent records.</p>
                  ) : (
                    ((dupData.flagged_pairs as Record<string, unknown>[]) || []).map((p, i) => (
                      <div key={i} className="rounded-lg border border-amber-200 dark:border-amber-900/40 p-2.5 space-y-1">
                        <p className="font-bold">{String(p.merchant)} — {formatINR(Number(p.amount_inr))} ({String(p.hours_apart)}h apart)</p>
                        <p className="text-slate-500">{String(p.recommended_action)}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: 106 Invoice Intelligence & 109 Unified Payment Records Vault */}
      {tab === 'vault' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary-500" /> Feature 106 · Invoice Intelligence
            </h2>
            <Input label="Merchant Name (Optional)" value={invMerchant} onChange={(e) => setInvMerchant(e.target.value)} />
            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-medium text-[rgb(var(--text-primary))]">Paste Invoice / Receipt Breakdown</label>
              <textarea
                rows={5}
                value={invRaw}
                onChange={(e) => setInvRaw(e.target.value)}
                className="w-full rounded-[12px] control-border bg-[rgb(var(--bg-surface))] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600 dark:focus:border-primary-500"
              />
            </div>
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-1">
              <Switch
                label="Archive parsed invoice directly into my Unified Records Vault"
                checked={invSave}
                onCheckedChange={setInvSave}
              />
            </div>
            <Button onClick={runInvoiceParse} className="w-full">Extract Items, Tax &amp; Payable Breakdown</Button>
            {invError && <p className="text-xs text-rose-500">{invError}</p>}
            {vaultStatus && <p className="text-xs text-emerald-600">{vaultStatus}</p>}
            {invRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-1.5">
                <p className="font-bold text-sm">{String(invRes.merchant_name)} · Computed {formatINR(Number(invRes.computed_payable_inr))}</p>
                {((invRes.itemised_explanation as string[]) || []).map((line, i) => (
                  <p key={i} className="text-slate-600 dark:text-zinc-300">• {line}</p>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Receipt className="w-4 h-4 text-primary-500" /> Feature 109 · Unified Payment Records Vault
              </h2>
              <Badge variant="neutral">{vaultItems.length} records</Badge>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap gap-2 items-center">
              <div className="flex-1 min-w-[160px]">
                <Input
                  placeholder="Search merchant, ref, tag…"
                  value={vaultSearch}
                  onChange={(e) => setVaultSearch(e.target.value)}
                  leftIcon={<Search className="w-4 h-4" />}
                />
              </div>
              <div className="w-40 shrink-0">
                <Select
                  aria-label="Filter vault record type"
                  value={vaultTypeFilter}
                  onChange={(e) => {
                    setVaultTypeFilter(e.target.value)
                    loadVault(vaultSearch, e.target.value)
                  }}
                >
                  <option value="">All Types</option>
                  <option value="INVOICE">Invoice</option>
                  <option value="RECEIPT">Receipt</option>
                  <option value="CONFIRMATION">Confirmation</option>
                  <option value="PROMO_EVIDENCE">Promo Evidence</option>
                </Select>
              </div>
              <Button variant="outline" onClick={() => loadVault()}>Filter</Button>
            </div>
            {vaultItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No vault records found (sign in or check search filters).</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800 max-h-96 overflow-y-auto">
                {vaultItems.map((item) => (
                  <div key={String(item.id)} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{String(item.merchant_name)}</span>
                        <Badge variant="info">{String(item.record_type)}</Badge>
                      </div>
                      <p className="text-slate-500">
                        {item.transaction_ref ? `Ref #${String(item.transaction_ref)} · ` : ''}
                        Total {formatINR(Number(item.total_amount))} · Tax {formatINR(Number(item.tax_amount))} · Saved {formatINR(Number(item.discount_amount))}
                      </p>
                      <p className="text-[11px] text-slate-400">{formatDate(String(item.recorded_at))}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => removeVaultItem(String(item.id))} leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}>
                      Delete
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 3: 110 QR Merchant Verify & 111 Payment Request Explainer */}
      {tab === 'qr_safety' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <QrCode className="w-4 h-4 text-primary-500" /> Feature 110 · QR Merchant Verification
            </h2>
            <Input label="UPI QR Payload String (`upi://pay?...`)" value={qrPayload} onChange={(e) => setQrPayload(e.target.value)} />
            <Button onClick={runQrVerify} className="w-full">Inspect QR Payee &amp; MCC</Button>
            {qrRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{String(qrRes.payee_name)} ({String(qrRes.vpa)})</span>
                  <Badge variant={String(qrRes.trust_classification).includes('VERIFIED') ? 'success' : 'warning'}>
                    {String(qrRes.trust_classification)}
                  </Badge>
                </div>
                <p><strong>MCC:</strong> {String(qrRes.mcc)} — {String(qrRes.mcc_description)}</p>
                <p><strong>RuPay Credit on UPI Eligible:</strong> {qrRes.rupay_credit_eligible ? 'Yes' : 'Likely Excluded'}</p>
                {((qrRes.warnings as string[]) || []).map((w, i) => (
                  <p key={i} className="text-amber-600 font-medium">⚠ {w}</p>
                ))}
                <p className="text-slate-500 pt-1">{String(qrRes.mandatory_rule)}</p>
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-primary-500" /> Feature 111 · Payment Request Explainer
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="Requester Name" value={reqName} onChange={(e) => setReqName(e.target.value)} />
              <Input label="Amount (₹)" type="number" value={reqAmt} onChange={(e) => setReqAmt(e.target.value)} />
            </div>
            <Select
              label="Request Type"
              value={reqType}
              onChange={(e) => setReqType(e.target.value as 'UPI_COLLECT' | 'AUTOPAY_MANDATE' | 'PAYMENT_LINK')}
            >
              <option value="UPI_COLLECT">UPI Collect Request</option>
              <option value="AUTOPAY_MANDATE">AutoPay Mandate Ask</option>
              <option value="PAYMENT_LINK">Payment Link</option>
            </Select>
            <Input label="Request Message / Note" value={reqNote} onChange={(e) => setReqNote(e.target.value)} />
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-1">
              <Switch
                label="Sender claims you will RECEIVE a refund or prize by approving"
                checked={reqClaimsSend}
                onCheckedChange={setReqClaimsSend}
              />
            </div>
            <Button onClick={runRequestExplain} variant="outline" className="w-full">Analyse Safety Before Approval</Button>
            {reqRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-2">
                <Badge variant={reqRes.risk_level === 'LOW' ? 'success' : 'error'}>RISK: {String(reqRes.risk_level)}</Badge>
                <p className="font-semibold">{String(reqRes.what_approval_does)}</p>
                {((reqRes.red_flags as string[]) || []).map((f, i) => (
                  <p key={i} className="text-rose-600 font-bold">⛔ {f}</p>
                ))}
                {((reqRes.pre_approval_checklist as string[]) || []).map((c, i) => (
                  <p key={i} className="text-slate-600 dark:text-zinc-300">✓ {c}</p>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 4: 113 Payment Network Health & 114 Settlement Reconciliation */}
      {tab === 'network_status' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-primary-500" /> Feature 113 · Payment Network Health Monitor
              </h2>
              {healthData && <Badge variant={healthData.degraded_count ? 'warning' : 'success'}>{String(healthData.overall_status)}</Badge>}
            </div>
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {((healthData?.providers as Record<string, unknown>[]) || []).map((p) => (
                <div key={String(p.id)} className="py-2.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{String(p.provider_name)}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 tabular-nums">{String(p.success_rate_pct)}% · {String(p.latency_ms)}ms</span>
                      <Badge variant={p.status === 'OPERATIONAL' ? 'success' : 'warning'}>{String(p.status)}</Badge>
                    </div>
                  </div>
                  {Boolean(p.incident_summary) && <p className="text-amber-600">{String(p.incident_summary)}</p>}
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold">Feature 114 · Payment Status &amp; Settlement Reconciliation</h2>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Rail"
                value={stRail}
                onChange={(e) => setStRail(e.target.value as 'UPI' | 'CARD' | 'NETBANKING')}
              >
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="NETBANKING">NetBanking</option>
              </Select>
              <Input label="Hours Since Debit" type="number" value={stHours} onChange={(e) => setStHours(e.target.value)} />
              <Input label="Amount (₹)" type="number" value={stAmt} onChange={(e) => setStAmt(e.target.value)} />
            </div>
            <div className="hairline-divider rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-0.5">
              <Switch label="Bank Account Debited" checked={stDebited} onCheckedChange={setStDebited} />
              <Switch label="Merchant Confirmed Order" checked={stMerchantConf} onCheckedChange={setStMerchantConf} />
            </div>
            <Button onClick={runReconcileStatus} className="w-full">Check RBI TAT &amp; Settlement State</Button>
            {stRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 text-xs space-y-1.5">
                <Badge variant={stRes.classification === 'SETTLED_MATCHED' ? 'success' : 'warning'}>{String(stRes.classification)}</Badge>
                <p className="font-medium">{String(stRes.explanation)}</p>
                <p className="text-slate-500"><strong>Next Step:</strong> {String(stRes.recommended_next_step)}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Tab 5: 115 Mandate Transparency Centre */}
      {tab === 'mandates' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <h2 className="text-base font-bold flex items-center gap-2">
              <Repeat className="w-4 h-4 text-primary-500" /> Feature 115 · Active Recurring Mandates
            </h2>
            {mandates.length === 0 ? (
              <p className="text-xs text-slate-500">Sign in to inspect your recurring UPI AutoPay, e-NACH &amp; Card SI mandates.</p>
            ) : (
              mandates.map((m) => (
                <div key={String(m.id)} className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm">{String(m.merchant_name)} · {formatINR(Number(m.amount_limit))} / {String(m.frequency)}</span>
                    <Badge variant={m.status === 'ACTIVE' ? 'success' : m.status === 'PAUSED' ? 'warning' : 'error'}>{String(m.status)}</Badge>
                  </div>
                  <p className="text-slate-500">{String(m.rail)} · Ref {String(m.mandate_ref)}</p>
                  <p className="text-slate-600 dark:text-zinc-300">{String(m.conditions)}</p>
                  <div className="bg-slate-50 dark:bg-zinc-950/60 p-2.5 rounded-lg space-y-0.5">
                    <p className="font-bold text-[11px] uppercase text-slate-500">Cancellation Procedure:</p>
                    {((m.cancellation_steps as string[]) || []).map((st, idx) => (
                      <p key={idx}>• {st}</p>
                    ))}
                  </div>
                  {m.status !== 'CANCELLED' && (
                    <div className="flex gap-2">
                      {m.status === 'ACTIVE' && (
                        <Button size="sm" variant="outline" onClick={() => toggleMandate(String(m.id), 'PAUSED')}>Pause</Button>
                      )}
                      {m.status === 'PAUSED' && (
                        <Button size="sm" variant="outline" onClick={() => toggleMandate(String(m.id), 'ACTIVE')}>Resume</Button>
                      )}
                      <Button size="sm" variant="destructive" onClick={() => toggleMandate(String(m.id), 'CANCELLED')}>Mark Cancelled</Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </Card>

          <Card className="space-y-4">
            <h3 className="text-base font-bold">Track New Recurring Mandate</h3>
            <Input label="Merchant / Biller" value={mandMerch} onChange={(e) => setMandMerch(e.target.value)} placeholder="e.g. Spotify India" />
            <Input label="Mandate Reference ID" value={mandRef} onChange={(e) => setMandRef(e.target.value)} placeholder="e.g. UPI-AUTOPAY-SPOT-991" />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Max Debit Cap (₹)" type="number" value={mandAmt} onChange={(e) => setMandAmt(e.target.value)} />
              <Select
                label="Mandate Rail"
                value={mandRail}
                onChange={(e) => setMandRail(e.target.value as 'UPI_AUTOPAY' | 'ENACH' | 'CARD_SI')}
              >
                <option value="UPI_AUTOPAY">UPI AutoPay</option>
                <option value="ENACH">e-NACH</option>
                <option value="CARD_SI">Card SI Hub</option>
              </Select>
            </div>
            <Button onClick={addMandate} className="w-full">Save Mandate Record</Button>
          </Card>
        </div>
      )}

      {/* Tab 6: 116 Payment Scam Education Centre */}
      {tab === 'scam_centre' && (
        <div className="space-y-4">
          {scams.map((sc) => {
            const sid = String(sc.id)
            const fb = quizFeedback[sid]
            return (
              <Card key={sid} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold">{String(sc.title)}</h2>
                  <Badge variant="error">{String(sc.risk_level)} · {String(sc.channel)}</Badge>
                </div>
                <div className="text-xs space-y-1">
                  {((sc.red_flags as string[]) || []).map((rf, i) => (
                    <p key={i} className="text-rose-600 font-medium">🚩 {rf}</p>
                  ))}
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3.5 space-y-2 text-xs">
                  <p className="font-bold">{String(sc.quiz_question)}</p>
                  <div className="space-y-1.5">
                    {((sc.options as string[]) || []).map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => answerScamQuiz(sid, idx)}
                        className="min-h-[44px] w-full text-left px-3.5 py-2.5 rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] hover:border-primary-500/60 hover:bg-primary-50/40 dark:hover:bg-primary-500/10 transition-colors focus-ring"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {fb && (
                    <div className="pt-2 flex items-start gap-2">
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${fb.is_correct ? 'text-emerald-500' : 'text-amber-500'}`} />
                      <p className={fb.is_correct ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                        {fb.is_correct ? 'Correct! ' : 'Watch out — '}
                        {String(fb.explanation)}
                      </p>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </AppShell>
  )
}
