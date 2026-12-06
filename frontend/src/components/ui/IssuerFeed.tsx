'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { ExternalLink } from 'lucide-react'
import { Card } from './Card'

type Feed = {
  issuer: string
  source: string
  checkedAt: string
  entries: { title: string; url: string; endsAt?: string; category?: string; code?: string | null }[]
}

async function fetchFeed(url: string): Promise<Feed> {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error('Issuer refresh unavailable')
  return response.json()
}

const expiryDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const refreshDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })

export function IssuerFeed({ kind, search = '', couponsOnly = false }: { kind: 'offers' | 'cards'; search?: string; couponsOnly?: boolean }) {
  const { data, error, isLoading, mutate } = useSWR('/api/issuer-feed?kind=' + kind, fetchFeed, {
    refreshInterval: 15 * 60 * 1000,
  })
  const [limit, setLimit] = useState(9)
  const now = Date.now()
  const recent = data && (kind === 'cards' || now - Date.parse(data.checkedAt) <= 30 * 60 * 1000)
  const entries = recent ? data.entries.filter(entry =>
    (!couponsOnly || entry.code) &&
    (!entry.endsAt || Date.parse(entry.endsAt) >= now) &&
    [entry.title, data.issuer, entry.category, entry.code].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  ) : []

  return (
    <section className="space-y-4" aria-label={`Issuer-published ${kind}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-title-2">{kind === 'offers' ? 'Live issuer offers and coupons' : 'Live issuer card directory'}</h2>
          {data && <p className="mt-1 text-xs text-[rgb(var(--text-secondary))]">
            {data.issuer} · India · Checked {refreshDate.format(new Date(data.checkedAt))} IST
          </p>}
        </div>
        {data && <a className="text-sm underline focus-ring" href={data.source}>Issuer directory</a>}
      </div>
      {kind === 'cards' && <p className="text-sm text-[rgb(var(--text-secondary))]">These issuer listings link to current product details. The cards above include reviewed facts and 3D previews.</p>}
      {isLoading && <p role="status" className="text-sm">Checking the issuer directory…</p>}
      {(error || (!isLoading && data && !recent)) && (
        <p role="status" className="text-sm">The issuer refresh is delayed. <button type="button" className="underline focus-ring" onClick={() => void mutate()}>Retry</button></p>
      )}
      {recent && entries.length === 0 && <p role="status" className="text-sm">No matching issuer listings.</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {entries.slice(0, limit).map(entry => (
          <Card key={entry.url} className="space-y-2">
            {entry.category && <p className="text-xs text-[rgb(var(--text-secondary))]">{entry.category}</p>}
            <h3 className="font-semibold text-sm">{entry.title}</h3>
            {entry.code && <p className="text-xs">Coupon <code className="font-bold">{entry.code}</code></p>}
            {entry.endsAt && <p className="text-xs">Ends <time dateTime={entry.endsAt}>{expiryDate.format(new Date(entry.endsAt))}</time></p>}
            <a className="inline-flex items-center gap-1.5 text-sm underline focus-ring" href={entry.url}>
              {kind === 'offers' ? 'Issuer terms' : 'Card details'} <ExternalLink aria-hidden size={13} />
            </a>
          </Card>
        ))}
      </div>
      {entries.length > limit && <button type="button" className="liquid-surface rounded-full min-h-11 px-4 text-sm focus-ring" onClick={() => setLimit(limit + 9)}>Show more {kind}</button>}
    </section>
  )
}
