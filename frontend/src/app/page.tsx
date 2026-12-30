'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useTheme } from 'next-themes'
import {
  ArrowRight,
  Award,
  BarChart3,
  Bot,
  Calculator,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  FlaskConical,
  Globe2,
  Layers,
  Lock,
  Moon,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Tag,
  Wallet,
  X,
} from 'lucide-react'
import { AppleGlobalNav } from '@/components/layout/AppleGlobalNav'
import { BentoGrid } from '@/components/layout/BentoGrid'
import { Interactive3DHeroStage } from '@/components/spatial/Interactive3DHeroStage'
import { InteractiveTiltCard } from '@/components/spatial/InteractiveTiltCard'
import { SFSymbol, type SFSymbolEffect } from '@/components/ui/SFSymbol'
import { cards as CATALOG_CARDS } from '@/app/card-catalog/cards'

interface MegaMenuColumn {
  heading: string
  large?: boolean
  links: { label: string; href: string }[]
}

interface MegaMenuCategory {
  id: string
  label: string
  href: string
  columns: MegaMenuColumn[]
}

const MEGA_MENUS: MegaMenuCategory[] = [
  {
    id: 'explore',
    label: 'Explore',
    href: '/dashboard',
    columns: [
      {
        heading: 'Explore SmartCard AI',
        large: true,
        links: [
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Smart Pay Optimiser', href: '/analyse' },
          { label: '3D Metal Wallet', href: '/wallet' },
          { label: 'Global Card Catalog', href: '/card-catalog' },
          { label: 'Live Offers', href: '/offers' },
        ],
      },
      {
        heading: 'Quick Links',
        links: [
          { label: 'Add a Card', href: '/wallet/add' },
          { label: 'Compare Card Fees', href: '/card-catalog' },
          { label: 'Check EMI True Cost', href: '/emi' },
          { label: 'Missed Savings Audit', href: '/analytics/missed' },
        ],
      },
      {
        heading: 'Account',
        links: [
          { label: 'Sign In / Passkeys', href: '/auth' },
          { label: 'Onboarding Setup', href: '/onboarding' },
          { label: 'Privacy & Settings', href: '/settings/privacy' },
        ],
      },
    ],
  },
  {
    id: 'wallet',
    label: 'Wallet',
    href: '/wallet',
    columns: [
      {
        heading: 'Cards & Payment Rails',
        large: true,
        links: [
          { label: '3D Spatial Wallet', href: '/wallet' },
          { label: 'Global Card Catalog', href: '/card-catalog' },
          { label: 'Rewards & Fee Waivers', href: '/rewards' },
          { label: 'Add Payment Method', href: '/wallet/add' },
        ],
      },
      {
        heading: 'Tools',
        links: [
          { label: 'Checkout & Stacking Lab', href: '/checkout-lab' },
          { label: 'Financial Breakeven Lab', href: '/financial-lab' },
          { label: 'Spending Analytics', href: '/analytics' },
        ],
      },
      {
        heading: 'More from Wallet',
        links: [
          { label: 'Zero-CVV Privacy Guarantee', href: '/trust?tab=privacy' },
          { label: 'Issuer Terms Directory', href: '/card-catalog' },
        ],
      },
    ],
  },
  {
    id: 'offers',
    label: 'Offers',
    href: '/offers',
    columns: [
      {
        heading: 'Deals & Cashback',
        large: true,
        links: [
          { label: 'Verified Live Offers', href: '/offers' },
          { label: 'Price & Household Intel', href: '/price-intel' },
          { label: 'EMI True-Cost Calculator', href: '/emi' },
          { label: 'Rewards Optimiser', href: '/rewards' },
        ],
      },
      {
        heading: 'Verification',
        links: [
          { label: 'Offer Authenticity Audit', href: '/trust?tab=authenticity' },
          { label: 'Plain-English T&C Translator', href: '/trust?tab=translator' },
          { label: 'Savings Proof Reports', href: '/trust?tab=proof' },
        ],
      },
      {
        heading: 'Protection',
        links: [
          { label: 'Dispute Evidence Pack', href: '/trust?tab=dispute' },
          { label: 'Bias & Integrity Auditor', href: '/trust?tab=bias' },
        ],
      },
    ],
  },
  {
    id: 'labs',
    label: 'Labs',
    href: '/financial-lab',
    columns: [
      {
        heading: 'Intelligence Labs',
        large: true,
        links: [
          { label: 'Checkout & Cart Lab', href: '/checkout-lab' },
          { label: 'Financial Lab', href: '/financial-lab' },
          { label: 'Platform Studio', href: '/platform-studio' },
          { label: 'Innovation Lab', href: '/innovation-lab' },
        ],
      },
      {
        heading: 'Ecosystem',
        links: [
          { label: 'Ecosystem Graph', href: '/ecosystem' },
          { label: 'Knowledge Hub', href: '/learn' },
          { label: 'Records & Safety Vault', href: '/records-safety' },
        ],
      },
      {
        heading: 'Analytics',
        links: [
          { label: 'Spend Breakdown', href: '/analytics' },
          { label: 'Missed Savings Report', href: '/analytics/missed' },
        ],
      },
    ],
  },
  {
    id: 'trust',
    label: 'Trust & AI',
    href: '/trust',
    columns: [
      {
        heading: 'AI & Verification',
        large: true,
        links: [
          { label: 'AI Router & Agents', href: '/ai-agents' },
          { label: 'Trust & Proof Center', href: '/trust' },
          { label: 'Records & Scam Safety', href: '/records-safety' },
          { label: 'Knowledge & Guides', href: '/learn' },
        ],
      },
      {
        heading: 'Security Standards',
        links: [
          { label: 'Privacy Footprint', href: '/trust?tab=privacy' },
          { label: 'Bias Audit Policy', href: '/trust?tab=bias' },
          { label: 'Passkeys & 2FA Setup', href: '/settings' },
        ],
      },
      {
        heading: 'Support',
        links: [
          { label: 'Notifications', href: '/notifications' },
          { label: 'Profile & Preferences', href: '/profile' },
        ],
      },
    ],
  },
]

