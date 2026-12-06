'use client'

import { useRef, useState, type CSSProperties } from 'react'
import Image from 'next/image'
import { AppShell } from '@/components/layout/AppShell'
import { Card } from '@/components/ui/Card'
import { IssuerFeed } from '@/components/ui/IssuerFeed'
import { ExternalLink } from 'lucide-react'
import { cards } from './cards'
import styles from './viewer.module.css'

type CatalogCard = typeof cards[number]

const views = [
  { label: 'Front', pitch: 0, yaw: 0 },
  { label: 'Back', pitch: 0, yaw: 180 },
  { label: 'Top', pitch: -90, yaw: 0 },
  { label: 'Bottom', pitch: 90, yaw: 0 },
  { label: 'Left', pitch: 0, yaw: 90 },
  { label: 'Right', pitch: 0, yaw: -90 },
]

function CardViewer({ card }: { card: CatalogCard }) {
  const model = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; pitch: number; yaw: number } | null>(null)
  const angle = useRef({ pitch: 0, yaw: 0 })

  function rotate(pitch: number, yaw: number) {
    angle.current = { pitch: pitch % 360, yaw: yaw % 360 }
    model.current?.style.setProperty('--pitch', `${angle.current.pitch}deg`)
    model.current?.style.setProperty('--yaw', `${angle.current.yaw}deg`)
  }

  return (
    <figure className="space-y-3">
      <div
        role="group"
        aria-label={`Rotate ${card.name} card preview`}
        aria-describedby={`${card.id}-viewer-help`}
        tabIndex={0}
        className={`${styles.stage} focus-ring`}
        onKeyDown={event => {
          const { pitch, yaw } = angle.current
          switch (event.key) {
            case 'ArrowLeft': rotate(pitch, yaw - 12); break
            case 'ArrowRight': rotate(pitch, yaw + 12); break
            case 'ArrowUp': rotate(pitch + 12, yaw); break
            case 'ArrowDown': rotate(pitch - 12, yaw); break
            case 'Home': rotate(0, 0); break
            default: return
          }
          event.preventDefault()
        }}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, ...angle.current }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => {
          const start = drag.current
          if (start?.id !== event.pointerId) return
          rotate(start.pitch - (event.clientY - start.y) * .45, start.yaw + (event.clientX - start.x) * .55)
        }}
        onLostPointerCapture={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onPointerUp={() => { drag.current = null }}
      >
        <div ref={model} className={styles.model} style={{ '--finish': card.finish } as CSSProperties}>
          <div className={styles.back} aria-hidden="true">
            <span>Back artwork unavailable</span>
          </div>
          <span className={styles.top} aria-hidden="true" />
          <span className={styles.bottom} aria-hidden="true" />
          <span className={styles.left} aria-hidden="true" />
          <span className={styles.right} aria-hidden="true" />
          <Image className={styles.face} src={`/card-art/${card.id}.png`} alt={`${card.issuer} ${card.name} issuer artwork`} fill sizes="340px" draggable={false} />
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${card.name} viewing angles`}>
        {views.map(view => (
          <button key={view.label} type="button" className="liquid-surface min-h-11 rounded-full px-3 text-xs font-semibold focus-ring"
            onClick={() => rotate(view.pitch, view.yaw)}>{view.label}</button>
        ))}
      </div>
      <p id={`${card.id}-viewer-help`} className="text-xs">Drag or use the arrow keys to rotate in any direction. Home returns to the front.</p>
      <figcaption className="text-xs text-[rgb(var(--text-secondary))]">{card.artworkNote} The back is a placeholder. The edges and finish are illustrative. <a className="underline" href={card.artwork}>Image source</a></figcaption>
    </figure>
  )
}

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
                <a className="inline-flex items-center gap-1.5 underline" href={card.terms}>Issuer terms <ExternalLink size={13} aria-hidden /></a>
                <span>Checked <time dateTime={card.checked}>{card.checked}</time></span>
              </p>
            </Card>
          ))}
        </div>
      </section>
      {(!market || market === 'India') && <IssuerFeed kind="cards" search={query} />}
    </AppShell>
  )
}
