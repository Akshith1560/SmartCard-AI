'use client'

import { useState } from 'react'
import { ArrowDown, ChevronDown, ExternalLink, Search } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { cards } from './cards'
import { CardViewer } from './CardViewer'

export default function CardCatalogPage() {
  const [market, setMarket] = useState('')
  const [query, setQuery] = useState('')
  const markets = Array.from(new Set(cards.map(card => card.market))).sort()
  const visible = cards.filter(card => (!market || card.market === market) &&
    [card.name, card.issuer, card.network, card.uses].join(' ').toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <AppShell title="Card catalog" subtitle="Compare issuer-published benefits, fees and restrictions">
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
        aria-labelledby="catalog-title"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="space-y-5 text-center sm:text-left max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
              Card Catalog
            </p>
            <h1
              id="catalog-title"
              className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
            >
              Find a card by market and use
            </h1>
            <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/75">
              Current coverage is {cards.length} cards in {markets.length} markets. Each listing links to the issuer’s terms.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center gap-3 justify-center sm:justify-start">
              <a
                href="#catalog-grid"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-7 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-95 text-white text-[15px] font-medium tracking-[-0.01em] transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring whitespace-nowrap"
              >
                Browse Cards
                <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <span className="inline-flex items-center min-h-[48px] px-5 rounded-full border border-white/15 bg-white/[0.06] text-[13px] font-medium text-white/85 tabular-nums">
                {cards.length} cards · {markets.length} markets
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2 · #f5f5f7 studio light gray filter & search band */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-12 sm:py-16"
        aria-label="Filter card catalog"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 items-end">
            <label className="grid gap-2 text-[13px] font-semibold tracking-[-0.01em] text-[#1d1d1f] lg:col-span-2">
              Search cards
              <span className="relative flex items-center">
                <Search
                  className="w-4 h-4 absolute left-4 text-[#7a7a7a] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="Issuer, card, network or use"
                  className="w-full min-h-[48px] rounded-full border border-[#e0e0e0] bg-white pl-11 pr-5 text-[15px] text-[#1d1d1f] placeholder:text-[#7a7a7a] focus-ring"
                />
              </span>
            </label>
            <label className="grid gap-2 text-[13px] font-semibold tracking-[-0.01em] text-[#1d1d1f]">
              Market
              <span className="relative flex items-center">
                <select
                  value={market}
                  onChange={event => setMarket(event.target.value)}
                  className="w-full min-h-[48px] appearance-none rounded-full border border-[#e0e0e0] bg-white pl-5 pr-10 text-[15px] text-[#1d1d1f] focus-ring"
                >
                  <option value="">All markets</option>
                  {markets.map(item => <option key={item}>{item}</option>)}
                </select>
                <ChevronDown
                  className="w-4 h-4 absolute right-4 text-[#7a7a7a] pointer-events-none"
                  aria-hidden="true"
                />
              </span>
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[14px] font-medium text-[#333333] tabular-nums" role="status">
              {visible.length} matching {visible.length === 1 ? 'card' : 'cards'}
            </p>
            {(query || market) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setMarket('')
                }}
                className="min-h-[36px] px-4 rounded-full border border-[#e0e0e0] bg-white text-[13px] font-medium text-[#0066cc] hover:bg-[#fafafc] active:scale-95 transition-colors motion-reduce:transition-none motion-reduce:active:scale-100 focus-ring cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Band 3 · #ffffff pure white card comparison grid */}
      <section
        id="catalog-grid"
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-16 sm:py-24"
        aria-label="Card comparison grid"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="grid gap-6 sm:gap-8 xl:grid-cols-2">
            {visible.map(card => (
              <article
                key={card.id}
                className="min-w-0 flex flex-col rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-6"
              >
                <div className="space-y-1.5">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#0066cc]">
                    {card.issuer} · {card.market} · {card.network}
                  </p>
                  <h2 className="text-[28px] sm:text-[32px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#1d1d1f]">
                    {card.name}
                  </h2>
                  <p className="text-[15px] font-semibold text-[#333333]">{card.fee}</p>
                </div>

                <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-4 sm:p-5">
                  <CardViewer card={card} />
                </div>

                <dl className="divide-y divide-[#e0e0e0]/80 border-t border-[#e0e0e0]/80 text-[14px]">
                  {[
                    ['Uses', card.uses],
                    ['Advantages', card.benefits],
                    ['Features', card.features],
                    ['Eligibility', card.eligibility],
                    ['Limitations', card.limitations],
                    ['Disadvantages', card.drawbacks],
                  ].map(([label, description]) => (
                    <div key={label} className="py-3 grid gap-1 sm:grid-cols-[120px_1fr] sm:gap-4">
                      <dt className="font-semibold text-[#1d1d1f]">{label}</dt>
                      <dd className="leading-[1.47] text-[#333333]">{description}</dd>
                    </div>
                  ))}
                </dl>

                <p className="mt-auto pt-3 border-t border-[#e0e0e0]/80 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[13px] text-[#333333]">
                  <a
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0066cc] hover:underline focus-ring rounded-sm"
                    href={card.terms}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Issuer terms &amp; offer page <ExternalLink size={13} aria-hidden />
                  </a>
                  <span className="tabular-nums">
                    Checked <time dateTime={card.checked}>{card.checked}</time>
                  </span>
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  )
}