const CATEGORY_STRIP: { label: string; href: string; icon: typeof Sparkles; tint: string; effect: SFSymbolEffect }[] = [
  { label: 'Smart Pay', href: '/analyse', icon: Sparkles, tint: 'from-sky-500 to-blue-600', effect: 'breathe' },
  { label: '3D Wallet', href: '/wallet', icon: Wallet, tint: 'from-indigo-500 to-violet-600', effect: 'tilt' },
  { label: 'Card Catalog', href: '/card-catalog', icon: CreditCard, tint: 'from-fuchsia-500 to-pink-600', effect: 'tilt' },
  { label: 'Live Offers', href: '/offers', icon: Tag, tint: 'from-emerald-500 to-teal-600', effect: 'swing' },
  { label: 'EMI Intel', href: '/emi', icon: Calculator, tint: 'from-amber-500 to-orange-600', effect: 'draw' },
  { label: 'Rewards', href: '/rewards', icon: Award, tint: 'from-rose-500 to-red-600', effect: 'bounce' },
  { label: 'Analytics', href: '/analytics', icon: BarChart3, tint: 'from-cyan-500 to-sky-600', effect: 'draw' },
  { label: 'Trust & Proof', href: '/trust', icon: ShieldCheck, tint: 'from-teal-500 to-emerald-600', effect: 'draw' },
  { label: 'AI Agents', href: '/ai-agents', icon: Bot, tint: 'from-purple-500 to-indigo-600', effect: 'breathe' },
  { label: 'Safety', href: '/records-safety', icon: ShieldAlert, tint: 'from-slate-600 to-zinc-800', effect: 'wiggle' },
]

