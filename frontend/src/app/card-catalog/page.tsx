'use client'

import { useState } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { ExternalLink } from 'lucide-react'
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
      <section className="space-y-5" aria-labelledby="catalog-title">
        <div>
          <h1 id="catalog-title" className="text-title-1">Find a card by market and use</h1>
          <p className="mt-2 text-sm text-[rgb(var(--text-secondary))]">Current coverage is {cards.length} cards in {markets.length} markets. Each listing links to the issuer’s terms.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">Search cards
            <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Issuer, card, network or use" className="min-h-11 rounded-xl px-3 control-border bg-[rgb(var(--bg-surface))] focus-ring" />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">Market
            <select value={market} onChange={event => setMarket(event.target.value)} className="min-h-11 rounded-xl px-3 control-border bg-[rgb(var(--bg-surface))] focus-ring">
              <option value="">All markets</option>
              {markets.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        <p className="text-sm" role="status">{visible.length} matching {visible.length === 1 ? 'card' : 'cards'}</p>
        <div className="grid gap-5 xl:grid-cols-2">
          {visible.map(card => (
            <Card key={card.id} className="min-w-0 space-y-4">
              <div>
                <p className="text-sm text-[rgb(var(--text-secondary))]">{card.issuer} · {card.market} · {card.network}</p>
                <h2 className="text-title-2">{card.name}</h2>
                <p className="text-sm font-semibold">{card.fee}</p>
              </div>
              <CardViewer card={card} />
              <dl className="grid gap-3 text-sm">
                {[
                  ['Uses', card.uses], ['Advantages', card.benefits], ['Features', card.features],
                  ['Eligibility', card.eligibility], ['Limitations', card.limitations], ['Disadvantages', card.drawbacks],
                ].map(([label, description]) => (
                  <div key={label}>
                    <dt className="font-semibold">{label}</dt>
                    <dd className="mt-0.5 text-[rgb(var(--text-secondary))]">{description}</dd>
                  </div>
                ))}
              </dl>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <a className="inline-flex items-center gap-1.5 font-medium text-primary-600 dark:text-primary-400 underline hover:opacity-80" href={card.terms} target="_blank" rel="noopener noreferrer">Issuer terms &amp; offer page <ExternalLink size={13} aria-hidden /></a>
                <span>Checked <time dateTime={card.checked}>{card.checked}</time></span>
              </p>
            </Card>
          ))}
        </div>
      </section>
    </AppShell>
  )
}
