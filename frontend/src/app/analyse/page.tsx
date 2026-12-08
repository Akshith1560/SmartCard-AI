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
import { EmptyState, LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { assistantApi } from '@/lib/api/endpoints'
import { AssistantMessage } from '@/components/ui/AssistantMessage'
import { useRecommendationStore } from '@/lib/stores/recommendationStore'
import type { RecommendationResult } from '@/lib/types'
import { formatINR } from '@/lib/utils'

const MERCHANTS = ['Amazon India', 'Flipkart', 'Swiggy', 'Zomato', 'MakeMyTrip', 'BigBasket', 'Blinkit', 'BookMyShow', 'Croma', 'IndianOil']
const CATEGORIES = ['ELECTRONICS', 'ECOMMERCE', 'FOOD', 'GROCERIES', 'TRAVEL', 'FASHION', 'ENTERTAINMENT', 'FUEL', 'UTILITIES']

interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
  recs?: RecommendationResult[]
  knowledge?: { mode: string; retrieved_at: string; sources: { title: string; url: string; kind: string; verified_at?: string | null; retrieved_at?: string | null }[] }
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
        'Ask about a purchase, follow up with another merchant, or explore financial concepts. Enable public knowledge lookup for broader educational topics. Payment calculations stay deterministic.',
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
    if (!chatInput.trim() || chatLoading) return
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
        { role: 'assistant', content: resp.reply, recs: resp.recommendations || undefined, knowledge: resp.knowledge },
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
      actions={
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
      }
    >
      {mode === 'form' ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5 h-fit space-y-5">
            <div>
              <h2 className="text-headline">Purchase Details</h2>
              <p className="text-caption text-[rgb(var(--text-secondary))] mt-0.5">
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
                leftIcon={<span className="font-semibold text-[rgb(var(--text-secondary))]">₹</span>}
              />

              <div className="w-full space-y-1.5">
                <label htmlFor="merchant-input" className="block text-xs sm:text-sm font-medium text-[rgb(var(--text-primary))]">
                  Merchant or Platform
                </label>
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 absolute left-3.5 text-[rgb(var(--text-tertiary))] pointer-events-none" aria-hidden="true" />
                  <input
                    id="merchant-input"
                    list="smartcard-merchants"
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="Amazon India, Swiggy, MakeMyTrip..."
                    className="w-full min-h-[44px] rounded-[12px] control-border bg-[rgb(var(--bg-surface))] pl-10 pr-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600 dark:focus:border-primary-500"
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
                className="w-full"
                leftIcon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
              >
                Find Best Payment Option
              </Button>
            </form>
          </Card>

          <div className="lg:col-span-7 space-y-4">
            {isLoading && <LoadingSkeleton rows={3} />}

            {submitted && error && <Card role="alert">{error}</Card>}
            {!isLoading && !currentResult && !(submitted && error) && (
              <EmptyState
                title="Ready to Optimise"
                description="Submit a purchase amount and merchant to rank every payment method by real net savings after caps, fees, GST, and point realisability."
                icon={<Sparkles className="w-6 h-6 text-primary-600 dark:text-primary-400" />}
              />
            )}

            {!isLoading && currentResult && (
              <>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="text-headline">
                      Ranked Payment Options ({currentResult.recommendations.length})
                    </h2>
                    <p className="text-caption text-[rgb(var(--text-secondary))]">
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
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                        >
                          Full Audit Trail <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </Link>
                        <Link
                          href={`/trust?tab=proof&query_id=${currentResult.query_id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-accent-700 dark:text-accent-400 hover:underline"
                        >
                          Savings Proof Report <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      </>
                    )}
                    <Link
                      href="/checkout-lab"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[rgb(var(--text-secondary))] hover:underline"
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
                  <Card variant="bordered" className="space-y-2">
                    <p className="text-xs font-semibold flex items-center gap-1.5 text-warning-700 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Offers Excluded Due to Eligibility Conditions ({currentResult.excluded_offers.length})
                    </p>
                    <ul className="text-xs text-[rgb(var(--text-secondary))] space-y-1">
                      {currentResult.excluded_offers.map((ex) => (
                        <li key={ex.offer_id}>
                          <span className="font-medium text-[rgb(var(--text-primary))]">{ex.offer_title}:</span> {ex.reason}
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
        /* Apple Messages-Inspired Conversational Assistant */
        <Card className="max-w-3xl mx-auto flex flex-col h-[72vh] p-0 overflow-hidden">
          <div className="p-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[11px] gradient-primary text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold">Conversational Payment Assistant</p>
                <p className="text-[11px] text-[rgb(var(--text-secondary))]">
                  Fresh catalog reads · Context-aware · Source-labelled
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
                  className="min-h-[32px] text-[11px] font-medium px-3 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.14] transition-colors focus-ring"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="px-4 py-2 text-xs border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap gap-3 items-center">
            <label className="inline-flex gap-2 items-center"><input type="checkbox" checked={publicLookup} onChange={e => setPublicLookup(e.target.checked)} /> Public knowledge &amp; shopping lookup</label>
            <label className="inline-flex gap-2 items-center"><input type="checkbox" checked={connectedAI && !!capabilities?.connected_ai_configured} disabled={!capabilities?.connected_ai_configured} onChange={e => setConnectedAI(e.target.checked)} /> Connected AI {capabilities?.connected_ai_configured ? "(configured)" : "(unavailable)"}</label>
            <span className="text-[rgb(var(--text-secondary))]">Shopping search: {capabilities?.shopping_search_configured ? "configured (not live-verified)" : capabilities ? "not configured" : "status unavailable"}</span>
            <p className="w-full text-[rgb(var(--text-secondary))]">Optional external services receive only a public question, not wallet records or chat history. Never enter private account details. AI use may count toward provider limits.</p>
          </div>
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-[18px] px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-primary-600 dark:bg-primary-500 text-white rounded-br-md'
                      : 'bg-[rgb(var(--bg-surface-sub))] hairline-border text-[rgb(var(--text-primary))] rounded-bl-md'
                  }`}
                >
                  {msg.role === 'assistant' ? <AssistantMessage content={msg.content} /> : msg.content}
                </div>
                {msg.knowledge && (
                  <div className="mt-2 max-w-[85%] space-y-1 text-xs text-[rgb(var(--text-secondary))]">
                    <p>{msg.knowledge.mode.replace(/_/g, ' ')} · {new Date(msg.knowledge.retrieved_at).toLocaleTimeString()}</p>
                    {msg.knowledge.sources.map((source, index) => (
                      <p key={index} className="break-words"><a href={source.url} target="_blank" rel="noopener noreferrer" className="underline">{source.title}</a>{source.verified_at ? ' · catalog verification ' + source.verified_at.slice(0, 10) : source.retrieved_at ? ' · retrieved ' + new Date(source.retrieved_at).toLocaleTimeString() : ''}</p>
                    ))}
                  </div>
                )}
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
            className="p-3.5 sm:p-4 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2.5"
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={2000}
              placeholder="Ask a purchase, follow-up or public knowledge question…"
              className="flex-1 min-h-[44px] rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600"
            />
            <Button type="submit" isLoading={chatLoading} leftIcon={<Send className="w-4 h-4" aria-hidden="true" />}>
              Send
            </Button>
          </form>
        </Card>
      )}
    </AppShell>
  )
}