const LATEST_SHELF: { eyebrow: string; title: string; subtitle: string; href: string; bg: string; icon: typeof Sparkles; accent: string; effect: SFSymbolEffect }[] = [
  {
    eyebrow: 'NEW ENGINE',
    title: 'Smart Pay Optimiser',
    subtitle: 'Instant rupee-exact ranking across every card, UPI rail, and offer.',
    href: '/analyse',
    bg: 'from-rose-200 via-pink-100 to-rose-300 dark:from-rose-950/90 dark:via-fuchsia-950/80 dark:to-pink-900/70',
    icon: Sparkles,
    accent: 'text-rose-700 dark:text-rose-300',
    effect: 'breathe',
  },
  {
    eyebrow: 'SPATIAL 3D',
    title: '3D Metal Card Wallet',
    subtitle: 'Interactive WebGL2 titanium & obsidian card previews with zero CVV storage.',
    href: '/wallet',
    bg: 'from-sky-200 via-blue-100 to-cyan-200 dark:from-sky-950/90 dark:via-blue-950/85 dark:to-cyan-900/70',
    icon: Wallet,
    accent: 'text-sky-700 dark:text-sky-300',
    effect: 'tilt',
  },
  {
    eyebrow: '13 GLOBAL CARDS',
    title: 'Global Card Catalog',
    subtitle: 'Compare India, US, UK, Canada, Australia, Singapore & EU cards side-by-side.',
    href: '/card-catalog',
    bg: 'from-violet-200 via-purple-100 to-indigo-200 dark:from-violet-950/90 dark:via-indigo-950/85 dark:to-purple-900/70',
    icon: Globe2,
    accent: 'text-violet-700 dark:text-violet-300',
    effect: 'rotate',
  },
  {
    eyebrow: 'LIVE VERIFIED',
    title: 'Offer Discovery Hub',
    subtitle: 'Official bank discounts, cashback caps, and direct issuer offer pages.',
    href: '/offers',
    bg: 'from-emerald-200 via-teal-100 to-green-200 dark:from-emerald-950/90 dark:via-teal-950/85 dark:to-emerald-900/70',
    icon: Tag,
    accent: 'text-emerald-700 dark:text-emerald-300',
    effect: 'swing',
  },
  {
    eyebrow: 'TRANSPARENT MATH',
    title: 'EMI True-Cost Engine',
    subtitle: 'Uncover hidden 18% GST on interest, processing fees & lost reward points.',
    href: '/emi',
    bg: 'from-amber-200 via-yellow-100 to-orange-200 dark:from-amber-950/90 dark:via-orange-950/80 dark:to-yellow-900/70',
    icon: Calculator,
    accent: 'text-amber-800 dark:text-amber-300',
    effect: 'draw',
  },
  {
    eyebrow: 'MULTI-AGENT AI',
    title: 'Grounded AI Router',
    subtitle: 'Deterministic financial math backed by OpenAI, Claude, Gemini & multi-tier verification.',
    href: '/ai-agents',
    bg: 'from-cyan-200 via-sky-100 to-indigo-200 dark:from-cyan-950/90 dark:via-slate-900/90 dark:to-indigo-950/85',
    icon: Bot,
    accent: 'text-cyan-800 dark:text-cyan-300',
    effect: 'breathe',
  },
]

const ONLY_AT_SMARTCARD = [
  {
    eyebrow: 'NO-COST EMI AUDIT',
    title: 'See the true cost of every EMI — including 18% GST and processing fees.',
    href: '/emi',
    bg: 'from-indigo-600 to-purple-700 text-white',
    pillBg: 'bg-white text-indigo-700',
  },
  {
    eyebrow: 'ZERO-KNOWLEDGE PRIVACY',
    title: 'Zero CVV. Zero PIN. Zero full card numbers ever collected or stored.',
    href: '/trust?tab=privacy',
    bg: 'from-emerald-600 to-teal-700 text-white',
    pillBg: 'bg-white text-emerald-700',
  },
  {
    eyebrow: 'CONSUMER AUTH SUITE',
    title: 'Sign in with Passkeys, Quick PIN, Recovery Codes, TOTP 2FA, or Guest Mode.',
    href: '/auth',
    bg: 'from-sky-600 to-blue-700 text-white',
    pillBg: 'bg-white text-sky-700',
  },
  {
    eyebrow: 'OFFER AUTHENTICITY',
    title: 'Plain-English T&C translation and official source verification on every deal.',
    href: '/trust?tab=authenticity',
    bg: 'from-amber-500 to-orange-600 text-white',
    pillBg: 'bg-white text-orange-700',
  },
  {
    eyebrow: 'PRODUCTION RESILIENCE',
    title: 'Encrypted 3-hour PostgreSQL 18 backups with GFS retention & restore drills.',
    href: '/records-safety',
    bg: 'from-rose-600 to-pink-700 text-white',
    pillBg: 'bg-white text-rose-700',
  },
]

