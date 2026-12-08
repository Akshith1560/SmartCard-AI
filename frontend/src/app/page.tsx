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
import { Button } from '@/components/ui/Button'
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

const CATEGORY_STRIP = [
  { label: 'Smart Pay', href: '/analyse', icon: Sparkles, tint: 'from-sky-500 to-blue-600' },
  { label: '3D Wallet', href: '/wallet', icon: Wallet, tint: 'from-indigo-500 to-violet-600' },
  { label: 'Card Catalog', href: '/card-catalog', icon: CreditCard, tint: 'from-fuchsia-500 to-pink-600' },
  { label: 'Live Offers', href: '/offers', icon: Tag, tint: 'from-emerald-500 to-teal-600' },
  { label: 'EMI Intel', href: '/emi', icon: Calculator, tint: 'from-amber-500 to-orange-600' },
  { label: 'Rewards', href: '/rewards', icon: Award, tint: 'from-rose-500 to-red-600' },
  { label: 'Analytics', href: '/analytics', icon: BarChart3, tint: 'from-cyan-500 to-sky-600' },
  { label: 'Trust & Proof', href: '/trust', icon: ShieldCheck, tint: 'from-teal-500 to-emerald-600' },
  { label: 'AI Agents', href: '/ai-agents', icon: Bot, tint: 'from-purple-500 to-indigo-600' },
  { label: 'Safety', href: '/records-safety', icon: ShieldAlert, tint: 'from-slate-600 to-zinc-800' },
]

