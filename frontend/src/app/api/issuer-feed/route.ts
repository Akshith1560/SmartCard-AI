import { load } from 'cheerio'
import { unstable_cache } from 'next/cache'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
const issuer = 'Axis Bank'
const source = 'https://www.axisbank.com'
const sources = {
  offers: source + '/grab-deals/online-offers',
  cards: source + '/retail/cards/credit-card',
}
const refreshSeconds = 900

function issuerUrl(href: string | undefined, prefix: string) {
  if (!href) return null
  let url: URL
  try { url = new URL(href, source) } catch { return null }
  if (url.protocol !== 'https:' || !['www.axisbank.com', 'www.axis.bank.in', 'axisbank.com', 'axis.bank.in'].includes(url.hostname) ||
      !url.pathname.startsWith(prefix) || url.pathname.length <= prefix.length) return null
  return url.href
}

function offerDeadline(label: string) {
  const match = label.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(20\d{2})/i)
  if (!match) return null
  const date = new Date(`${match[2]} ${match[1]}, ${match[3]} 23:59:59 GMT+0530`)
  return Number.isFinite(date.getTime()) ? date.toISOString() : null
}

async function issuerPage(url: string) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) })
  if (!response.ok) throw new Error('Issuer feed unavailable')
  return load(await response.text())
}

const getOffers = unstable_cache(async () => {
  const $ = await issuerPage(sources.offers)
  const tiles = $('.offers-card-wrap .compare-card')
  if (!tiles.length) throw new Error('Issuer offer format changed')
  const entries = new Map<string, { title: string; url: string; endsAt: string; category: string; code: string | null }>()
  tiles.each((_, element) => {
    const tile = $(element)
    const title = tile.find('.Hide-Title').text().trim()
    const url = issuerUrl(tile.find('a.knowmore').attr('href'), '/offers/')
    const endsAt = offerDeadline(tile.find('.valid-date-cont').text())
    const code = tile.find('.code-cont').text().trim()
    if (!title || !url || !endsAt) return
    entries.set(url, { title, url, endsAt, category: tile.find('.span-wrap .span-cont').first().text().trim(),
      code: /^[A-Z0-9_-]{2,40}$/i.test(code) ? code : null })
  })
  if (!entries.size) throw new Error('Issuer offer format changed')
  return { entries: Array.from(entries.values()), checkedAt: new Date().toISOString() }
}, ['axis-offers-v1'], { revalidate: refreshSeconds })

const getCards = unstable_cache(async () => {
  const $ = await issuerPage(sources.cards)
  const entries = new Map<string, { title: string; url: string }>()
  $('a.card-column').each((_, element) => {
    const card = $(element)
    const title = card.attr('title')?.trim()
    const url = issuerUrl(card.attr('href'), '/cards/credit-card/')
    if (title && url) entries.set(url, { title, url })
  })
  if (!entries.size) throw new Error('Issuer card format changed')
  return { entries: Array.from(entries.values()), checkedAt: new Date().toISOString() }
}, ['axis-cards-v1'], { revalidate: refreshSeconds })

export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get('kind')
  if (kind !== 'offers' && kind !== 'cards') return NextResponse.json({ error: 'Unknown feed' }, { status: 400 })
  try {
    if (kind === 'cards') return NextResponse.json({ issuer, source: sources.cards, ...await getCards() })
    const feed = await getOffers()
    const now = Date.now()
    if (now - Date.parse(feed.checkedAt) > 30 * 60 * 1000) return NextResponse.json({ error: 'Issuer refresh delayed' }, { status: 503 })
    return NextResponse.json({ issuer, source: sources.offers, checkedAt: feed.checkedAt,
      entries: feed.entries.filter(entry => Date.parse(entry.endsAt) >= now) })
  } catch {
    return NextResponse.json({ error: 'The issuer feed is temporarily unavailable.' }, { status: 503 })
  }
}