function CarouselShelf({
  id,
  headingLead,
  headingRest,
  children,
}: {
  id: string
  headingLead: string
  headingRest: string
  children: React.ReactNode
}) {
  const scroller = useRef<HTMLDivElement>(null)

  const scrollBy = (dir: -1 | 1) => {
    const el = scroller.current
    if (!el) return
    const [first, second] = Array.from(el.children)
    if (!second) return
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * step, behavior: reduced ? 'instant' : 'smooth' })
  }

  return (
    <section aria-labelledby={id} className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
      <div className="mb-5 text-left">
        <h2 id={id} className="text-2xl font-semibold leading-tight tracking-[-0.028em] sm:text-[28px]">
          {headingLead}
        </h2>
        <p className="mt-1 text-base leading-snug text-[rgb(var(--text-secondary))] sm:text-lg">
          {headingRest}
        </p>
      </div>

      <div
        ref={scroller}
        className="grid grid-flow-col auto-cols-[100%] gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-3 sm:gap-5 sm:auto-cols-[calc((100%_-_1.25rem)/2)] lg:auto-cols-[calc((100%_-_2.5rem)/3)] xl:auto-cols-[calc((100%_-_3.75rem)/4)] [&>*]:min-w-0 [&>*]:snap-start"
      >
        {children}
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          aria-label={`Scroll ${headingLead} left`}
          onClick={() => scrollBy(-1)}
          className="w-9 h-9 rounded-full hairline-border bg-[rgb(var(--bg-surface))] hover:bg-black/[0.05] dark:hover:bg-white/[0.10] inline-flex items-center justify-center transition-colors focus-ring cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Scroll ${headingLead} right`}
          onClick={() => scrollBy(1)}
          className="w-9 h-9 rounded-full hairline-border bg-[rgb(var(--bg-surface))] hover:bg-black/[0.05] dark:hover:bg-white/[0.10] inline-flex items-center justify-center transition-colors focus-ring cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}

export default function HomePage() {
  const [liveStatus, setLiveStatus] = useState<'checking' | 'live' | 'offline'>('checking')

  useEffect(() => {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '')
    const healthUrl = apiBase ? `${apiBase}/health` : '/api/v1/health'
    fetch(healthUrl, { cache: 'no-store' })
      .then((res) => setLiveStatus(res.ok ? 'live' : 'offline'))
      .catch(() => setLiveStatus('offline'))
  }, [])

  return (
    <div
      className="relative min-h-screen overflow-x-clip smart-color-canvas text-[rgb(var(--text-primary))]"
        >
      <AppleGlobalNav showOpenAppCta />

      <div className="border-b border-black/[0.08] dark:border-white/[0.10] bg-[#f5f5f7] dark:bg-[#1c1c1e]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 text-center text-xs sm:text-[13px] text-[rgb(var(--text-secondary))]">
          <span>Compare true No-Cost EMI fees, verified bank cashback, and 12 global cards with zero CVV collection.{' '}</span>
          <Link href="/offers" className="inline-flex items-center gap-0.5 font-semibold text-primary-600 dark:text-primary-400 hover:underline">
            Explore live offers <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <section className="relative overflow-hidden bg-[rgb(var(--bg-surface))] text-[rgb(var(--text-primary))]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_78%_32%,rgba(74,142,224,.14),transparent_42%)]" />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 pb-10 pt-14 sm:px-8 sm:pb-14 sm:pt-20 lg:grid-cols-12 lg:gap-8 lg:pt-24">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--separator))]/15 bg-[rgb(var(--text-primary))]/[0.05] px-3.5 py-1.5 text-[11px] font-medium text-[rgb(var(--text-secondary))] backdrop-blur-xl">
              <span className={`h-2 w-2 rounded-full ${liveStatus === 'live' ? 'bg-emerald-400' : liveStatus === 'checking' ? 'bg-amber-300 animate-pulse' : 'bg-white/40'}`} />
              <span>{liveStatus === 'live' ? 'SmartCard AI is ready' : liveStatus === 'checking' ? 'Connecting to SmartCard AI' : 'Payment intelligence, made clear'}</span>
            </div>
            <h1 className="max-w-[760px] text-[clamp(3.25rem,7vw,6.5rem)] font-semibold leading-[0.98] tracking-[-0.065em]">
              SmartCard AI.<br />
              <span className="text-[rgb(var(--text-secondary))]">The smartest way to pay with every card.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[rgb(var(--text-secondary))] sm:text-lg">
              Tilt, flip, and compare your cards in interactive 3D. Get instant rupee-exact cashback routing, No-Cost EMI truth audits, and verified bank offers with zero CVV collection.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/analyse" className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[rgb(var(--text-primary))] px-5 text-sm font-semibold text-[rgb(var(--bg-surface))] hover:opacity-90 focus-ring">
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Launch Smart Pay <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/wallet" className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[rgb(var(--separator))]/20 bg-[rgb(var(--text-primary))]/[0.05] px-5 text-sm font-semibold text-[rgb(var(--text-primary))] transition-colors hover:bg-[rgb(var(--text-primary))]/10 focus-ring">
                <Wallet className="h-4 w-4" aria-hidden="true" /> Open 3D Wallet
              </Link>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs font-medium text-[rgb(var(--text-secondary))]">
              <Link href="/ai-agents" className="inline-flex items-center gap-1 hover:text-[rgb(var(--text-primary))]">Ask an AI Specialist <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
              <Link href="/card-catalog" className="inline-flex items-center gap-1 hover:text-[rgb(var(--text-primary))]">Explore 13 Global Cards <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <Interactive3DHeroStage />
          </div>
        </div>
        <nav aria-label="Explore SmartCard AI tools" className="relative mx-auto flex max-w-7xl gap-4 overflow-x-auto border-t border-[rgb(var(--separator))]/10 px-4 py-5 no-scrollbar sm:gap-6 sm:px-8">
          {CATEGORY_STRIP.map((cat) => {
            const Icon = cat.icon
            return (
              <Link key={cat.href} href={cat.href} className="group flex w-[82px] shrink-0 flex-col items-center gap-2 rounded-xl py-1 text-center focus-ring sm:w-[92px]">
                <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[rgb(var(--separator))]/15 bg-[rgb(var(--text-primary))]/[0.05] text-[rgb(var(--text-primary))] transition-colors group-hover:bg-white/[0.14]">
                  <SFSymbol icon={Icon} scale="medium" weight="medium" effect={cat.effect} />
                </span>
                <span className="text-[11px] font-medium text-[rgb(var(--text-secondary))] group-hover:text-[rgb(var(--text-primary))]">{cat.label}</span>
              </Link>
            )
          })}
        </nav>
      </section>

      <section className="bg-[rgb(var(--bg-canvas))] py-14 sm:py-20" aria-labelledby="shelf-latest">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[rgb(var(--text-tertiary))]">One clear view</p>
              <h2 id="shelf-latest" className="max-w-3xl text-3xl font-semibold leading-tight tracking-[-0.04em] text-[rgb(var(--text-primary))] sm:text-5xl">The latest. <span className="text-[rgb(var(--text-secondary))]">Everything working better together.</span></h2>
            </div>
            <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:underline">Explore your dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
          <div className="grid auto-rows-fr grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {LATEST_SHELF.map((item, index) => {
              const Icon = item.icon
              return (
                <Link key={item.title} href={item.href} className={`group flex min-h-[260px] flex-col justify-between rounded-[18px] border border-black/[0.06] bg-[rgb(var(--bg-surface))] p-6 text-[rgb(var(--text-primary))] transition-transform duration-200 hover:-translate-y-1 focus-ring ${index === 0 ? 'md:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[340px]' : index === 3 ? 'md:col-span-2 lg:col-span-1' : ''}`}>
                  <div className="space-y-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[rgb(var(--text-secondary))]">{item.eyebrow}</p>
                    <h3 className="max-w-sm text-2xl font-semibold leading-tight tracking-[-0.035em]">{item.title}</h3>
                    <p className="max-w-sm text-sm leading-relaxed text-[rgb(var(--text-secondary))]">{item.subtitle}</p>
                  </div>
                  <div className="mt-7 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgb(var(--bg-canvas))] text-primary-600"><SFSymbol icon={Icon} scale="medium" weight="medium" effect={item.effect} /></span>
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary-600">Discover <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
                  </div>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="bg-[rgb(var(--bg-canvas))] text-[rgb(var(--text-primary))] py-8 sm:py-12" aria-label="Featured payment cards">
      {/* Featured cards: issuer terms, fees and rewards at a glance. */}
      <CarouselShelf
        id="shelf-cards"
        headingLead="Featured cards."
        headingRest="Verified issuer benefits, fees & live terms."
      >
        {CATALOG_CARDS.slice(0, 8).map((card) => (
          <InteractiveTiltCard
            key={card.id}
            className="h-full rounded-[26px]"
            glareColor="rgba(125, 211, 252, 0.24)"
          >
          <div
            className="w-full h-full rounded-[26px] p-5 bg-[rgb(var(--bg-surface))] hairline-border data-card flex flex-col justify-between gap-4 shadow-card"
          >
            <div className="space-y-3">
              {/* Metallic Card Swatch Preview */}
              <div
                className="h-32 rounded-[18px] p-4 text-white flex flex-col justify-between relative overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${card.finish} 0%, #1e293b 65%, ${card.finish} 100%)`,
                }}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold opacity-85">
                  <span>{card.issuer}</span>
                  <span>{card.network}</span>
                </div>
                <div>
                  <p className="text-xs opacity-75">{card.market}</p>
                  <p className="font-semibold text-sm leading-snug line-clamp-1">{card.name}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-black/15" style={{ backgroundColor: card.finish }} />
                <span className="text-[11px] font-semibold text-primary-600 dark:text-primary-400">
                  {card.market}
                </span>
              </div>

              <div>
                <h3 className="text-base font-semibold tracking-tight break-words">{card.name}</h3>
                <p className="text-xs text-[rgb(var(--text-secondary))] mt-1 line-clamp-2">
                  {card.benefits}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[rgb(var(--separator)/var(--separator-alpha))] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold break-words">{card.fee}</p>
                <a
                  href={card.terms}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-primary-600 dark:text-primary-400 hover:underline"
                >
                  Official terms <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
              <Link
                href="/card-catalog"
                aria-label={`Inspect ${card.name} in 3D Catalog`}
                className="w-8 h-8 rounded-full bg-black/[0.06] dark:bg-white/[0.10] hover:bg-primary-600 hover:text-white inline-flex items-center justify-center transition-colors shrink-0 focus-ring"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
          </InteractiveTiltCard>
        ))}
      </CarouselShelf>
      </section>

      <section className="bg-[rgb(var(--bg-surface))] py-14 text-[rgb(var(--text-primary))] sm:py-20" aria-labelledby="shelf-only">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[rgb(var(--text-secondary))]">Designed around real life</p>
          <h2 id="shelf-only" className="mb-8 max-w-3xl text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">Only at SmartCard AI. <span className="text-[rgb(var(--text-secondary))]">The total package.</span></h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ONLY_AT_SMARTCARD.map((item) => (
              <Link key={item.eyebrow} href={item.href} className="group flex min-h-[205px] flex-col justify-between rounded-[18px] border border-[rgb(var(--separator))]/10 bg-[rgb(var(--bg-canvas))] p-6 transition-colors hover:bg-[rgb(var(--text-primary))]/10 focus-ring">
                <div className="space-y-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[rgb(var(--text-secondary))]">{item.eyebrow}</p>
                  <h3 className="text-lg font-medium leading-snug tracking-[-0.02em] text-[rgb(var(--text-secondary))]">{item.title}</h3>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-sky-700 dark:text-sky-400">Learn more <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Bento feature grid — Apple.com asymmetric tile rhythm */}
      <BentoGrid />

      {/* Quick Links Pill Row (Apple Store Style) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-4 pb-8 space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">Quick Links</h2>
        <div className="flex flex-wrap gap-2.5">
          {[
            { label: 'Smart Pay Optimiser', href: '/analyse' },
            { label: '3D Metal Wallet', href: '/wallet' },
            { label: 'Card Catalog', href: '/card-catalog' },
            { label: 'Trust & Proof', href: '/trust' },
            { label: 'EMI Calculator', href: '/emi' },
            { label: 'Sign In / Passkeys', href: '/auth' },
          ].map((pill) => (
            <Link
              key={pill.href}
              href={pill.href}
              className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-full hairline-border bg-[rgb(var(--bg-surface))] hover:bg-black/[0.05] dark:hover:bg-white/[0.10] text-xs sm:text-[13px] font-medium transition-colors focus-ring"
            >
              {pill.label}
              <ArrowRight className="w-3 h-3 opacity-60" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      {/* Apple-Style Multi-Column Directory Footer */}
      <footer className="border-t border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-surface)/0.65)] pb-24 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 text-xs">
            {[
              {
                title: 'Explore',
                links: [
                  { label: 'Dashboard', href: '/dashboard' },
                  { label: 'Smart Pay', href: '/analyse' },
                  { label: '3D Wallet', href: '/wallet' },
                  { label: 'Card Catalog', href: '/card-catalog' },
                  { label: 'Live Offers', href: '/offers' },
                ],
              },
              {
                title: 'Savings & Labs',
                links: [
                  { label: 'Rewards', href: '/rewards' },
                  { label: 'EMI Intel', href: '/emi' },
                  { label: 'Analytics', href: '/analytics' },
                  { label: 'Checkout Lab', href: '/checkout-lab' },
                  { label: 'Financial Lab', href: '/financial-lab' },
                ],
              },
              {
                title: 'Safety & Trust',
                links: [
                  { label: 'Trust & Proof', href: '/trust' },
                  { label: 'Records & Safety', href: '/records-safety' },
                  { label: 'Privacy Footprint', href: '/trust?tab=privacy' },
                  { label: 'Knowledge Hub', href: '/learn' },
                ],
              },
              {
                title: 'AI & Ecosystem',
                links: [
                  { label: 'AI Router & Agents', href: '/ai-agents' },
                  { label: 'Ecosystem Graph', href: '/ecosystem' },
                  { label: 'Platform Studio', href: '/platform-studio' },
                  { label: 'Innovation Lab', href: '/innovation-lab' },
                ],
              },
              {
                title: 'Account',
                links: [
                  { label: 'Sign In', href: '/auth' },
                  { label: 'Profile', href: '/profile' },
                  { label: 'Settings', href: '/settings' },
                  { label: 'Privacy Controls', href: '/settings/privacy' },
                ],
              },
            ].map((col) => (
              <div key={col.title} className="space-y-2.5">
                <p className="font-semibold text-[rgb(var(--text-primary))]">{col.title}</p>
                <ul className="space-y-1.5 text-[rgb(var(--text-secondary))]">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="hover:text-[rgb(var(--text-primary))] hover:underline">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[rgb(var(--separator)/var(--separator-alpha))] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[rgb(var(--text-tertiary))]">
            <p className="inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3" aria-hidden="true" />
              SmartCard AI · Zero CVV, Zero PIN, Zero Full Card Numbers.
            </p>
            <p>Deterministic Payment Intelligence · India &amp; Global</p>
          </div>
        </div>
      </footer>

      {/* Phone-Only Bottom Liquid Glass Dynamic Island for Store Home */}
      <nav
        aria-label="Mobile home navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 max-w-[440px] mx-auto safe-pb"
      >
        <div className="smart-spatial-dock rounded-full p-1.5 grid grid-cols-4 items-center text-center shadow-card">
          {[
            { href: '/dashboard', label: 'Home', icon: Sparkles },
            { href: '/analyse', label: 'Smart Pay', icon: Calculator },
            { href: '/wallet', label: 'Wallet', icon: Wallet },
            { href: '/offers', label: 'Offers', icon: Tag },
          ].map((item) => {
            const NavIcon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-full text-[10px] font-semibold text-[rgb(var(--text-primary))] hover:bg-black/[0.06] dark:hover:bg-white/[0.10]"
              >
                <NavIcon className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
