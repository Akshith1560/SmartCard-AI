'use client'

import { useMemo, useState } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { cards } from './cards'
import { CardViewer } from './CardViewer'

const MAX_COMPARE = 3

export default function CardCatalogPage() {
  const [market, setMarket] = useState('')
  const [network, setNetwork] = useState('')
  const [query, setQuery] = useState('')
  const [compareIds, setCompareIds] = useState<string[]>([])
  const [showCompare, setShowCompare] = useState(false)
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({})

  const markets = useMemo(() => Array.from(new Set(cards.map((card) => card.market))).sort(), [])
  const networks = useMemo(() => Array.from(new Set(cards.map((card) => card.network))).sort(), [])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return cards.filter((card) => {
      if (market && card.market !== market) return false
      if (network && card.network !== network) return false
      if (!q) return true
      return [card.name, card.issuer, card.network, card.uses, card.benefits, card.fee]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [market, network, query])

  const comparedCards = useMemo(
    () => compareIds.map((id) => cards.find((c) => c.id === id)).filter((c): c is (typeof cards)[number] => Boolean(c)),
    [compareIds]
  )

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id)
      if (prev.length >= MAX_COMPARE) return [...prev.slice(1), id]
      return [...prev, id]
    })
  }

  const hasFilters = Boolean(market || network || query.trim())

  return (
    <AppShell title="Card catalog" subtitle="Compare issuer-published benefits, fees and restrictions">
      <section className="space-y-5" aria-labelledby="catalog-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 id="catalog-title" className="text-title-1">
              Find a card by market and use
            </h1>
            <p className="mt-2 text-sm text-[rgb(var(--text-secondary))]">
              Current coverage is {cards.length} cards in {markets.length} markets. Each listing links to the issuer’s terms.
            </p>
          </div>

          {comparedCards.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompare((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white px-4 py-2 text-xs font-semibold shadow-sm transition-colors focus-ring"
            >
              <Scale className="w-4 h-4" aria-hidden="true" />
              {showCompare ? 'Hide comparison' : `Compare (${comparedCards.length}/${MAX_COMPARE})`}
            </button>
          )}
        </div>

        {/* Search & Market Filter */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">
            Search cards
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 absolute left-3 text-[rgb(var(--text-tertiary))] pointer-events-none"
                aria-hidden="true"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Issuer, card, network, benefit or use"
                className="w-full min-h-11 rounded-xl pl-9 pr-3 control-border bg-[rgb(var(--bg-surface))] focus-ring"
              />
            </div>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Market
            <select
              value={market}
              onChange={(event) => setMarket(event.target.value)}
              className="min-h-11 rounded-xl px-3 control-border bg-[rgb(var(--bg-surface))] focus-ring"
            >
              <option value="">All markets ({markets.length})</option>
              {markets.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        {/* Interactive Network Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNetwork('')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-ring ${
                !network
                  ? 'bg-primary-600 text-white'
                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
              }`}
            >
              All Networks
            </button>
            {networks.map((net) => (
              <button
                key={net}
                type="button"
                onClick={() => setNetwork((prev) => (prev === net ? '' : net))}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-ring ${
                  network === net
                    ? 'bg-primary-600 text-white'
                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                }`}
              >
                {net}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-sm">
            <p role="status" className="text-[rgb(var(--text-secondary))] tabular-nums">
              {visible.length} matching {visible.length === 1 ? 'card' : 'cards'}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setMarket('')
                  setNetwork('')
                  setQuery('')
                }}
                className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline focus-ring"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Interactive Side-by-Side Comparison Matrix */}
        {showCompare && comparedCards.length > 0 && (
          <Card variant="elevated" className="space-y-4 border-primary-500/40">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-primary-500" aria-hidden="true" />
                <h2 className="text-base font-bold">Side-by-Side Comparison ({comparedCards.length})</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCompareIds([])
                    setShowCompare(false)
                  }}
                  className="text-xs font-medium text-[rgb(var(--text-secondary))] hover:text-rose-500 focus-ring"
                >
                  Clear all
                </button>
                <button
                  type="button"
                  aria-label="Close comparison"
                  onClick={() => setShowCompare(false)}
                  className="p-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] focus-ring"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-zinc-800">
                    <th className="py-2 pr-3 font-semibold text-[rgb(var(--text-secondary))] w-28">Attribute</th>
                    {comparedCards.map((c) => (
                      <th key={c.id} className="py-2 px-3 font-bold text-sm text-[rgb(var(--text-primary))]">
                        <div className="flex items-center justify-between gap-2">
                          <span>{c.name}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${c.name} from comparison`}
                            onClick={() => toggleCompare(c.id)}
                            className="text-[rgb(var(--text-tertiary))] hover:text-rose-500"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                  {(
                    [
                      ['Issuer', (c: (typeof cards)[number]) => `${c.issuer} (${c.market})`],
                      ['Network', (c: (typeof cards)[number]) => c.network],
                      ['Fee', (c: (typeof cards)[number]) => c.fee],
                      ['Best Uses', (c: (typeof cards)[number]) => c.uses],
                      ['Advantages', (c: (typeof cards)[number]) => c.benefits],
                      ['Eligibility', (c: (typeof cards)[number]) => c.eligibility],
                      ['Limitations', (c: (typeof cards)[number]) => c.limitations],
                    ] as const
                  ).map(([label, getter]) => (
                    <tr key={label}>
                      <td className="py-2.5 pr-3 font-semibold text-[rgb(var(--text-secondary))] align-top">
                        {label}
                      </td>
                      {comparedCards.map((c) => (
                        <td key={c.id} className="py-2.5 px-3 text-[rgb(var(--text-primary))] align-top leading-relaxed">
                          {getter(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <div className="grid gap-5 xl:grid-cols-2">
          {visible.map((card) => {
            const isCompared = compareIds.includes(card.id)
            const isExpanded = Boolean(expandedCards[card.id])

            return (
              <Card
                key={card.id}
                className={`min-w-0 space-y-4 ${
                  isCompared ? 'border-primary-500/60 ring-1 ring-primary-500/20' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                      {card.issuer} · {card.market} · {card.network}
                    </p>
                    <h2 className="mt-0.5 text-title-2">{card.name}</h2>
                    <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      {card.fee}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCompare(card.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors focus-ring ${
                      isCompared
                        ? 'bg-primary-600 text-white border-primary-500'
                        : 'bg-black/[0.04] dark:bg-white/[0.06] border-slate-200 dark:border-white/10 text-[rgb(var(--text-primary))] hover:border-primary-400/50'
                    }`}
                  >
                    {isCompared ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Scale className="w-3.5 h-3.5" aria-hidden="true" />}
                    {isCompared ? 'Added' : 'Compare'}
                  </button>
                </div>

                <CardViewer card={card} />

                <dl className="grid gap-3 text-sm">
                  {[
                    ['Uses', card.uses],
                    ['Advantages', card.benefits],
                    ['Features', card.features],
                  ].map(([label, description]) => (
                    <div key={label}>
                      <dt className="font-semibold">{label}</dt>
                      <dd className="mt-0.5 text-[rgb(var(--text-secondary))] leading-relaxed">{description}</dd>
                    </div>
                  ))}
                </dl>

                {/* Collapsible Fine Print & Eligibility for cleaner mobile scanning */}
                <div className="pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedCards((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] focus-ring"
                  >
                    {isExpanded ? 'Hide eligibility & limitations' : 'Show eligibility, limitations & drawbacks'}
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>

                  {isExpanded && (
                    <dl className="mt-3 grid gap-3 text-sm rounded-xl bg-slate-50/90 dark:bg-zinc-950/50 p-3.5 border border-slate-200/60 dark:border-white/[0.06]">
                      {[
                        ['Eligibility', card.eligibility],
                        ['Limitations', card.limitations],
                        ['Disadvantages', card.drawbacks],
                      ].map(([label, description]) => (
                        <div key={label}>
                          <dt className="font-semibold">{label}</dt>
                          <dd className="mt-0.5 text-[rgb(var(--text-secondary))] leading-relaxed">{description}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>

                <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs pt-1">
                  <a
                    className="inline-flex items-center gap-1.5 font-medium text-primary-600 dark:text-primary-400 underline hover:opacity-80"
                    href={card.terms}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Issuer terms &amp; offer page <ExternalLink size={13} aria-hidden />
                  </a>
                  <span className="text-[rgb(var(--text-secondary))]">
                    Checked <time dateTime={card.checked}>{card.checked}</time>
                  </span>
                </p>
              </Card>
            )
          })}
        </div>
      </section>
    </AppShell>
  )
}
