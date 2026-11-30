'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Info,
  Languages,
  Search,
  Volume2,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SmartIcon } from '@/components/ui/SmartIcon'
import { educationApi, nextgenApi } from '@/lib/api/endpoints'
import { formatINR } from '@/lib/utils'

interface Article {
  id: string
  category: string
  title: string
  read_time: string
  summary: string
  key_takeaways: string[]
  source_name?: string
  source_url?: string
  published_at?: string
  last_updated?: string
  last_verified?: string
  assumptions?: string[]
  limitations?: string[]
}

const FALLBACK_ARTICLES: Article[] = [
  {
    id: 'upi-vs-cards',
    category: 'UPI & Debit',
    title: 'UPI vs Debit Card vs Credit Card: When Each Actually Wins',
    read_time: '4 min read',
    summary: 'Why UPI wins on zero-surcharge micro-spends while bank cards win on capped instant discounts.',
    key_takeaways: [
      'Zero MDR and instant settlement make UPI safest for everyday QRs under ₹500.',
      'Bank instant discounts during sales typically beat base card rewards.',
      'Never open a credit card if you risk carrying a revolving balance at 36–42% p.a.',
    ],
    source_name: 'RBI Zero-MDR & NPCI Framework',
    source_url: 'https://www.rbi.org.in/',
    published_at: '2026-01-15',
    last_updated: '2026-11-01',
    last_verified: '2026-11-30',
    limitations: ['Educational overview; merchant surcharges apply on specific utility/rent gateways.'],
  },
  {
    id: 'reward-points-truth',
    category: 'Reward Points',
    title: 'The Real Rupee Value of Reward Points (Why 1 Point ≠ ₹1)',
    read_time: '5 min read',
    summary: 'Point values vary from ₹0.20 statement credit to ₹0.50+ on travel portals.',
    key_takeaways: [
      'Factor in ₹99 + 18% GST redemption fees charged by many Indian banks.',
      'SmartCard applies a conservative realisability factor so you never overestimate paper rewards.',
    ],
    source_name: 'Indian Issuer Reward T&Cs',
    source_url: 'https://www.rbi.org.in/',
    published_at: '2026-01-20',
    last_updated: '2026-11-10',
    last_verified: '2026-11-30',
    limitations: ['85% realisable rate is an illustrative benchmark, not a universal issuer rule.'],
  },
]

const FALLBACK_GLOSSARY = [
  { term: 'MCC (Merchant Category Code)', category: 'Classification', definition: '4-digit code determining reward rates and exclusions (e.g., 5541 Fuel, 5411 Grocery).' },
  { term: 'Reducing Balance EMI', category: 'EMI', definition: 'Interest calculated monthly on remaining principal rather than original loan amount.' },
  { term: 'DPDP Act 2023', category: 'Privacy', definition: 'Indian data protection standard governing explicit consent, data access, and erasure.' },
]

