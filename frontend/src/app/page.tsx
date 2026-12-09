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
    const amount = Math.max(320, Math.round(el.clientWidth * 0.72))
    el.scrollBy({ left: dir * amount, behavior: 'smooth' })
  }

  return (
    <section aria-labelledby={id} className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
      <div className="flex items-end justify-between gap-4 mb-5">
        <h2 id={id} className="text-2xl sm:text-[28px] font-semibold tracking-[-0.028em] leading-tight">
          <span className="bg-gradient-to-r from-sky-600 via-indigo-600 to-fuchsia-600 dark:from-sky-400 dark:via-indigo-400 dark:to-fuchsia-400 bg-clip-text text-transparent">
            {headingLead}
          </span>{' '}
          <span className="text-[rgb(var(--text-secondary))] font-semibold">{headingRest}</span>
        </h2>
      </div>

      <div
        ref={scroller}
        className="flex gap-4 sm:gap-5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-3 -mx-4 px-4 sm:mx-0 sm:px-0"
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

      {/* Offer Ribbon Banner (Apple Store Top Strip) */}
      <div className="border-b border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-surface)/0.75)] dark:bg-[rgb(var(--bg-surface)/0.65)] backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2.5 text-center text-xs sm:text-[13px] text-[rgb(var(--text-secondary))]">
          <span>
            Compare true No-Cost EMI fees, verified bank cashback, and 12 global cards with zero CVV collection.{' '}
          </span>
          <Link
            href="/offers"
            className="inline-flex items-center gap-0.5 font-semibold text-primary-600 dark:text-primary-400 hover:underline"
          >
            Explore live offers <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Colourful Interactive 3D Hero Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-semibold hairline-border bg-[rgb(var(--bg-surface)/0.85)] shadow-sm">
              <span
                className={`w-2 h-2 rounded-full ${
                  liveStatus === 'live'
                    ? 'bg-emerald-500 animate-pulse'
                    : liveStatus === 'checking'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-slate-400'
                }`}
              />
              <span>
                {liveStatus === 'live'
                  ? 'Live Production · PostgreSQL 18 Connected'
                  : liveStatus === 'checking'
                    ? 'Connecting to live deployment...'
                    : 'SmartCard AI Platform'}
              </span>
            </div>

            <h1 className="text-[clamp(38px,5.2vw,64px)] font-semibold leading-[1.03] tracking-[-0.045em]">
              <span className="bg-gradient-to-r from-sky-500 via-violet-600 to-fuchsia-500 dark:from-sky-400 dark:via-violet-400 dark:to-fuchsia-400 bg-clip-text text-transparent">
                SmartCard AI.
              </span>{' '}
              <span className="text-[rgb(var(--text-primary))]">
                The smartest way to pay with every card.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[rgb(var(--text-secondary))] max-w-xl leading-relaxed">
              Tilt, flip, and compare your cards in interactive 3D. Get instant rupee-exact cashback routing, No-Cost EMI truth audits, and verified bank offers with zero CVV collection.
            </p>

            {/* Colourful Interactive Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/analyse"
                className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-full bg-gradient-to-r from-sky-500 via-indigo-600 to-fuchsia-600 hover:brightness-110 text-white text-sm font-semibold shadow-[0_12px_28px_-8px_rgba(99,102,241,0.65)] transition-all hover:-translate-y-0.5 focus-ring"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Launch Smart Pay</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/wallet"
                className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-full hairline-border bg-[rgb(var(--bg-surface)/0.9)] hover:bg-[rgb(var(--bg-surface))] text-sm font-semibold text-[rgb(var(--text-primary))] shadow-sm transition-all hover:-translate-y-0.5 focus-ring"
              >
                <Wallet className="w-4 h-4 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
                <span>Open 3D Wallet</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-[rgb(var(--text-secondary))]">
              <Link
                href="/ai-agents"
                className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline"
              >
                Ask an AI Specialist <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/card-catalog"
                className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 hover:underline"
              >
                Explore 13 Global Cards <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right: Live 3D Interactive Credit Card Stage */}
          <div className="lg:col-span-6">
            <Interactive3DHeroStage />
          </div>
        </div>

        {/* Horizontal Category Icon Strip (Apple Store Product Row) */}
        <div className="mt-8 flex items-center gap-4 sm:gap-6 overflow-x-auto no-scrollbar pb-2">
          {CATEGORY_STRIP.map((cat) => {
            const Icon = cat.icon
            return (
              <Link
                key={cat.href}
                href={cat.href}
                className="group shrink-0 flex flex-col items-center gap-2 w-[82px] sm:w-[92px] text-center focus-ring rounded-2xl py-1.5"
              >
                <div
                  className={`w-14 h-14 rounded-[18px] bg-gradient-to-br ${cat.tint} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform duration-200`}
                >
                  <SFSymbol icon={Icon} scale="large" weight="medium" effect={cat.effect} />
                </div>
                <span className="text-xs font-medium text-[rgb(var(--text-primary))] group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors whitespace-nowrap">
                  {cat.label}
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Shelf 1: The Latest — Colourful Showcase Carousel */}
      <CarouselShelf
        id="shelf-latest"
        headingLead="The latest."
        headingRest="Wonderful and colourful tools."
      >
        {LATEST_SHELF.map((item) => {
          const Icon = item.icon
          return (
            <InteractiveTiltCard
              key={item.title}
              className="snap-start rounded-[26px]"
              glareColor="rgba(255, 255, 255, 0.34)"
            >
            <Link
              href={item.href}
              className={`w-[84vw] max-w-[320px] sm:w-[340px] sm:max-w-none min-h-[310px] sm:min-h-[340px] rounded-[26px] p-6 bg-gradient-to-br ${item.bg} hairline-border flex flex-col justify-between group transition-all duration-200 shadow-card focus-ring`}
            >
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                  {item.eyebrow}
                </p>
                <h3 className="text-2xl font-semibold tracking-tight leading-snug">
                  {item.title}
                </h3>
                <p className="text-sm text-[rgb(var(--text-secondary))] leading-relaxed">
                  {item.subtitle}
                </p>
              </div>
              <div className="flex items-end justify-between pt-6">
                <div className={`w-14 h-14 rounded-2xl bg-white/75 dark:bg-white/10 backdrop-blur-md flex items-center justify-center ${item.accent}`}>
                  <SFSymbol icon={Icon} scale="large" weight="semibold" effect={item.effect} renderingMode="gradient" />
                </div>
                <span className="w-9 h-9 rounded-full bg-white/90 dark:bg-white/15 text-[rgb(var(--text-primary))] inline-flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
            </Link>
            </InteractiveTiltCard>
          )
        })}
      </CarouselShelf>

      {/* Shelf 2: Featured Global Cards (Apple Store Product Cards with Colour Swatches) */}
      <CarouselShelf
        id="shelf-cards"
        headingLead="Featured cards."
        headingRest="Verified issuer benefits, fees & live terms."
      >
        {CATALOG_CARDS.slice(0, 8).map((card) => (
          <InteractiveTiltCard
            key={card.id}
            className="snap-start rounded-[26px]"
            glareColor="rgba(125, 211, 252, 0.24)"
          >
          <div
            className="w-[80vw] max-w-[290px] sm:w-[300px] sm:max-w-none rounded-[26px] p-5 bg-[rgb(var(--bg-surface))] hairline-border data-card flex flex-col justify-between gap-4 shadow-card"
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
                <h3 className="text-base font-semibold tracking-tight line-clamp-1">{card.name}</h3>
                <p className="text-xs text-[rgb(var(--text-secondary))] mt-1 line-clamp-2">
                  {card.benefits}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[rgb(var(--separator)/var(--separator-alpha))] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{card.fee}</p>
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

      {/* Shelf 3: Only at SmartCard AI — Bento Package Cards with (+) Pills */}
      <CarouselShelf
        id="shelf-only"
        headingLead="Only at SmartCard AI."
        headingRest="The total package."
      >
        {ONLY_AT_SMARTCARD.map((item) => (
          <Link
            key={item.eyebrow}
            href={item.href}
            className={`snap-start shrink-0 w-[82vw] max-w-[310px] sm:w-[320px] sm:max-w-none min-h-[215px] sm:min-h-[230px] rounded-[26px] p-6 bg-gradient-to-br ${item.bg} flex flex-col justify-between group hover:-translate-y-1 transition-all duration-200 shadow-card focus-ring`}
          >
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                {item.eyebrow}
              </p>
              <h3 className="text-xl font-semibold tracking-tight leading-snug">
                {item.title}
              </h3>
            </div>
            <div className="flex justify-end pt-4">
              <span className={`w-9 h-9 rounded-full ${item.pillBg} inline-flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}>
                <Plus className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </CarouselShelf>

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
        <div className="smart-spatial-dock liquid-surface rounded-full p-1.5 grid grid-cols-4 items-center text-center shadow-card">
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
                className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-full text-[10px] font-semibold text-[rgb(var(--text-primary))] hover:bg-black/[0.06] dark:hover:bg-white/[0.10] transition-colors"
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
