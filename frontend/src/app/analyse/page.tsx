'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  Bot,
  Calculator,
  ExternalLink,
  Search,
  Send,
  Sparkles,
  Tag,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { RecommendationCard } from '@/components/ui/RecommendationCard'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { assistantApi } from '@/lib/api/endpoints'
import { useRecommendationStore } from '@/lib/stores/recommendationStore'
import type { RecommendationResult } from '@/lib/types'
import { formatINR } from '@/lib/utils'

const MERCHANTS = ['Amazon India', 'Flipkart', 'Swiggy', 'Zomato', 'MakeMyTrip', 'BigBasket', 'Blinkit', 'BookMyShow', 'Croma', 'IndianOil']
const CATEGORIES = ['ELECTRONICS', 'ECOMMERCE', 'FOOD', 'GROCERIES', 'TRAVEL', 'FASHION', 'ENTERTAINMENT', 'FUEL', 'UTILITIES']

interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
  recs?: RecommendationResult[]
}

export default function AnalysePage() {
  const { currentResult: storedResult, isLoading, runQuery, clear, error } = useRecommendationStore()
  const [submitted, setSubmitted] = useState(false)
  const currentResult = submitted ? storedResult : null
  const [mode, setMode] = useState<'form' | 'chat'>('form')

  const [amount, setAmount] = useState('25000')
  const [merchantName, setMerchantName] = useState('Amazon India')
  const [category, setCategory] = useState('ELECTRONICS')
  const [couponCode, setCouponCode] = useState('')
  const [productUrl, setProductUrl] = useState('')

  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [publicLookup, setPublicLookup] = useState(false)
  const [connectedAI, setConnectedAI] = useState(false)
  const [capabilities, setCapabilities] = useState<Awaited<ReturnType<typeof assistantApi.capabilities>> | null>(null)
  useEffect(() => {
    if (mode !== 'chat') return
    let active = true
    assistantApi.capabilities().then(result => {
      if (!active) return
      setCapabilities(result)
      if (!result.connected_ai_configured) setConnectedAI(false)
    }).catch(() => {
      if (!active) return
      setCapabilities(null)
      setConnectedAI(false)
    })
    return () => { active = false }
  }, [mode])
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content:
        'Hi! Ask me how to pay for any purchase—e.g. "Which card should I use for ₹25,000 on Amazon?" or "Is UPI better than my debit card for ₹1,500 groceries?". Every number comes straight from our deterministic engine.',
    },
  ])

  const handleAnalyse = async (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(amount)
    if (!num || num <= 0) return
    setSubmitted(true)
    await runQuery({
      amount: num,
      merchant_name: merchantName || undefined,
      category: category || undefined,
      coupon_code: couponCode || undefined,
      product_url: productUrl || undefined,
    })
  }

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return
    const text = chatInput.trim()
    setChatInput('')
    const updated: ChatMsg[] = [...messages, { role: 'user', content: text }]
    setMessages(updated)
    setChatLoading(true)

    try {
      const resp = await assistantApi.chat(
        text,
        messages.slice(-8).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })),
        publicLookup,
        connectedAI && !!capabilities?.connected_ai_configured
      )
      setMessages([
        ...updated,
        { role: 'assistant', content: resp.reply, recs: resp.recommendations || undefined },
      ])
    } catch {
      setMessages([...updated, {
        role: 'assistant',
        content: 'The payment assistant is unavailable. Please check your connection and sign-in, then try again.',
      }])
    } finally {
      setChatLoading(false)
    }
  }

  return (
    <AppShell
      title="Smart Payment Assistant"
      subtitle="Compare every eligible card, UPI rail, wallet & offer in real net rupees"
    >
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
        aria-labelledby="analyse-hero-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="space-y-5 text-center sm:text-left max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
              Smart Payment Assistant
            </p>
            <h1
              id="analyse-hero-heading"
              className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
            >
              Real net rupees, not headlines
            </h1>
            <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/75">
              Compare every eligible card, UPI rail, wallet &amp; offer in real net rupees saved.
            </p>
          </div>
        </div>
      </section>

      {/* Band 2 · #f5f5f7 studio light gray mode & status band */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-12 sm:py-16"
        aria-label="Analysis mode and status"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-5">
          <SegmentedControl
            layoutId="analyse-mode"
            size="sm"
            value={mode}
            onChange={setMode}
            ariaLabel="Analysis mode"
            options={[
              { value: 'form', label: 'Form', icon: <Calculator className="w-3.5 h-3.5" aria-hidden="true" /> },
              { value: 'chat', label: 'Assistant', icon: <Bot className="w-3.5 h-3.5" aria-hidden="true" /> },
            ]}
          />
        </div>
      </section>

      {/* Band 3 · #ffffff pure white content */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-16 sm:py-24"
        aria-label="Purchase analysis form and results"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          {mode === 'form' ? (
            <div className="grid lg:grid-cols-12 gap-6">
              <Card
                className="lg:col-span-5 rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 h-fit space-y-5"
              >
                <div>
                  <h2 className="text-headline text-[#1d1d1f]">Purchase Details</h2>
                  <p className="text-[12px] font-medium text-[#333333] mt-0.5">
                    Enter what you are about to spend
                  </p>
                </div>

                <form onChangeCapture={() => { clear(); setSubmitted(false) }} onSubmit={handleAnalyse} className="space-y-4">
                  <Input
                    label="Purchase Amount (₹)"
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    leftIcon={<span className="font-semibold text-[#7a7a7a]">₹</span>}
                  />

                  <div className="w-full space-y-1.5">
                    <label htmlFor="merchant-input" className="block text-xs sm:text-sm font-medium text-[#1d1d1f]">
                      Merchant or Platform
                    </label>
                    <div className="relative flex items-center">
                      <Search className="w-4 h-4 absolute left-3.5 text-[#7a7a7a] pointer-events-none" aria-hidden="true" />
                      <input
                        id="merchant-input"
                        list="smartcard-merchants"
                        value={merchantName}
                        onChange={(e) => setMerchantName(e.target.value)}
                        placeholder="Amazon India, Swiggy, MakeMyTrip..."
                        className="w-full min-h-[44px] rounded-full border border-[#e0e0e0] bg-white pl-10 pr-3.5 text-sm text-[#1d1d1f] focus-ring"
                      />
                      <datalist id="smartcard-merchants">
                        {MERCHANTS.map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>

                  <Input
                    label="Promo / Coupon Code (Optional)"
                    placeholder="e.g. SMART500 or RUPAY125"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    leftIcon={<Tag className="w-4 h-4" aria-hidden="true" />}
                  />

                  <Input
                    label="Product URL (Optional)"
                    placeholder="https://www.amazon.in/..."
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                  />

                  <Button
                    type="submit"
                    size="lg"
                    isLoading={isLoading}
                    className="w-full min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
                    leftIcon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
                  >
                    Find Best Payment Option
                  </Button>
                </form>
              </Card>

              <div className="lg:col-span-7 space-y-4">
                {isLoading && <LoadingSkeleton rows={3} />}

                {submitted && error && (
                  <Card role="alert" className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8">
                    {error}
                  </Card>
                )}
                {!isLoading && !currentResult && !(submitted && error) && (
                  <Card className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-5">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-[14px] bg-[#0071e3]/12 flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5 text-[#0071e3]" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <h2 className="text-headline text-[#1d1d1f]">Ready to Optimise Your Checkout</h2>
                        <p className="text-[12px] text-[#333333] leading-relaxed">
                          Submit a purchase amount and merchant to rank every eligible card, UPI rail, and wallet by real net rupees saved.
                        </p>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 text-[12px]">
                      <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3 space-y-1">
                        <p className="font-semibold text-[#1d1d1f]">Cap &amp; Exclusion Audit</p>
                        <p className="text-[11px] text-[#7a7a7a]">Enforces minimum spends, per-order caps &amp; merchant MCC exclusions.</p>
                      </div>
                      <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3 space-y-1">
                        <p className="font-semibold text-[#1d1d1f]">Fees + 18% GST</p>
                        <p className="text-[11px] text-[#7a7a7a]">Deducts surcharges, forex markups &amp; GST from headline discounts.</p>
                      </div>
                      <div className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-3 space-y-1">
                        <p className="font-semibold text-[#1d1d1f]">Realisable Value</p>
                        <p className="text-[11px] text-[#7a7a7a]">Values points conservatively so instant savings beat inflated claims.</p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-1 border-t border-[#e0e0e0]/80">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#7a7a7a]">
                        Try a Quick Scenario
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { label: 'Amazon ₹25,000 Electronics', amount: '25000', merchant: 'Amazon India', cat: 'ELECTRONICS' },
                          { label: 'Swiggy ₹1,200 Food', amount: '1200', merchant: 'Swiggy', cat: 'FOOD' },
                          { label: 'MakeMyTrip ₹18,000 Travel', amount: '18000', merchant: 'MakeMyTrip', cat: 'TRAVEL' },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setAmount(preset.amount)
                              setMerchantName(preset.merchant)
                              setCategory(preset.cat)
                              setSubmitted(true)
                              void runQuery({
                                amount: Number(preset.amount),
                                merchant_name: preset.merchant,
                                category: preset.cat,
                              })
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-full border border-[#e0e0e0] bg-[#fafafc] hover:bg-[#eef4ff] text-[12px] font-medium text-[#1d1d1f] transition-colors focus-ring cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </Card>
                )}

                {!isLoading && currentResult && (
                  <>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h2 className="text-headline text-[#1d1d1f]">
                          Ranked Payment Options ({currentResult.recommendations.length})
                        </h2>
                        <p className="text-[12px] text-[#333333]">
                          For {formatINR(currentResult.amount)} at {currentResult.merchant_name || 'General Merchant'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap">
                        {currentResult.is_minor_safe_mode && (
                          <Badge variant="warning">Credit Cards Excluded (Under-18 Safe Mode)</Badge>
                        )}
                        {currentResult.query_id && (
                          <>
                            <Link
                              href={`/analyse/${currentResult.query_id}`}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0066cc] hover:underline"
                            >
                              Full Audit Trail <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </Link>
                            <Link
                              href={`/trust?tab=proof&query_id=${currentResult.query_id}`}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#15803d] hover:underline"
                            >
                              Savings Proof Report <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </Link>
                          </>
                        )}
                        <Link
                          href="/checkout-lab"
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#333333] hover:underline"
                        >
                          Stack / FX Lab
                        </Link>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {currentResult.recommendations.map((rec) => (
                        <RecommendationCard
                          key={rec.id}
                          rec={rec}
                          purchaseAmount={Number(currentResult.amount)}
                        />
                      ))}
                    </div>

                    {currentResult.excluded_offers.length > 0 && (
                      <Card variant="bordered" className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-2">
                        <p className="text-[12px] font-semibold flex items-center gap-1.5 text-[#b45309]">
                          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          Offers Excluded Due to Eligibility Conditions ({currentResult.excluded_offers.length})
                        </p>
                        <ul className="text-[12px] text-[#333333] space-y-1">
                          {currentResult.excluded_offers.map((ex) => (
                            <li key={ex.offer_id}>
                              <span className="font-medium text-[#1d1d1f]">{ex.offer_title}:</span> {ex.reason}
                            </li>
                          ))}
                        </ul>
                      </Card>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            /* Chat mode - conversational assistant */
            <Card
              className="max-w-3xl mx-auto rounded-[18px] border border-[#e0e0e0] bg-white flex flex-col h-[72vh] overflow-hidden p-0"
            >
              <div className="p-4 border-b border-[#e0e0e0]/80 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-[11px] bg-[#0071e3] text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1d1d1f]">Conversational Payment Assistant</p>
                    <p className="text-[11px] text-[#7a7a7a]">
                      Deterministic numbers · Never fabricates financial figures
                    </p>
                  </div>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    '₹25,000 on Amazon',
                    'Is UPI better than debit?',
                    '₹30,000 laptop EMI worth it?',
                    'Best phone under ₹25,000?',
                    'Explain cloud computing',
                    'Tell me about yourself',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setChatInput(prompt)}
                      className="min-h-[32px] text-[11px] font-medium px-3 rounded-full border border-[#e0e0e0] bg-[#fafafc] text-[#1d1d1f] hover:bg-[#eef4ff] transition-colors focus-ring cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-4 py-2 text-[12px] border-b border-[#e0e0e0]/80 flex flex-wrap gap-3 items-center">
                <label className="inline-flex gap-2 items-center">
                  <input type="checkbox" checked={publicLookup} onChange={e => setPublicLookup(e.target.checked)} />
                  Public knowledge &amp; shopping lookup
                </label>
                <label className="inline-flex gap-2 items-center">
                  <input type="checkbox" checked={connectedAI && !!capabilities?.connected_ai_configured} disabled={!capabilities?.connected_ai_configured} onChange={e => setConnectedAI(e.target.checked)} />
                  Connected AI {capabilities?.connected_ai_configured ? "(configured)" : "(unavailable)"}
                </label>
                <span className="text-[#7a7a7a]">Shopping search: {capabilities?.shopping_search_configured ? "configured (not live-verified)" : capabilities ? "not configured" : "status unavailable"}</span>
                <p className="w-full text-[#7a7a7a]">
                  Optional external services receive only a public question, not wallet records or chat history. Never enter private account details. AI use may count toward provider limits.
                </p>
              </div>
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-[18px] px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${msg.role === 'user' ? 'bg-[#0071e3] text-white rounded-br-md' : 'rounded-bl-md border border-[#e0e0e0] bg-[#fafafc] text-[#1d1d1f]'}`}
                    >
                      {msg.content}
                    </div>
                    {msg.recs && msg.recs[0] && (
                      <div className="mt-3 w-full">
                        <RecommendationCard
                          rec={msg.recs[0]}
                          purchaseAmount={Number(msg.recs[0].final_payable_amount) + Number(msg.recs[0].instant_discount)}
                        />
                      </div>
                    )}
                  </div>
                ))}
                {chatLoading && <LoadingSkeleton rows={1} />}
              </div>

              <form
                onSubmit={handleChat}
                className="p-3.5 sm:p-4 border-t border-[#e0e0e0]/80 flex items-center gap-2.5"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask e.g. 'Which card for ₹12,000 flight on MakeMyTrip?'"
                  className="flex-1 min-h-[44px] rounded-full border border-[#e0e0e0] bg-white px-4 text-sm focus-ring"
                />
                <Button type="submit" isLoading={chatLoading} leftIcon={<Send className="w-4 h-4" aria-hidden="true" />}>
                  Send
                </Button>
              </form>
            </Card>
          )}
        </div>
      </section>
    </AppShell>
  )
}