export default function LearnPage() {
  const [tab, setTab] = useState<'guides' | 'student' | 'localise' | 'glossary'>('guides')
  const [articles, setArticles] = useState<Article[]>(FALLBACK_ARTICLES)
  const [glossary, setGlossary] = useState(FALLBACK_GLOSSARY)
  const [glossQuery, setGlossQuery] = useState('')
  const [pointsInput, setPointsInput] = useState(2500)
  const [pointVal, setPointVal] = useState(0.25)
  const [realisablePct, setRealisablePct] = useState<85 | 100 | 70>(85)
  const [deductRedemptionFee, setDeductRedemptionFee] = useState(false)

  // 123: Student Mode
  const [studentBudget, setStudentBudget] = useState('8000')
  const [studentData, setStudentData] = useState<Record<string, unknown> | null>(null)

  // 126 & 128: Language Localiser + Audio Speak
  const [lang, setLang] = useState('en')
  const [locData, setLocData] = useState<Record<string, unknown> | null>(null)

  useEffect(() => {
    educationApi
      .guides()
      .then((res) => {
        if (res.articles?.length) setArticles(res.articles as unknown as Article[])
      })
      .catch(() => {})

    nextgenApi
      .glossary()
      .then((res) => {
        if ((res.items as typeof FALLBACK_GLOSSARY)?.length) {
          setGlossary(res.items as typeof FALLBACK_GLOSSARY)
        }
      })
      .catch(() => {})

    nextgenApi.studentMode(8000).then(setStudentData).catch(() => {})
    nextgenApi.localizeTerms('en').then(setLocData).catch(() => {})
  }, [])

  const updateStudent = async () => {
    try {
      setStudentData(await nextgenApi.studentMode(Number(studentBudget) || 5000))
    } catch {
      // keep existing
    }
  }

  const switchLang = async (code: string) => {
    setLang(code)
    try {
      setLocData(await nextgenApi.localizeTerms(code))
    } catch {
      // ignore
    }
  }

  const searchGlossary = async (q: string) => {
    setGlossQuery(q)
    try {
      const res = await nextgenApi.glossary(q)
      setGlossary((res.items as typeof FALLBACK_GLOSSARY) || [])
    } catch {
      setGlossary(
        FALLBACK_GLOSSARY.filter(
          (g) => g.term.toLowerCase().includes(q.toLowerCase()) || g.definition.toLowerCase().includes(q.toLowerCase())
        )
      )
    }
  }

  const speakText = (text: string, languageCode = 'en') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = languageCode === 'hi' ? 'hi-IN' : languageCode === 'ta' ? 'ta-IN' : languageCode === 'te' ? 'te-IN' : 'en-IN'
    window.speechSynthesis.speak(u)
  }

  const calc = useMemo(() => {
    const pts = Math.max(0, pointsInput)
    const rate = Math.max(0, pointVal)
    const nominal = Math.round(pts * rate * 100) / 100
    const beforeFee = Math.round(nominal * (realisablePct / 100) * 100) / 100
    const feeWithGst = deductRedemptionFee ? 116.82 : 0 // ₹99 + 18% GST
    const realisable = Math.round((beforeFee - feeWithGst) * 100) / 100
    return { nominal, beforeFee, feeWithGst, realisable }
  }, [pointsInput, pointVal, realisablePct, deductRedemptionFee])

  return (
    <AppShell
      title="Financial Knowledge, Student Safe Mode & Multi-Language Studio"
      subtitle="Guides, Student Safe Mode budget planner, Indian-language financial localiser, searchable glossary & audio narration (Features 123, 126–128)."
    >
      <div className="rounded-[16px] hairline-border bg-primary-50/50 dark:bg-primary-500/10 p-4 text-xs text-primary-700 dark:text-primary-300 flex items-start gap-2.5">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Educational content only — SmartCard AI never provides misleading credit-score promises or upsells debt to students/minors. Figures and realisability haircuts illustrate common Indian issuer conventions and vary by bank programme.
        </span>
      </div>

      <div className="overflow-x-auto no-scrollbar pb-1">
        <SegmentedControl
          layoutId="learn-tabs"
          ariaLabel="Financial education modes"
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'guides', label: 'Guides & Reward Calculator' },
            { value: 'student', label: '123 · Student-Friendly Mode' },
            { value: 'localise', label: '126 & 128 · Indian Languages & Voice' },
            { value: 'glossary', label: '127 · Financial Glossary' },
          ]}
        />
      </div>

      {tab === 'guides' && (
        <div className="grid lg:grid-cols-12 gap-6 lg:items-start">
          {/* Sticky Desktop / Stacked Mobile Reward Point Value Calculator */}
          <div className="lg:col-span-4 lg:order-2 lg:sticky lg:top-20 space-y-4">
            <Card variant="elevated" className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <SmartIcon icon={Calculator} enclosed tone="primary" />
                  <span>Reward Point Value Calculator</span>
                </h3>
                <p className="text-[11px] text-[rgb(var(--text-secondary))]">
                  Compare nominal headline points against conservative realisable value and typical redemption fees.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                <Input
                  label="Reward Points"
                  type="number"
                  min="0"
                  value={pointsInput}
                  onChange={(e) => setPointsInput(Number(e.target.value) || 0)}
                />
                <Input
                  label="Conversion Rate (₹ per point)"
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={pointVal}
                  onChange={(e) => setPointVal(Number(e.target.value) || 0)}
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[rgb(var(--text-primary))]">
                  Realisability Benchmark Preset
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { pct: 85 as const, label: '85% Default' },
                    { pct: 100 as const, label: '100% Travel' },
                    { pct: 70 as const, label: '70% Cash' },
                  ]).map((opt) => (
                    <button
                      key={opt.pct}
                      type="button"
                      onClick={() => setRealisablePct(opt.pct)}
                      className={`min-h-[34px] rounded-[10px] text-[11px] font-semibold px-2 transition-colors focus-ring cursor-pointer ${
                        realisablePct === opt.pct
                          ? 'bg-primary-600 text-white shadow-card'
                          : 'hairline-border bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[rgb(var(--text-secondary))] cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductRedemptionFee}
                  onChange={(e) => setDeductRedemptionFee(e.target.checked)}
                  className="mt-0.5 shrink-0"
                />
                <span>Deduct typical bank redemption fee (₹99 + 18% GST = ₹116.82)</span>
              </label>

              <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3.5 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-[rgb(var(--text-secondary))]">Nominal Value ({pointsInput.toLocaleString()} × ₹{pointVal}):</span>
                  <span className="font-semibold tabular-nums shrink-0">{formatINR(calc.nominal)}</span>
                </div>
                {deductRedemptionFee && (
                  <div className="flex justify-between gap-2 text-amber-700 dark:text-amber-300">
                    <span>Redemption Fee (₹99 + 18% GST):</span>
                    <span className="font-medium tabular-nums shrink-0">-{formatINR(calc.feeWithGst)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 pt-1.5 border-t border-[rgb(var(--separator)/var(--separator-alpha))]">
                  <span className="text-[rgb(var(--text-secondary))]">Conservative Realisable ({realisablePct}%):</span>
                  <span className={`font-bold tabular-nums shrink-0 ${calc.realisable >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-danger-600 dark:text-red-400'}`}>
                    {formatINR(calc.realisable)}
                  </span>
                </div>
              </div>

              <div className="rounded-[12px] bg-primary-500/8 border border-primary-500/15 p-3 text-[11px] text-[rgb(var(--text-secondary))] space-y-1">
                <p className="font-semibold text-[rgb(var(--text-primary))]">Methodology &amp; Assumptions</p>
                <p>
                  {realisablePct}% is SmartCard’s conservative default factor—not a universal issuer rule. Airline/hotel transfers may exceed 100% value, while small redemptions lose value to ₹99+GST fees and expiry.
                </p>
              </div>
            </Card>
          </div>

          {/* 6 Educational Articles with Verified Sources, Dates, Assumptions & Limitations */}
          <div className="lg:col-span-8 lg:order-1 space-y-4">
            {articles.map((art) => (
              <Card key={art.id} className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="primary">{art.category}</Badge>
                    {art.last_verified && (
                      <Badge variant="success">Verified {art.last_verified}</Badge>
                    )}
                  </div>
                  <span className="text-xs text-[rgb(var(--text-secondary))] inline-flex items-center gap-1">
                    <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                    {art.read_time}
                    {art.last_updated ? ` · Updated ${art.last_updated}` : ''}
                  </span>
                </div>

                <h2 className="text-lg font-bold flex items-start gap-2.5 leading-snug">
                  <SmartIcon icon={BookOpen} enclosed tone="primary" className="mt-0.5" />
                  <span className="min-w-0">{art.title}</span>
                </h2>
                <p className="text-sm text-[rgb(var(--text-secondary))]">{art.summary}</p>

                <ul className="space-y-1.5 pt-2.5 border-t border-[rgb(var(--separator)/var(--separator-alpha))] text-xs text-[rgb(var(--text-secondary))]">
                  {art.key_takeaways.map((kt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{kt}</span>
                    </li>
                  ))}
                </ul>

                {(art.source_url || (art.limitations && art.limitations.length > 0)) && (
                  <div className="rounded-[12px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3 text-[11px] text-[rgb(var(--text-secondary))] space-y-1.5">
                    {art.source_url && (
                      <p className="flex items-center gap-1.5 flex-wrap">
                        <strong className="text-[rgb(var(--text-primary))]">Reference Source:</strong>
                        <a
                          href={art.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1 font-medium"
                        >
                          {art.source_name || art.source_url}
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                        {art.published_at && <span>· Published {art.published_at}</span>}
                      </p>
                    )}
                    {art.assumptions?.map((a, idx) => (
                      <p key={`a-${idx}`}><strong>Assumption:</strong> {a}</p>
                    ))}
                    {art.limitations?.map((l, idx) => (
                      <p key={`l-${idx}`}><strong>Limitation:</strong> {l}</p>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'student' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-start gap-2.5 leading-snug">
              <SmartIcon icon={GraduationCap} enclosed tone="primary" className="mt-0.5" />
              <span className="min-w-0">Feature 123 · Student Safe Budget &amp; Zero-Debt Mode</span>
            </h2>
            <p className="text-xs text-[rgb(var(--text-secondary))]">
              Built for college students &amp; first-time earners: focuses on UPI Lite, savings debit cards, avoiding BNPL traps &amp; delivery fee bloat.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
              <div className="flex-1 min-w-0">
                <Input label="Monthly Pocket Money / Stipend (₹)" type="number" value={studentBudget} onChange={(e) => setStudentBudget(e.target.value)} />
              </div>
              <Button onClick={updateStudent} className="w-full sm:w-auto shrink-0">Calculate Safe Split</Button>
            </div>
            {studentData && (
              <div className="rounded-xl bg-[rgb(var(--bg-surface-sub))] hairline-border p-4 text-xs space-y-2">
                <Badge variant="success">{String(studentData.mode)}</Badge>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums pt-1">
                  <div>
                    <p className="text-[rgb(var(--text-secondary))]">Essentials (55%)</p>
                    <p className="font-bold">{formatINR(Number((studentData.suggested_55_25_20_split as Record<string, unknown>)?.essentials_hostel_food_transit_inr))}</p>
                  </div>
                  <div>
                    <p className="text-[rgb(var(--text-secondary))]">Campus Wants (25%)</p>
                    <p className="font-bold">{formatINR(Number((studentData.suggested_55_25_20_split as Record<string, unknown>)?.discretionary_books_outings_inr))}</p>
                  </div>
                  <div>
                    <p className="text-[rgb(var(--text-secondary))]">Savings (20%)</p>
                    <p className="font-bold text-emerald-600">{formatINR(Number((studentData.suggested_55_25_20_split as Record<string, unknown>)?.emergency_savings_reserve_inr))}</p>
                  </div>
                </div>
                <p className="text-amber-700 dark:text-amber-300 pt-1">{String(studentData.restricted_products_notice)}</p>
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <h3 className="text-base font-bold">Student Smart Payment Playbook</h3>
            {((studentData?.smart_zero_debt_habits as string[]) || []).map((h, i) => (
              <p key={i} className="text-xs text-[rgb(var(--text-secondary))] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{h}</span>
              </p>
            ))}
          </Card>
        </div>
      )}

      {tab === 'localise' && locData && (
        <div className="space-y-5">
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-headline flex items-start gap-2.5 leading-snug">
              <SmartIcon icon={Languages} enclosed tone="primary" className="mt-0.5" />
              <span className="min-w-0">Feature 126 · Indian Financial Language Localiser &amp; Voice Guide</span>
            </h2>
            {((locData.available_languages as { code: string; name: string }[]) || []).length > 0 && (
              <div className="overflow-x-auto no-scrollbar max-w-full">
                <SegmentedControl
                  layoutId="learn-lang-picker"
                  ariaLabel="Select financial language"
                  size="sm"
                  value={lang}
                  onChange={switchLang}
                  options={((locData.available_languages as { code: string; name: string }[]) || []).map((l) => ({
                    value: l.code,
                    label: l.name,
                  }))}
                />
              </div>
            )}
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            {((locData.items as { term: string; local_title: string; explanation: string; example: string }[]) || []).map((it, idx) => (
              <Card key={idx} className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-bold">{it.local_title}</h3>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => speakText(`${it.local_title}. ${it.explanation}. ${it.example}`, lang)}
                    leftIcon={<Volume2 className="w-3.5 h-3.5" />}
                  >
                    Listen
                  </Button>
                </div>
                <p className="text-xs text-[rgb(var(--text-secondary))]">{it.explanation}</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Example: {it.example}</p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'glossary' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">Feature 127 · Searchable Personal Financial Glossary</h2>
            <div className="w-full sm:w-72">
              <Input
                placeholder="Search MCC, DCC, Tokenisation, T+1…"
                value={glossQuery}
                onChange={(e) => searchGlossary(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {glossary.map((g, i) => (
              <div key={i} className="rounded-xl hairline-border bg-[rgb(var(--bg-surface-sub))] p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-sm text-primary-600 dark:text-primary-400">{g.term}</span>
                  {'category' in g && <Badge variant="neutral">{String((g as Record<string, unknown>).category)}</Badge>}
                </div>
                <p className="text-[rgb(var(--text-secondary))]">{g.definition}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </AppShell>
  )
}
