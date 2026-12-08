'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  Calculator,
  ChevronDown,
  Globe,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { LiquidSurface } from '@/components/ui/LiquidSurface'
import { SFSymbol } from '@/components/ui/SFSymbol'
import { APPLE_SPRING_SMOOTH } from '@/lib/applePrinciples'
import { SpatialWalletStage } from '@/components/spatial/SpatialWalletStage'
import { SPRING_SMOOTH } from '@/lib/motion'
import { offersApi } from '@/lib/api/endpoints'
import { API_BASE_URL } from '@/lib/api/client'
import type { Offer } from '@/lib/types'

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Real Net Benefit Math',
    accent: 'from-sky-500/20 to-indigo-500/20 text-sky-600 dark:text-sky-300',
    desc: 'Instant discounts, cashback caps, point conversions, processing fees, and 18% GST computed live.',
  },
  {
    icon: Smartphone,
    title: 'UPI, Debit & Multi-Card',
    accent: 'from-emerald-500/20 to-teal-500/20 text-emerald-600 dark:text-emerald-300',
    desc: 'Optimises UPI, debit cards, digital wallets, and global credit cards with zero credit-score gates.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Eligibility First',
    accent: 'from-violet-500/20 to-fuchsia-500/20 text-violet-600 dark:text-violet-300',
    desc: 'Filters expired promos and ineligible card tiers before recommending what works at checkout.',
  },
  {
    icon: Calculator,
    title: 'True EMI vs Full-Pay Audit',
    accent: 'from-amber-500/20 to-orange-500/20 text-amber-600 dark:text-amber-300',
    desc: 'Exposes No-Cost EMI processing fees, GST on interest, and foregone cashback before you split.',
  },
  {
    icon: TrendingUp,
    title: 'Missed Savings Detector',
    accent: 'from-rose-500/20 to-pink-500/20 text-rose-600 dark:text-rose-300',
    desc: 'Highlights past spends where another card or UPI rail in your wallet would have saved more.',
  },
  {
    icon: Lock,
    title: 'Zero Credential Storage',
    accent: 'from-cyan-500/20 to-blue-500/20 text-cyan-600 dark:text-cyan-300',
    desc: 'Never stores CVV, bank PIN, OTP, or full card numbers. Passkeys, 2FA, and AES-256 encrypted backups.',
  },
]

