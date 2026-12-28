'use client'

import Link from 'next/link'
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'
import {
  ArrowRight,
  Calculator,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Tag,
  Wallet,
} from 'lucide-react'

interface BentoTile {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  href: string
  icon: typeof Sparkles
  accent: string
  surface: 'canvas' | 'parchment' | 'dark'
}

/**
 * Apple.com-style bento feature grid.
 *
 * Design tokens (DESIGN.md):
 * - Single interactive accent: Action Blue #0066cc
 * - Surfaces: canvas #ffffff, parchment #f5f5f7, near-black #272729
 * - Cards: hairline border, rounded-lg (18px), padding 24px, NO card shadow
 * - Headings: negative letter-spacing ("Apple tight"), body 17px
 * - Reduced motion: all animations deferred to prefers-reduced-motion: no-preference
 */
const BENTO_TILES: BentoTile[] = [
  {
    id: 'smart-pay',
    eyebrow: 'Smart Pay Optimiser',
    title: 'Instant rupee-exact ranking',
    subtitle: 'Compare true net savings across every card, UPI rail, and offer before you pay.',
    href: '/analyse',
    icon: Sparkles,
    accent: 'text-primary-600 dark:text-primary-400 border-primary-600/20',
    surface: 'canvas',
  },
  {
    id: 'metal-wallet',
    eyebrow: '3D Metal Card Wallet',
    title: 'Titanium & obsidian previews',
    subtitle: 'Tilt, flip, and compare your cards in interactive WebGL2 with zero CVV storage.',
    href: '/wallet',
    icon: Wallet,
    accent: 'text-indigo-600 dark:text-indigo-400 border-indigo-600/20',
    surface: 'parchment',
  },
  {
    id: 'card-catalog',
    eyebrow: 'Global Card Catalog',
    title: '13 cards, 6 markets side by side',
    subtitle: 'India, US, UK, Canada, Australia, Singapore & EU issuer terms and fees.',
    href: '/card-catalog',
    icon: CreditCard,
    accent: 'text-violet-600 dark:text-violet-400 border-violet-600/20',
    surface: 'canvas',
  },
  {
    id: 'live-offers',
    eyebrow: 'Live Verified Offers',
    title: 'Official bank cashback & discounts',
    subtitle: 'Direct issuer offer pages with authenticity verification on every deal.',
    href: '/offers',
    icon: Tag,
    accent: 'text-emerald-600 dark:text-emerald-400 border-emerald-600/20',
    surface: 'parchment',
  },
  {
    id: 'emi',
    eyebrow: 'EMI True-Cost Engine',
    title: 'Uncover the real cost of EMI',
    subtitle: 'Transparent 18% GST, processing fees, and lost reward points — no hidden math.',
    href: '/emi',
    icon: Calculator,
    accent: 'text-amber-600 dark:text-amber-400 border-amber-600/20',
    surface: 'dark',
  },
  {
    id: 'privacy',
    eyebrow: 'Zero-CVV Privacy Guarantee',
    title: 'Zero CVV. Zero PIN. Zero card numbers.',
    subtitle: 'Never collected, never stored. Sign in with Passkeys, Quick PIN, or Guest Mode.',
    href: '/trust?tab=privacy',
    icon: ShieldCheck,
    accent: 'text-teal-600 dark:text-teal-400 border-teal-600/20',
    surface: 'dark',
  },
]

export function BentoGrid() {
  const reduceMotion = useHydratedReducedMotion()

  return (
    <section
      aria-labelledby="bento-heading"
      className="relative py-20 sm:py-28 border-y border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-canvas))]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8">
        <div className="mx-auto max-w-2xl mb-16 text-center">
          <h2 id="bento-heading" className="text-[clamp(1.75rem,4vw,2.625rem)] font-semibold tracking-[-0.04em] leading-tight text-[rgb(var(--text-primary))] sm:text-[3.125rem]">
            Built around how you actually pay.
          </h2>
          <p className="mt-4 max-w-xl mx-auto text-base leading-relaxed text-[rgb(var(--text-secondary))] sm:text-lg">
            One clear view of every card, rail, and offer — no fine print, no hidden fees.
          </p>
        </div>

        {/* Bento grid: asymmetric tiles on desktop, single-column stack on mobile. */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8"
          style={{ gridTemplateRows: 'repeat(2, minmax(220px, auto))' }}
        >
          {BENTO_TILES.map((tile, index) => {
            const isDark = tile.surface === 'dark'
            const isParchment = tile.surface === 'parchment'
            const spanRow = index === 0 || index === 3 ? 'span 2' : 'auto'
            return (
              <Link
                key={tile.id}
                href={tile.href}
                className={`group relative flex flex-col rounded-lg border p-6 transition-colors duration-300 ease-out focus-ring min-h-[220px] ${
                  isDark
                    ? 'bg-[#272729] border-white/10 dark:border-white/10 hover:border-primary-400/50'
                    : isParchment
                    ? 'bg-[#f5f5f7] dark:bg-[#2a2a2c] border-black/[0.06] dark:border-white/[0.08] hover:border-primary-600/30'
                    : 'bg-white dark:bg-[#1a1a1e] border-black/[0.06] dark:border-white/[0.08] hover:border-primary-600/30'
                } ${tile.accent}`}
                aria-label={tile.title}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.7] dark:bg-white/[0.12] border border-white/[0.2] dark:border-white/10 mb-4 group-hover:scale-105 transition-transform duration-200 ${reduceMotion ? 'duration-0' : ''}">
                  <tile.icon
                    className={`w-5 h-5 ${tile.accent.replace('text-', 'text-').replace('border-', '')}`}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[rgb(var(--text-tertiary))] mb-2">
                  {tile.eyebrow}
                </p>
                <h3 className="text-xl sm:text-2xl font-semibold tracking-[-0.03em] leading-tight text-[rgb(var(--text-primary))] mb-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                  {tile.title}
                </h3>
                <p className="text-sm leading-relaxed text-[rgb(var(--text-secondary))] mt-auto">
                  {tile.subtitle}
                </p>
                <span className="mt-6 inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-primary-600 dark:text-primary-400">
                  Explore {tile.title}
                  <ArrowRight className="w-3.5 h-3.5 translate-x-0 group-hover:translate-x-1 transition-transform ${reduceMotion ? 'duration-0' : 'duration-200'}" aria-hidden="true" />
                </span>
              </Link>
            )
          })}
        </div>

        <p className="mt-12 text-xs text-[rgb(var(--text-tertiary))] text-center">
          SmartCard AI · Deterministic payment intelligence · India &amp; Global
        </p>
      </div>
    </section>
  )
}