const LATEST_SHELF = [
  {
    eyebrow: 'NEW ENGINE',
    title: 'Smart Pay Optimiser',
    subtitle: 'Instant rupee-exact ranking across every card, UPI rail, and offer.',
    href: '/analyse',
    bg: 'from-rose-200 via-pink-100 to-rose-300 dark:from-rose-950/90 dark:via-fuchsia-950/80 dark:to-pink-900/70',
    icon: Sparkles,
    accent: 'text-rose-700 dark:text-rose-300',
  },
  {
    eyebrow: 'SPATIAL 3D',
    title: '3D Metal Card Wallet',
    subtitle: 'Interactive WebGL2 titanium & obsidian card previews with zero CVV storage.',
    href: '/wallet',
    bg: 'from-sky-200 via-blue-100 to-cyan-200 dark:from-sky-950/90 dark:via-blue-950/85 dark:to-cyan-900/70',
    icon: Wallet,
    accent: 'text-sky-700 dark:text-sky-300',
  },
  {
    eyebrow: '12 GLOBAL CARDS',
    title: 'Global Card Catalog',
    subtitle: 'Compare India, US, UK, Canada, Australia, Singapore & EU cards side-by-side.',
    href: '/card-catalog',
    bg: 'from-violet-200 via-purple-100 to-indigo-200 dark:from-violet-950/90 dark:via-indigo-950/85 dark:to-purple-900/70',
    icon: Globe2,
    accent: 'text-violet-700 dark:text-violet-300',
  },
  {
    eyebrow: 'LIVE VERIFIED',
    title: 'Offer Discovery Hub',
    subtitle: 'Official bank discounts, cashback caps, and direct issuer offer pages.',
    href: '/offers',
    bg: 'from-emerald-200 via-teal-100 to-green-200 dark:from-emerald-950/90 dark:via-teal-950/85 dark:to-emerald-900/70',
    icon: Tag,
    accent: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    eyebrow: 'TRANSPARENT MATH',
    title: 'EMI True-Cost Engine',
    subtitle: 'Uncover hidden 18% GST on interest, processing fees & lost reward points.',
    href: '/emi',
    bg: 'from-amber-200 via-yellow-100 to-orange-200 dark:from-amber-950/90 dark:via-orange-950/80 dark:to-yellow-900/70',
    icon: Calculator,
    accent: 'text-amber-800 dark:text-amber-300',
  },
  {
    eyebrow: 'MULTI-AGENT AI',
    title: 'Grounded AI Router',
    subtitle: 'Deterministic financial math backed by Gemini & multi-tier verification.',
    href: '/ai-agents',
    bg: 'from-cyan-200 via-sky-100 to-indigo-200 dark:from-cyan-950/90 dark:via-slate-900/90 dark:to-indigo-950/85',
    icon: Bot,
    accent: 'text-cyan-800 dark:text-cyan-300',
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
  const { resolvedTheme, setTheme } = useTheme()
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [liveStatus, setLiveStatus] = useState<'checking' | 'live' | 'offline'>('checking')

  useEffect(() => {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '')
    const healthUrl = apiBase ? `${apiBase}/health` : '/api/v1/health'
    fetch(healthUrl, { cache: 'no-store' })
      .then((res) => setLiveStatus(res.ok ? 'live' : 'offline'))
      .catch(() => setLiveStatus('offline'))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMenu(null)
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const currentMenu = MEGA_MENUS.find((m) => m.id === activeMenu) || null

  const quickSearchItems = [
    ...CATEGORY_STRIP.map((c) => ({ label: c.label, href: c.href, group: 'Workspace' })),
    ...CATALOG_CARDS.map((c) => ({ label: `${c.issuer} ${c.name}`, href: '/card-catalog', group: c.market })),
  ].filter(
    (item) =>
      !searchQuery.trim() ||
      item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      item.group.toLowerCase().includes(searchQuery.trim().toLowerCase())
  )

  return (
    <div
      className="relative min-h-screen overflow-x-clip smart-color-canvas text-[rgb(var(--text-primary))]"
      onMouseLeave={() => setActiveMenu(null)}
    >
      {/* Floating Curved Apple-Style Global Navigation Bar + Full-Width Mega Menu */}
      <div className="sticky top-0 z-40 px-2.5 sm:px-5 pt-2.5">
        <header className="max-w-7xl mx-auto rounded-[20px] liquid-surface shadow-card transition-all">
          <div className="px-4 sm:px-6 min-h-[54px] flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2 focus-ring rounded-xl py-1 shrink-0">
              <div className="w-7 h-7 rounded-[9px] gradient-primary flex items-center justify-center text-white shadow-primary">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <span className="font-semibold text-[15px] tracking-tight">SmartCard AI</span>
            </Link>

            <nav aria-label="Global navigation" className="hidden md:flex items-center gap-1">
              {MEGA_MENUS.map((menu) => {
                const isOpen = activeMenu === menu.id
                return (
                  <button
                    key={menu.id}
                    type="button"
                    onMouseEnter={() => {
                      setSearchOpen(false)
                      setActiveMenu(menu.id)
                    }}
                    onClick={() => {
                      setSearchOpen(false)
                      setActiveMenu(isOpen ? null : menu.id)
                    }}
                    aria-expanded={isOpen}
                    className={`px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors cursor-pointer focus-ring ${
                      isOpen
                        ? 'bg-black/[0.07] dark:bg-white/[0.12] text-[rgb(var(--text-primary))]'
                        : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                    }`}
                  >
                    {menu.label}
                  </button>
                )
              })}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                aria-label="Search SmartCard AI"
                onClick={() => {
                  setActiveMenu(null)
                  setSearchOpen((v) => !v)
                }}
                className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.10] inline-flex items-center justify-center transition-colors focus-ring cursor-pointer"
              >
                {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </button>
              <button
                type="button"
                aria-label="Toggle appearance"
                onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                className="w-9 h-9 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.10] inline-flex items-center justify-center transition-colors focus-ring cursor-pointer"
              >
                <Sun className="w-4 h-4 hidden dark:block" aria-hidden="true" />
                <Moon className="w-4 h-4 block dark:hidden" aria-hidden="true" />
              </button>
              <Link
                href="/auth"
                className="hidden sm:inline-flex items-center px-3 min-h-[36px] text-[13px] font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] rounded-full focus-ring"
              >
                Sign in
              </Link>
              <Link href="/dashboard">
                <Button size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}>
                  Open App
                </Button>
              </Link>
            </div>
          </div>

          {/* Apple-Style Expanding Mega-Menu Flyout */}
          {currentMenu && (
            <div className="border-t border-[rgb(var(--separator)/var(--separator-alpha))] px-6 sm:px-10 py-8 rounded-b-[20px]">
              <div className="grid sm:grid-cols-3 gap-8 max-w-4xl">
                {currentMenu.columns.map((col) => (
                  <div key={col.heading} className="space-y-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[rgb(var(--text-tertiary))]">
                      {col.heading}
                    </p>
                    <ul className="space-y-2">
                      {col.links.map((item) => (
                        <li key={item.href + item.label}>
                          <Link
                            href={item.href}
                            onClick={() => setActiveMenu(null)}
                            className={`block transition-colors hover:text-primary-600 dark:hover:text-primary-400 ${
                              col.large
                                ? 'text-xl font-semibold tracking-tight text-[rgb(var(--text-primary))]'
                                : 'text-sm font-medium text-[rgb(var(--text-secondary))]'
                            }`}
                          >
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Apple-Style Inline Search Flyout */}
          {searchOpen && (
            <div className="border-t border-[rgb(var(--separator)/var(--separator-alpha))] px-6 sm:px-10 py-6 rounded-b-[20px] space-y-4">
              <div className="relative max-w-xl">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[rgb(var(--text-tertiary))]" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tools, cards, EMI calculator, trust & offers..."
                  className="w-full min-h-[44px] rounded-xl control-border bg-[rgb(var(--bg-surface))] pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                />
              </div>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2 max-w-3xl">
                {quickSearchItems.slice(0, 9).map((item) => (
                  <Link
                    key={item.label + item.href}
                    href={item.href}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-sm transition-colors"
                  >
                    <span className="font-medium truncate">{item.label}</span>
                    <span className="text-[11px] text-[rgb(var(--text-tertiary))] shrink-0 ml-2">{item.group}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </header>
      </div>

      {/* Apple-Style Background Blur Scrim When Mega-Menu or Search Is Open */}
      {(currentMenu || searchOpen) && (
        <div
          aria-hidden="true"
          onClick={() => {
            setActiveMenu(null)
            setSearchOpen(false)
          }}
          className="fixed inset-0 z-30 bg-black/15 dark:bg-black/45 backdrop-blur-md transition-opacity"
        />
      )}

      {/* Offer Ribbon Banner (Apple Store Top Strip) */}
      <div className="mt-3 border-y border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-surface)/0.75)] dark:bg-[rgb(var(--bg-surface)/0.65)] backdrop-blur-md">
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

      {/* Apple Store Hero: Bold Left Title + Right Specialist Quick-Help */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12 pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold hairline-border bg-[rgb(var(--bg-surface)/0.85)]">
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
              <span className="bg-gradient-to-r from-sky-600 via-indigo-600 to-fuchsia-600 dark:from-sky-400 dark:via-indigo-400 dark:to-fuchsia-400 bg-clip-text text-transparent">
                SmartCard AI.
              </span>{' '}
              <span className="text-[rgb(var(--text-secondary))]">
                The smartest way to pay with every card.
              </span>
            </h1>
          </div>

          <div className="shrink-0 space-y-2.5 text-sm">
            <p className="font-semibold text-[rgb(var(--text-primary))]">Need payment guidance?</p>
            <div className="flex flex-col gap-1.5">
              <Link
                href="/ai-agents"
                className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 font-medium hover:underline"
              >
                Ask an AI Specialist <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/card-catalog"
                className="inline-flex items-center gap-1 text-primary-600 dark:text-primary-400 font-medium hover:underline"
              >
                Explore 12 Global Cards <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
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
                  <Icon className="w-6 h-6" aria-hidden="true" />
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
            <Link
              key={item.title}
              href={item.href}
              className={`snap-start shrink-0 w-[290px] sm:w-[340px] min-h-[340px] rounded-[26px] p-6 bg-gradient-to-br ${item.bg} hairline-border flex flex-col justify-between group hover:-translate-y-1 transition-all duration-200 shadow-card focus-ring`}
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
                  <Icon className="w-7 h-7" aria-hidden="true" />
                </div>
                <span className="w-9 h-9 rounded-full bg-white/90 dark:bg-white/15 text-[rgb(var(--text-primary))] inline-flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
            </Link>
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
          <div
            key={card.id}
            className="snap-start shrink-0 w-[275px] sm:w-[300px] rounded-[26px] p-5 bg-[rgb(var(--bg-surface))] hairline-border data-card flex flex-col justify-between gap-4 shadow-card"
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
            className={`snap-start shrink-0 w-[285px] sm:w-[320px] min-h-[230px] rounded-[26px] p-6 bg-gradient-to-br ${item.bg} flex flex-col justify-between group hover:-translate-y-1 transition-all duration-200 shadow-card focus-ring`}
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
      <footer className="border-t border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-surface)/0.65)]">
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
    </div>
  )
}