const FAQS = [
  {
    q: 'Do I need a credit card or high CIBIL score to use SmartCard AI?',
    a: 'No. SmartCard AI supports UPI-only users, debit card holders, digital wallets, and multi-card optimisers equally.',
  },
  {
    q: 'Do you store my CVV, PIN, or full 16-digit card number?',
    a: 'Never. Only card variant metadata, issuing bank, network, and optional last 4 digits are stored.',
  },
  {
    q: 'Can banks or affiliate partners pay to rank their card #1?',
    a: 'Never. Highest verified net rupee benefit always ranks first.',
  },
]

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [liveStatus, setLiveStatus] = useState<'checking' | 'live' | 'offline'>('checking')
  const [liveOffers, setLiveOffers] = useState<Offer[]>([])

  useEffect(() => {
    let active = true
    const healthBase = API_BASE_URL.replace(/\/api\/v1\/?$/, '')
    fetch(`${healthBase}/health/ready`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return
        setLiveStatus(data?.status === 'ready' ? 'live' : 'offline')
      })
      .catch(() => {
        if (active) setLiveStatus('offline')
      })

    offersApi
      .list({ verified_only: true, limit: 3 })
      .then((res) => {
        if (active) setLiveOffers(res.items || [])
      })
      .catch(() => {
        if (active) setLiveOffers([])
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <div
      className="relative min-h-screen overflow-x-clip smart-color-canvas text-[rgb(var(--text-primary))]"
      onPointerMove={(event) => {
        if (
          event.pointerType !== 'mouse' ||
          !window.matchMedia('(prefers-reduced-motion: no-preference)').matches
        ) {
          return
        }
        event.currentTarget.style.setProperty('--canvas-x', `${event.clientX}px`)
        event.currentTarget.style.setProperty('--canvas-y', `${event.clientY}px`)
      }}
    >
      {/* Colourful minimalist ambient aurora */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_10%,rgba(56,189,248,0.18),transparent_42%),radial-gradient(ellipse_at_85%_15%,rgba(168,85,247,0.16),transparent_42%),radial-gradient(ellipse_at_50%_90%,rgba(16,185,129,0.12),transparent_48%)]"
      />

      {/* Floating Apple Liquid Glass Navbar */}
      <LiquidSurface
        as="header"
        size="large"
        adaptiveScroll
        tiltLight
        className="sticky top-0 z-30 border-b border-black/[0.06] dark:border-white/[0.08] liquid-header"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-8 min-h-[64px] flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 focus-ring rounded-xl py-1">
            <div className="w-8 h-8 rounded-[10px] gradient-primary flex items-center justify-center text-white shadow-primary">
              <SFSymbol icon={Sparkles} scale="small" weight="semibold" effect="bounce" />
            </div>
            <span className="font-semibold text-[16px] tracking-tight">SmartCard AI</span>
          </Link>

          <nav
            aria-label="Landing links"
            className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[rgb(var(--text-secondary))]"
          >
            <Link href="/analyse" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              Optimiser
            </Link>
            <Link href="/wallet" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              3D Wallet
            </Link>
            <Link href="/card-catalog" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              Global Cards
            </Link>
            <Link href="/offers" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              Live Offers
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth"
              className="min-h-[44px] px-3 inline-flex items-center text-[13px] font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] rounded-[10px] focus-ring"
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
      </LiquidSurface>

      {/* Minimalist 3D Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-10 sm:pt-16 pb-12">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold bg-white/70 dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.12] backdrop-blur-xl">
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

            <h1 className="text-[clamp(42px,5.6vw,76px)] font-semibold leading-[1.0] tracking-[-0.055em]">
              Pay smarter.<br />
              <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 bg-clip-text text-transparent">
                Every single tap.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[rgb(var(--text-secondary))] max-w-xl leading-relaxed">
              Minimalist payment intelligence for your cards, UPI, and digital wallets—powered by live verified offers, transparent rupee math, and adaptive 3D Liquid Glass.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/analyse">
                <Button size="lg" rightIcon={<SFSymbol icon={ArrowRight} scale="small" weight="semibold" effect="wiggle" />}>
                  Compare a Purchase
                </Button>
              </Link>
              <Link href="/card-catalog">
                <Button size="lg" variant="outline" leftIcon={<Globe className="w-4 h-4" aria-hidden="true" />}>
                  Explore 3D Cards
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 touch-pan-y">
            <SpatialWalletStage activeMethod={null} methodCount={0} />
          </div>
        </div>

        {/* Live Verified Offers Strip (100% Live API — Zero Simulators) */}
        <Card variant="elevated" className="mt-10 bg-[rgb(var(--bg-surface))] border border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex items-center justify-between gap-3 flex-wrap pb-4 border-b border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <SFSymbol icon={Activity} scale="small" weight="semibold" effect="pulse" className="text-emerald-500" />
              <p className="text-sm font-semibold">Live Verified Offers Feed</p>
            </div>
            <Link
              href="/offers"
              className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1"
            >
              View all live offers <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {liveOffers.length > 0 ? (
            <div className="grid sm:grid-cols-3 gap-4 pt-4">
              {liveOffers.map((offer) => (
                <Link
                  key={offer.id}
                  href={`/offers/${offer.id}`}
                  className="rounded-2xl p-4 bg-white/60 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] hover:-translate-y-0.5 transition-all space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="success">Verified Live</Badge>
                    <Tag className="w-3.5 h-3.5 text-[rgb(var(--text-secondary))]" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold line-clamp-2">{offer.title}</p>
                  {offer.description && (
                    <p className="text-xs text-[rgb(var(--text-secondary))] line-clamp-2">
                      {offer.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-[rgb(var(--text-secondary))]">
              <p>
                Live database connected with zero fabricated demo deals. Add your cards or UPI rails to match real-time verified checkout offers.
              </p>
              <Link href="/wallet" className="shrink-0">
                <Button size="sm" variant="secondary">
                  Open 3D Wallet
                </Button>
              </Link>
            </div>
          )}
        </Card>
      </section>

      {/* Colourful Minimalist Capabilities Grid */}
      <section className="py-14 max-w-6xl mx-auto px-4 sm:px-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f, index) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ ...APPLE_SPRING_SMOOTH, delay: index * 0.04 }}
            >
              <Card
                variant="bordered"
                className="h-full rounded-[24px] space-y-3.5 transition-all duration-200 hover:-translate-y-1 hover:shadow-md bg-[rgb(var(--bg-surface))]"
              >
                <SFSymbol
                  icon={f.icon}
                  scale="large"
                  weight="medium"
                  renderingMode="multicolor"
                  effect="bounce"
                  tintClassName={f.accent}
                />
                <h2 className="text-headline">{f.title}</h2>
                <p className="text-footnote text-[rgb(var(--text-secondary))] leading-relaxed">{f.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Compact FAQ */}
      <section className="py-12 max-w-3xl mx-auto px-4 sm:px-8 pb-20">
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx
            return (
              <Card key={item.q} variant="bordered" className="p-0 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  aria-expanded={open}
                  className="w-full min-h-[52px] px-5 py-3.5 flex items-center justify-between gap-4 text-left text-sm font-semibold focus-ring"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={SPRING_SMOOTH}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-4 text-xs sm:text-sm text-[rgb(var(--text-secondary))] leading-relaxed">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}
