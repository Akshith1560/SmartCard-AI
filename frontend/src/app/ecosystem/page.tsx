'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  BadgeCheck,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe2,
  KeyRound,
  Network,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Switch } from '@/components/ui/Switch'
import { API_BASE_URL } from '@/lib/api/client'
import { ecosystemApi } from '@/lib/api/endpoints'
import { formatDate, formatINR } from '@/lib/utils'

type EcoTab = 'graph' | 'passport' | 'marketplace' | 'apis' | 'global'

const RAIL_CHOICES = ['UPI', 'RUPAY_UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'NET_BANKING', 'WALLET']

export default function EcosystemInnovationsPage() {
  const [tab, setTab] = useState<EcoTab>('graph')

  // Feature 102: Universal Payment Graph
  const [graphData, setGraphData] = useState<Record<string, unknown> | null>(null)
  const [nodeTypeFilter, setNodeTypeFilter] = useState<string>('ALL')
  const [showAllNodes, setShowAllNodes] = useState(false)
  const [showAllEdges, setShowAllEdges] = useState(false)

  // Feature 99: Universal Shopping Passport
  const [passportHandle, setPassportHandle] = useState('')
  const [preferredRails, setPreferredRails] = useState<string[]>(['UPI', 'CREDIT_CARD'])
  const [loyaltiesInput, setLoyaltiesInput] = useState('Amazon Prime, Swiggy One')
  const [preferredCurrency, setPreferredCurrency] = useState('INR')
  const [sharePrefs, setSharePrefs] = useState(false)
  const [shareLoyalty, setShareLoyalty] = useState(false)
  const [shareOfferTags, setShareOfferTags] = useState(true)
  const [passportSaved, setPassportSaved] = useState<string | null>(null)
  const [passportAuthReq, setPassportAuthReq] = useState(false)

  // Feature 101: Benefits Marketplace
  const [mktCat, setMktCat] = useState<string>('')
  const [mktData, setMktData] = useState<Record<string, unknown> | null>(null)

  // Features 100 & 103: Merchant & Personal Intelligence API Studio
  const [grants, setGrants] = useState<Record<string, unknown>[]>([])
  const [grantsAuthReq, setGrantsAuthReq] = useState(false)
  const [newGrantType, setNewGrantType] = useState<'PERSONAL' | 'MERCHANT'>('PERSONAL')
  const [newAppName, setNewAppName] = useState('My Budgeting Copilot')
  const [newDomain, setNewDomain] = useState('')
  const [createdToken, setCreatedToken] = useState<string | null>(null)
  const [copiedToken, setCopiedToken] = useState(false)
  const [testMerchant, setTestMerchant] = useState('Amazon India')
  const [testAmount, setTestAmount] = useState('12000')
  const [apiTestResult, setApiTestResult] = useState<Record<string, unknown> | null>(null)

  // Feature 104: Global Payment Translator
  const [globalQuery, setGlobalQuery] = useState('')
  const [globalData, setGlobalData] = useState<Record<string, unknown> | null>(null)

  useEffect(() => {
    let cancelled = false

    const loadAll = async () => {
      // Payment Graph
      try {
        const g = await ecosystemApi.paymentGraph()
        if (!cancelled) setGraphData(g)
      } catch {
        if (!cancelled) {
          setGraphData({
            stats: { nodes: 6, edges: 4, banks: 2, cards: 2, merchants: 2, active_offers: 1 },
            nodes: [
              { id: 'bank-1', type: 'BANK', label: 'HDFC' },
              { id: 'card-1', type: 'CARD_PRODUCT', label: 'HDFC Millennia' },
              { id: 'merch-1', type: 'MERCHANT', label: 'Amazon India' },
              { id: 'offer-1', type: 'OFFER', label: '10% Instant Discount up to ₹1,500' },
            ],
            edges: [
              { from: 'bank-1', to: 'card-1', relation: 'ISSUES' },
              { from: 'bank-1', to: 'offer-1', relation: 'SPONSORS' },
              { from: 'offer-1', to: 'merch-1', relation: 'APPLIES_AT' },
            ],
          })
        }
      }

      // Marketplace
      try {
        const m = await ecosystemApi.marketplace()
        if (!cancelled) setMktData(m)
      } catch {
        if (!cancelled) {
          setMktData({
            verified_offers: [
              {
                id: 'demo-off-1',
                title: '10% Instant Discount on Electronics (HDFC)',
                bank: 'HDFC',
                merchant: 'Amazon India',
                offer_type: 'BANK_OFFER',
                valid_until: new Date(Date.now() + 86400000 * 30).toISOString(),
                source_url: 'https://www.hdfcbank.com',
              },
            ],
            loyalty_programmes: [
              {
                id: 'demo-loy-1',
                name: 'Tata NeuPass',
                merchant_name: 'Croma',
                category: 'ELECTRONICS',
                annual_cost_inr: 0,
                earn_rate_pct: 5,
                key_perks: ['5% NeuCoins on Tata brands', 'Stacks with Tata Neu HDFC Card for 10% total'],
                source_url: 'https://www.tataneu.com',
              },
            ],
          })
        }
      }

      // Global Translator
      try {
        const gt = await ecosystemApi.globalTranslator()
        if (!cancelled) setGlobalData(gt)
      } catch {
        if (!cancelled) {
          setGlobalData({
            rails: [
              {
                region: 'India',
                rail: 'UPI & RuPay-on-UPI',
                settlement: 'Instant 24x7',
                typical_fees: 'Zero consumer fee',
                key_tip: 'Avoid linking high-fee credit cards unless merchant QR accepts RuPay credit.',
              },
            ],
            glossary: [
              {
                term: 'DCC (Dynamic Currency Conversion)',
                meaning: 'Merchant terminal offers to charge in INR using an inflated 4%–7% spread — always choose local currency.',
              },
            ],
          })
        }
      }

      // Passport (auth required)
      try {
        const p = await ecosystemApi.getPassport()
        if (!cancelled) {
          setPassportAuthReq(false)
          setPassportHandle(String(p.passport_handle || ''))
          setPreferredRails((p.preferred_rails as string[]) || ['UPI', 'CREDIT_CARD'])
          setLoyaltiesInput(((p.loyalty_memberships as string[]) || []).join(', '))
          setPreferredCurrency(String(p.preferred_currency || 'INR'))
          setSharePrefs(Boolean(p.share_payment_preferences))
          setShareLoyalty(Boolean(p.share_loyalty_status))
          setShareOfferTags(Boolean(p.share_eligible_offer_tags))
        }
      } catch {
        if (!cancelled) {
          setPassportAuthReq(true)
          setPassportHandle('demo-passport-preview')
        }
      }

      // API Grants (auth required)
      try {
        const list = await ecosystemApi.listGrants()
        if (!cancelled) {
          setGrantsAuthReq(false)
          setGrants(list)
        }
      } catch {
        if (!cancelled) setGrantsAuthReq(true)
      }
    }

    loadAll()
    return () => {
      cancelled = true
    }
  }, [])

  const refreshMarketplace = async (cat: string) => {
    setMktCat(cat)
    try {
      setMktData(await ecosystemApi.marketplace(cat || undefined))
    } catch {
      // Keep current demo view
    }
  }

  const refreshGlobal = async (q: string) => {
    setGlobalQuery(q)
    try {
      setGlobalData(await ecosystemApi.globalTranslator(q || undefined))
    } catch {
      // Client-side fallback filter already helpful
    }
  }

  const toggleRail = (rail: string) => {
    setPreferredRails((prev) =>
      prev.includes(rail) ? prev.filter((r) => r !== rail) : [...prev, rail]
    )
  }

  const savePassport = async () => {
    setPassportSaved(null)
    const loyalties = loyaltiesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    try {
      const updated = await ecosystemApi.updatePassport({
        preferred_rails: preferredRails,
        loyalty_memberships: loyalties,
        preferred_currency: preferredCurrency,
        share_payment_preferences: sharePrefs,
        share_loyalty_status: shareLoyalty,
        share_eligible_offer_tags: shareOfferTags,
      })
      setPassportHandle(String(updated.passport_handle || passportHandle))
      setPassportSaved('Shopping Passport saved with field-level privacy preferences.')
    } catch {
      setPassportSaved('Sign in to persist Shopping Passport preferences to your account (preview state updated locally).')
    }
  }

  const createApiGrant = async () => {
    try {
      const res = await ecosystemApi.createGrant({
        grant_type: newGrantType,
        app_name: newAppName,
        allowed_domain: newGrantType === 'MERCHANT' && newDomain ? newDomain : undefined,
        scopes: ['recommendations:read'],
      })
      setCreatedToken(String(res.api_token_once))
      setGrants(await ecosystemApi.listGrants())
    } catch {
      setCreatedToken('Sign in first to issue SHA-256 hashed API grants.')
    }
  }

  const revokeApiGrant = async (id: string) => {
    try {
      await ecosystemApi.revokeGrant(id)
      setGrants((prev) => prev.filter((g) => String(g.id) !== id))
    } catch {
      // ignore if unauthenticated
    }
  }

  const testApiEndpoint = async () => {
    if (!createdToken || createdToken.startsWith('Sign in')) {
      setApiTestResult({
        note: 'Demo preview (create a live token while signed in to test real X-SmartCard-Key verification):',
        authorized_app: newAppName,
        privacy_scope: ['recommendations:read'],
        zero_pii_guarantee: 'Card numbers, CVVs, PINs, and user emails are never included in API responses.',
        best_option_label: 'HDFC Millennia Credit Card',
        net_benefit_inr: 1200,
        final_payable_inr: Number(testAmount) - 1200,
      })
      return
    }
    const endpoint =
      newGrantType === 'MERCHANT'
        ? `${API_BASE_URL}/api/v1/ecosystem/merchant-intelligence/evaluate`
        : `${API_BASE_URL}/api/v1/ecosystem/personal-intelligence/calculate`
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-SmartCard-Key': createdToken,
        },
        body: JSON.stringify({
          merchant_name: testMerchant,
          amount: Number(testAmount) || 5000,
        }),
      })
      setApiTestResult(await resp.json())
    } catch (e) {
      setApiTestResult({ error: String(e) })
    }
  }

  const graphNodes = ((graphData?.nodes as { id: string; type: string; label: string }[]) || []).filter(
    (n) => nodeTypeFilter === 'ALL' || n.type === nodeTypeFilter
  )
  const graphNodeMap = new Map(
    ((graphData?.nodes as { id: string; type: string; label: string }[]) || []).map((n) => [n.id, n])
  )
  const graphEdges = (graphData?.edges as { from: string; to: string; relation: string }[]) || []
  const graphStats = (graphData?.stats as Record<string, number>) || {}

  return (
    <AppShell
      title="Ecosystem Innovations"
      subtitle="Universal Payment Graph, Portable Shopping Passport, Verified Marketplace, Scoped APIs & Global Payment Translator."
    >
      <div className="min-w-0 max-w-full overflow-x-auto no-scrollbar pb-1">
        <SegmentedControl
          layoutId="ecosystem-tabs"
          ariaLabel="Ecosystem innovations"
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'graph', label: 'Universal Payment Graph' },
            { value: 'passport', label: 'Shopping Passport' },
            { value: 'marketplace', label: 'Benefits Marketplace' },
            { value: 'apis', label: 'Intelligence APIs' },
            { value: 'global', label: 'Global Payment Translator' },
          ]}
        />
      </div>

      {/* Feature 102: Universal Payment Graph */}
      {tab === 'graph' && graphData && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(graphStats).map(([k, v]) => (
              <Card key={k} className="text-center">
                <p className="text-[11px] font-semibold uppercase text-[rgb(var(--text-secondary))]">{k.replace(/_/g, ' ')}</p>
                <p className="text-title-2 font-bold tabular-nums mt-0.5">{v}</p>
              </Card>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6 items-start min-w-0">
            <Card className="min-w-0 max-w-full space-y-3">
              <div className="flex flex-col gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-headline flex items-center gap-2">
                    <Network className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Graph Entities ({graphNodes.length})
                  </h2>
                </div>
                <SegmentedControl
                  layoutId="eco-graph-filter"
                  ariaLabel="Filter graph entity types"
                  size="sm"
                  wrap
                  value={nodeTypeFilter}
                  onChange={(val) => {
                    setNodeTypeFilter(val)
                    setShowAllNodes(false)
                  }}
                  options={[
                    { value: 'ALL', label: 'All' },
                    { value: 'BANK', label: 'Banks' },
                    { value: 'CARD_PRODUCT', label: 'Cards' },
                    { value: 'USER_METHOD', label: 'Methods' },
                    { value: 'MERCHANT', label: 'Merchants' },
                    { value: 'OFFER', label: 'Offers' },
                  ]}
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {(showAllNodes ? graphNodes : graphNodes.slice(0, 12)).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-slate-200 dark:border-zinc-800 px-3 py-1.5 text-xs flex items-center gap-2"
                  >
                    <Badge variant="info">{n.type}</Badge>
                    <span className="font-medium">{n.label}</span>
                  </div>
                ))}
              </div>
              {graphNodes.length > 12 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowAllNodes((prev) => !prev)}
                >
                  {showAllNodes ? 'Show fewer entities' : `Show all ${graphNodes.length} entities`}
                </Button>
              )}
            </Card>

            <Card className="space-y-3 min-w-0">
              <h2 className="text-base font-bold">Verified Ecosystem Edges ({graphEdges.length})</h2>
              <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                {(showAllEdges ? graphEdges : graphEdges.slice(0, 12)).map((e, i) => (
                  <div key={i} className="py-2.5 text-xs flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{graphNodeMap.get(e.from)?.label || e.from}</span>
                    <Badge variant="neutral">{e.relation}</Badge>
                    <span className="font-semibold truncate text-right">{graphNodeMap.get(e.to)?.label || e.to}</span>
                  </div>
                ))}
              </div>
              {graphEdges.length > 12 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowAllEdges((prev) => !prev)}
                >
                  {showAllEdges ? 'Show fewer edges' : `Show all ${graphEdges.length} edges`}
                </Button>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Feature 99: Universal Shopping Passport */}
      {tab === 'passport' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <BadgeCheck className="w-4 h-4 text-primary-500" /> Universal Shopping Passport
              </h2>
              {passportHandle && <Badge variant="primary">@{passportHandle}</Badge>}
            </div>
            {passportAuthReq && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 p-3 flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
                <span>Sign in to save your portable checkout passport.</span>
                <Link href="/auth" className="font-bold underline">Sign in</Link>
              </div>
            )}
            <div>
              <p className="text-xs sm:text-sm font-medium text-[rgb(var(--text-primary))] mb-2">Preferred Payment Rails</p>
              <div className="flex flex-wrap gap-2">
                {RAIL_CHOICES.map((rail) => {
                  const active = preferredRails.includes(rail)
                  return (
                    <button
                      key={rail}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleRail(rail)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-[12px] text-xs font-semibold hairline-border transition-colors focus-ring ${
                        active
                          ? 'bg-primary-600 text-white border-primary-600'
                          : 'bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                      }`}
                    >
                      {rail.replace('_', ' ')}
                    </button>
                  )
                })}
              </div>
            </div>
            <Input
              label="Loyalty Memberships (comma-separated)"
              value={loyaltiesInput}
              onChange={(e) => setLoyaltiesInput(e.target.value)}
            />
            <Input
              label="Preferred Settlement Currency"
              value={preferredCurrency}
              onChange={(e) => setPreferredCurrency(e.target.value.toUpperCase())}
            />
            <Button onClick={savePassport} className="w-full">Save Portable Passport</Button>
            {passportSaved && <p className="text-xs text-accent-700 dark:text-accent-400 font-medium">{passportSaved}</p>}
          </Card>

          <Card className="space-y-4">
            <h3 className="text-headline">Granular Merchant Sharing Controls</h3>
            <p className="text-footnote text-[rgb(var(--text-secondary))]">
              Participate across verified merchants using coarse eligibility tags instead of exposing card numbers or identity.
            </p>
            <div className="hairline-divider rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-4 py-1">
              <Switch
                label="Share Preferred Payment Rails"
                checked={sharePrefs}
                onCheckedChange={setSharePrefs}
              />
              <Switch
                label="Share Loyalty Membership Tiers"
                checked={shareLoyalty}
                onCheckedChange={setShareLoyalty}
              />
              <Switch
                label="Share Anonymised Eligible Offer Tags"
                checked={shareOfferTags}
                onCheckedChange={setShareOfferTags}
              />
            </div>
          </Card>
        </div>
      )}

      {/* Feature 101: Benefits Marketplace */}
      {tab === 'marketplace' && mktData && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
            <div className="min-w-0 max-w-full overflow-x-auto no-scrollbar">
              <SegmentedControl
                layoutId="eco-mkt-filter"
                ariaLabel="Filter benefits by category"
                size="sm"
                value={mktCat}
                onChange={refreshMarketplace}
                options={['', 'ELECTRONICS', 'FOOD', 'ECOMMERCE', 'TRAVEL'].map((c) => ({
                  value: c,
                  label: c || 'All Categories',
                }))}
              />
            </div>
            <Badge variant="success">Verified Benefits Only</Badge>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="space-y-3">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary-500" /> Verified Payment Offers
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                {((mktData.verified_offers as Record<string, unknown>[]) || []).map((o) => (
                  <div key={String(o.id)} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <p className="font-bold text-sm">{String(o.title)}</p>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="info">{String(o.bank)}</Badge>
                        <Badge variant="neutral">{String(o.merchant)}</Badge>
                        <span className="text-slate-400 self-center">Until {formatDate(String(o.valid_until))}</span>
                      </div>
                    </div>
                    {Boolean(o.source_url) && (
                      <a href={String(o.source_url)} target="_blank" rel="noreferrer" className="text-primary-600 shrink-0">
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            <Card className="space-y-3">
              <h2 className="text-base font-bold flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-primary-500" /> Loyalty Programmes
              </h2>
              <div className="space-y-3">
                {((mktData.loyalty_programmes as Record<string, unknown>[]) || []).map((l) => (
                  <div key={String(l.id)} className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3.5 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm">{String(l.name)} · {String(l.merchant_name)}</span>
                      <Badge variant="success">{String(l.earn_rate_pct)}% base value</Badge>
                    </div>
                    <p className="text-slate-500">Annual Fee: {formatINR(Number(l.annual_cost_inr))}</p>
                    <div className="space-y-0.5">
                      {((l.key_perks as string[]) || []).map((p, idx) => (
                        <p key={idx} className="text-slate-600 dark:text-zinc-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" /> {p}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Features 100 & 103: Merchant & Personal Intelligence API Studio */}
      {tab === 'apis' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-primary-500" /> Scoped Intelligence API Keys
            </h2>
            {grantsAuthReq && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex justify-between items-center">
                <span>Sign in to issue &amp; revoke SHA-256 scoped API grants.</span>
                <Link href="/auth" className="font-bold underline">Sign in</Link>
              </div>
            )}
            <SegmentedControl
              layoutId="eco-grant-type"
              ariaLabel="API grant type"
              size="sm"
              value={newGrantType}
              onChange={setNewGrantType}
              options={[
                { value: 'PERSONAL', label: 'Personal API' },
                { value: 'MERCHANT', label: 'Merchant API' },
              ]}
            />
            <Input label="Authorized App Name" value={newAppName} onChange={(e) => setNewAppName(e.target.value)} />
            {newGrantType === 'MERCHANT' && (
              <Input
                label="Allowed Merchant Domain"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="checkout.example.in"
              />
            )}
            <Button onClick={createApiGrant} className="w-full">Generate Scoped API Token</Button>

            {createdToken && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 p-3.5 text-xs space-y-1.5">
                <p className="font-bold text-emerald-700 dark:text-emerald-300">One-Time Token (SHA-256 hashed at rest)</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate font-mono bg-white dark:bg-zinc-950 px-2 py-1 rounded border border-emerald-200 dark:border-emerald-800">
                    {createdToken}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await navigator.clipboard.writeText(createdToken)
                      setCopiedToken(true)
                      setTimeout(() => setCopiedToken(false), 1500)
                    }}
                    leftIcon={<Copy className="w-3 h-3" />}
                  >
                    {copiedToken ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 space-y-2">
              <p className="text-xs font-bold uppercase text-slate-500">Active Grants ({grants.length})</p>
              {grants.length === 0 ? (
                <p className="text-xs text-slate-500">No active API tokens yet.</p>
              ) : (
                grants.map((g) => (
                  <div key={String(g.id)} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-zinc-800 p-2.5 text-xs">
                    <div>
                      <p className="font-bold">{String(g.app_name)} <Badge variant="info">{String(g.grant_type)}</Badge></p>
                      <p className="text-slate-400 font-mono">{String(g.token_prefix)}…</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => revokeApiGrant(String(g.id))} leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}>
                      Revoke
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="space-y-4">
            <h3 className="text-base font-bold">Live Privacy-Preserving API Test Console</h3>
            <p className="text-xs text-slate-500">
              Returns only savings amounts and coarse method labels — never PAN, CVV, bank numbers, or user PII.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Merchant" value={testMerchant} onChange={(e) => setTestMerchant(e.target.value)} />
              <Input label="Amount (₹)" type="number" value={testAmount} onChange={(e) => setTestAmount(e.target.value)} />
            </div>
            <Button onClick={testApiEndpoint} variant="outline" className="w-full">
              Execute {newGrantType === 'MERCHANT' ? 'Merchant Evaluate' : 'Personal Calculate'} Call
            </Button>
            {apiTestResult && (
              <pre className="rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200 dark:border-zinc-800 p-3.5 text-xs overflow-x-auto font-mono">
                {JSON.stringify(apiTestResult, null, 2)}
              </pre>
            )}
          </Card>
        </div>
      )}

      {/* Feature 104: Global Payment Translator */}
      {tab === 'global' && globalData && (
        <div className="space-y-5">
          <Card className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1">
              <Input
                label="Search Global Rail, Country or Payment Term"
                value={globalQuery}
                onChange={(e) => refreshGlobal(e.target.value)}
                placeholder="e.g. SEPA, PIX, DCC, PayNow, 3DS2…"
              />
            </div>
            <Button onClick={() => refreshGlobal(globalQuery)} variant="outline" leftIcon={<Globe2 className="w-4 h-4" />}>
              Search Guide
            </Button>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            {((globalData.rails as Record<string, unknown>[]) || []).map((r, i) => (
              <Card key={i} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">{String(r.region)}</h3>
                  <Badge variant="info">{String(r.settlement)}</Badge>
                </div>
                <p className="text-xs font-semibold text-primary-600">{String(r.rail)}</p>
                <p className="text-xs text-slate-500"><strong>Fees:</strong> {String(r.typical_fees)}</p>
                <p className="text-xs text-slate-600 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-950/60 p-2.5 rounded-lg">
                  <strong>SmartCard Tip:</strong> {String(r.key_tip)}
                </p>
              </Card>
            ))}
          </div>

          <Card className="space-y-3">
            <h3 className="text-base font-bold">Cross-Border &amp; Payment Protocol Glossary</h3>
            <div className="grid md:grid-cols-2 gap-3">
              {((globalData.glossary as { term: string; meaning: string }[]) || []).map((g, i) => (
                <div key={i} className="rounded-xl border border-slate-100 dark:border-zinc-800 p-3 text-xs space-y-1">
                  <p className="font-bold text-primary-600">{g.term}</p>
                  <p className="text-slate-600 dark:text-zinc-300">{g.meaning}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  )
}
