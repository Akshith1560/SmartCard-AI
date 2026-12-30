'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { getStoredToken } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'
import { useTheme } from 'next-themes'
import { revealTheme } from '@/lib/themeReveal'
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  ChevronLeft,
  Moon,
  Search,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react'
import { cards as CATALOG_CARDS } from '@/app/card-catalog/cards'
import { SFSymbol } from '@/components/ui/SFSymbol'

export interface AppleNavColumn {
  heading: string
  large?: boolean
  links: { label: string; href: string }[]
}

export interface AppleNavCategory {
  id: string
  label: string
  href: string
  columns: AppleNavColumn[]
}

export const APPLE_NAV_CATEGORIES: AppleNavCategory[] = [
  {
    id: 'explore',
    label: 'Explore',
    href: '/dashboard',
    columns: [
      {
        heading: 'Explore SmartCard AI',
        large: true,
        links: [
          { label: 'Store Home', href: '/' },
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
          { label: 'EMI True-Cost Check', href: '/emi' },
          { label: 'Missed Savings Audit', href: '/analytics/missed' },
        ],
      },
      {
        heading: 'Account',
        links: [
          { label: 'Sign In / Passkeys', href: '/auth' },
          { label: 'Onboarding Setup', href: '/onboarding' },
          { label: 'Privacy Controls', href: '/settings/privacy' },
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
        heading: 'Optimise',
        links: [
          { label: 'Smart Pay Optimiser', href: '/analyse' },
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
        heading: 'Analytics',
        links: [
          { label: 'Spending Analytics', href: '/analytics' },
          { label: 'Missed Savings Report', href: '/analytics/missed' },
          { label: 'Ecosystem Graph', href: '/ecosystem' },
        ],
      },
      {
        heading: 'Safety & Vault',
        links: [
          { label: 'Records & Safety Vault', href: '/records-safety' },
          { label: 'Knowledge Hub', href: '/learn' },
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
        heading: 'Ecosystem',
        links: [
          { label: 'Ecosystem Graph', href: '/ecosystem' },
          { label: 'Platform Studio', href: '/platform-studio' },
        ],
      },
    ],
  },
  {
    id: 'support',
    label: 'Support',
    href: '/learn',
    columns: [
      {
        heading: 'Explore Support',
        large: true,
        links: [
          { label: 'Knowledge & Guides', href: '/learn' },
          { label: 'Onboarding Guide', href: '/onboarding' },
          { label: 'Notifications', href: '/notifications' },
          { label: 'Settings & Security', href: '/settings' },
        ],
      },
      {
        heading: 'Account & Privacy',
        links: [
          { label: 'Profile', href: '/profile' },
          { label: 'Privacy Controls', href: '/settings/privacy' },
          { label: 'Sign In / Recovery', href: '/auth' },
        ],
      },
      {
        heading: 'Helpful Topics',
        links: [
          { label: 'Dispute Pack Generator', href: '/trust?tab=dispute' },
          { label: 'T&C Translator', href: '/trust?tab=translator' },
        ],
      },
    ],
  },
]

const APPLE_EASE = [0.22, 1, 0.36, 1] as const

export function AppleGlobalNav({
  showOpenAppCta = false,
  onMobileMenuClick,
  mobileTitle,
}: {
  showOpenAppCta?: boolean
  onMobileMenuClick?: () => void
  mobileTitle?: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const signedIn = useAuthStore((state) => state.isAuthenticated)
  const [accountUnavailable, setAccountUnavailable] = useState(false)
  const checkingAccount = useRef(false)
  const accountHref = signedIn ? '/profile' : '/auth'

  // A reload can leave the first tap ahead of the session check.
  const openAccount = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (signedIn || !getStoredToken()) return
    event.preventDefault()
    if (checkingAccount.current) return
    const link = event.currentTarget
    const origin = window.location.href
    checkingAccount.current = true
    setAccountUnavailable(false)
    try {
      await useAuthStore.getState().initialize()
      if (!link.isConnected || window.location.href !== origin) return
      if (useAuthStore.getState().isAuthenticated) router.push('/profile')
      else if (!getStoredToken()) router.push('/auth')
      else setAccountUnavailable(true)
    } finally {
      checkingAccount.current = false
    }
  }
  const { resolvedTheme, setTheme } = useTheme()
  const reduceMotion = useHydratedReducedMotion()
  const [mounted, setMounted] = useState(false)
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileCategoryId, setMobileCategoryId] = useState<string | null>(null)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearCloseTimer = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }

  const openMenu = (id: string) => {
    clearCloseTimer()
    setSearchOpen(false)
    setActiveMenu(id)
  }

  const scheduleClose = () => {
    clearCloseTimer()
    closeTimer.current = setTimeout(() => {
      setActiveMenu(null)
    }, 110)
  }

  useEffect(() => {
    setMounted(true)
    const restore = () => { void useAuthStore.getState().initialize() }
    restore()
    const syncSession = (event: StorageEvent) => {
      if (event.key === null || event.key === 'smartcard_access_token') restore()
    }
    window.addEventListener('storage', syncSession)
    return () => window.removeEventListener('storage', syncSession)
  }, [])

  // Close curtain on route navigation or Escape key
  useEffect(() => {
    setActiveMenu(null)
    setSearchOpen(false)
    setMobileMenuOpen(false)
    setMobileCategoryId(null)
    setMobileSearchOpen(false)
  }, [pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMenu(null)
        setSearchOpen(false)
        setMobileMenuOpen(false)
        setMobileCategoryId(null)
        setMobileSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      clearCloseTimer()
    }
  }, [])

  const currentMenu = APPLE_NAV_CATEGORIES.find((m) => m.id === activeMenu) || null
  const isCurtainOpen = Boolean(currentMenu || searchOpen)

  const searchItems = [
    ...APPLE_NAV_CATEGORIES.flatMap((cat) =>
      cat.columns.flatMap((col) =>
        col.links.map((l) => ({ label: l.label, href: l.href, group: cat.label }))
      )
    ),
    ...CATALOG_CARDS.map((c) => ({
      label: `${c.issuer} ${c.name}`,
      href: '/card-catalog',
      group: c.market,
    })),
  ]
    .filter(
      (item, idx, arr) =>
        arr.findIndex((x) => x.label === item.label && x.href === item.href) === idx
    )
    .filter(
      (item) =>
        !searchQuery.trim() ||
        item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        item.group.toLowerCase().includes(searchQuery.trim().toLowerCase())
    )

  return (
    <>
      {accountUnavailable && !signedIn && (
        <div role="status" className="fixed inset-x-4 top-16 z-[100] mx-auto flex max-w-sm items-center gap-3 rounded-xl bg-[rgb(var(--bg-surface))] p-4 text-sm text-[rgb(var(--text-primary))] shadow-lg">
          <span>Couldn’t verify your session. Check your connection and tap Account again.</span>
          <button type="button" className="min-h-11 px-2 focus-ring" onClick={() => setAccountUnavailable(false)}>Dismiss</button>
        </div>
      )}
      {/* Apple.com-exact Mobile Global Top Bar (Phones Only: md:hidden) */}
      <header className="md:hidden sticky top-0 inset-x-0 z-50 h-12 px-4 flex items-center justify-between bg-[rgb(var(--bg-canvas))] border-b border-black/[0.06] dark:border-white/[0.08]">
        <Link href="/" className="flex items-center gap-2 focus-ring rounded-lg py-1">
          <span className="w-6 h-6 rounded-[7px] gradient-primary flex items-center justify-center text-white shadow-sm">
            <SFSymbol icon={Sparkles} scale="small" effect="bounce" />
          </span>
          <span className="font-semibold text-[14px] tracking-tight text-[rgb(var(--text-primary))]">
            SmartCard AI
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Search SmartCard AI"
            onClick={() => {
              setMobileMenuOpen(false)
              setMobileCategoryId(null)
              setMobileSearchOpen(true)
            }}
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[rgb(var(--text-primary))] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] focus-ring"
          >
            <Search className="w-[18px] h-[18px]" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            aria-label="Toggle appearance"
            onClick={(event) => revealTheme(event.currentTarget, () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'))}
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[rgb(var(--text-primary))] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] focus-ring"
          >
            <SFSymbol icon={Moon} replaceIcon={Sun} replaced={mounted && resolvedTheme === 'dark'} scale="small" effect="rotate" />
          </button>
          <Link
            href={accountHref}
            onClick={openAccount}
            aria-label="Account"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[rgb(var(--text-primary))] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] focus-ring"
          >
            <User className="w-[18px] h-[18px]" strokeWidth={1.8} />
          </Link>
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => {
              setMobileSearchOpen(false)
              setMobileCategoryId(null)
              setMobileMenuOpen(true)
            }}
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[rgb(var(--text-primary))] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] focus-ring"
          >
            <svg className="w-[18px] h-[18px]" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M2.5 6h13M2.5 12h13" />
            </svg>
          </button>
        </div>
      </header>

      {/* Apple.com-exact Full-Screen Mobile Drill-Down Menu (Phones Only: md:hidden) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="apple-mobile-menu"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: APPLE_EASE }}
            className="md:hidden fixed inset-0 z-[70] bg-white dark:bg-[#090d1a] flex flex-col overflow-y-auto"
          >
            <div className="h-12 px-4 flex items-center justify-between shrink-0">
              {mobileCategoryId ? (
                <button
                  type="button"
                  aria-label="Back to menu"
                  onClick={() => setMobileCategoryId(null)}
                  className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-[rgb(var(--text-primary))] focus-ring"
                >
                  <ChevronLeft className="w-6 h-6" strokeWidth={1.8} />
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => {
                  setMobileMenuOpen(false)
                  setMobileCategoryId(null)
                }}
                className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[rgb(var(--text-primary))] focus-ring"
              >
                <X className="w-6 h-6" strokeWidth={1.7} />
              </button>
            </div>

            <div className="flex-1 px-10 pt-3 pb-12">
              <AnimatePresence mode="wait" initial={false}>
                {!mobileCategoryId ? (
                  <motion.ul
                    key="mobile-root-cats"
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -16 }}
                    transition={{ duration: reduceMotion ? 0 : 0.2, ease: APPLE_EASE }}
                    className="space-y-3"
                  >
                    {APPLE_NAV_CATEGORIES.map((cat) => (
                      <li key={cat.id}>
                        <button
                          type="button"
                          onClick={() => setMobileCategoryId(cat.id)}
                          className="w-full text-left py-1 text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[rgb(var(--text-primary))] active:opacity-60"
                        >
                          {cat.label}
                        </button>
                      </li>
                    ))}
                  </motion.ul>
                ) : (
                  (() => {
                    const selectedCat = APPLE_NAV_CATEGORIES.find((c) => c.id === mobileCategoryId)
                    if (!selectedCat) return null
                    return (
                      <motion.div
                        key={`mobile-sub-${selectedCat.id}`}
                        initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 20 }}
                        transition={{ duration: reduceMotion ? 0 : 0.2, ease: APPLE_EASE }}
                        className="space-y-7"
                      >
                        {selectedCat.columns.map((col, idx) => (
                          <div key={col.heading} className="space-y-2.5">
                            {idx > 0 && (
                              <p className="text-[13px] font-medium text-[rgb(var(--text-tertiary))]">
                                {col.heading}
                              </p>
                            )}
                            <ul className="space-y-2">
                              {col.links.map((item) => (
                                <li key={item.href + item.label}>
                                  <Link
                                    href={item.href}
                                    onClick={() => {
                                      setMobileMenuOpen(false)
                                      setMobileCategoryId(null)
                                    }}
                                    className={
                                      col.large
                                        ? 'block py-0.5 text-[26px] leading-snug font-semibold tracking-[-0.02em] text-[rgb(var(--text-primary))]'
                                        : 'block py-0.5 text-[16px] font-semibold text-[rgb(var(--text-primary))]/90'
                                    }
                                  >
                                    {item.label}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </motion.div>
                    )
                  })()
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {mobileSearchOpen && (
          <motion.div
            key="apple-mobile-search"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: APPLE_EASE }}
            className="md:hidden fixed inset-0 z-[70] bg-white dark:bg-[#090d1a] flex flex-col overflow-y-auto"
          >
            <div className="h-12 px-4 flex items-center justify-end shrink-0">
              <button
                type="button"
                aria-label="Close search"
                onClick={() => setMobileSearchOpen(false)}
                className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-[rgb(var(--text-primary))] focus-ring"
              >
                <X className="w-6 h-6" strokeWidth={1.7} />
              </button>
            </div>
            <div className="px-7 pt-2 pb-12 space-y-6">
              <div className="relative flex items-center">
                <Search className="w-5 h-5 text-[rgb(var(--text-tertiary))] shrink-0 mr-3" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search SmartCard AI"
                  className="w-full bg-transparent py-2 text-[22px] font-semibold tracking-tight text-[rgb(var(--text-primary))] placeholder:text-[rgb(var(--text-tertiary))] focus:outline-none"
                />
              </div>
              <div className="space-y-3">
                <p className="text-[13px] font-medium text-[rgb(var(--text-tertiary))]">Quick Links</p>
                <ul className="space-y-2.5">
                  {searchItems.slice(0, 8).map((item) => (
                    <li key={item.label + item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileSearchOpen(false)}
                        className="flex items-center gap-3 py-1 text-[16px] font-medium text-[rgb(var(--text-primary))]"
                      >
                        <ArrowRight className="w-4 h-4 text-[rgb(var(--text-tertiary))] shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="hidden md:block sticky top-0 inset-x-0 z-50 px-3 sm:px-6 pt-2.5 pb-2 bg-gradient-to-b from-[rgb(var(--bg-canvas))] via-[rgb(var(--bg-canvas))]/85 to-transparent pointer-events-none"
        onMouseEnter={clearCloseTimer}
        onMouseLeave={scheduleClose}
      >
        {/* Single Floating Curved Liquid Glass Header (zero bar behind it; combined 1-bar mobile header) */}
        <header className="pointer-events-auto relative z-50 max-w-6xl mx-auto h-12 rounded-[20px] apple-glass-header-rim bg-white/84 dark:bg-[#0c1224]/86 backdrop-blur-2xl transition-all">
          <div className="h-full px-3 sm:px-5 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 shrink-0">
              {onMobileMenuClick && (
                <button
                  type="button"
                  aria-label="Open navigation menu"
                  onClick={onMobileMenuClick}
                  className="lg:hidden w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.10] inline-flex items-center justify-center text-[rgb(var(--text-primary))] focus-ring cursor-pointer"
                >
                  <span className="sr-only">Menu</span>
                  <svg className="w-4 h-4" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                    <path d="M2.5 5.5h13M2.5 12.5h13" />
                  </svg>
                </button>
              )}
              <Link
                href="/"
                className="flex items-center gap-2 rounded-lg py-1 focus-ring"
                onMouseEnter={() => scheduleClose()}
              >
                <span className="w-6 h-6 rounded-[7px] gradient-primary flex items-center justify-center text-white shadow-sm">
                  <SFSymbol icon={Sparkles} scale="small" effect="bounce" />
                </span>
                <span className="font-semibold text-[13px] tracking-tight text-[rgb(var(--text-primary))] truncate max-w-[165px] sm:max-w-none">
                  {mobileTitle ? (
                    <>
                      <span className="md:hidden">{mobileTitle}</span>
                      <span className="hidden md:inline">SmartCard AI</span>
                    </>
                  ) : (
                    'SmartCard AI'
                  )}
                </span>
              </Link>
            </div>

            <nav aria-label="SmartCard AI navigation" className="hidden md:flex items-center gap-1 lg:gap-2">
              {APPLE_NAV_CATEGORIES.map((cat) => {
                const isOpen = activeMenu === cat.id
                const isCurrent = pathname === cat.href || (cat.href !== '/' && pathname.startsWith(`${cat.href}/`))
                return (
                  <Link
                    key={cat.id}
                    href={cat.href}
                    onMouseEnter={() => openMenu(cat.id)}
                    onFocus={() => openMenu(cat.id)}
                    aria-expanded={isOpen}
                    className={`px-3 py-1 rounded-full text-[12px] tracking-[-0.01em] transition-colors focus-ring ${
                      isOpen || isCurrent
                        ? 'text-[rgb(var(--text-primary))] font-semibold'
                        : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] font-normal'
                    }`}
                  >
                    {cat.label}
                  </Link>
                )
              })}
            </nav>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Search SmartCard AI"
                onClick={() => {
                  setActiveMenu(null)
                  setSearchOpen((v) => !v)
                }}
                className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.10] inline-flex items-center justify-center text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] transition-colors focus-ring cursor-pointer"
              >
                <SFSymbol icon={Search} replaceIcon={X} replaced={searchOpen} scale="small" effect="scale" />
              </button>
              <button
                type="button"
                aria-label="Toggle appearance"
                onClick={(event) => revealTheme(event.currentTarget, () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark'))}
                className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.10] inline-flex items-center justify-center text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] transition-colors focus-ring cursor-pointer"
              >
                <SFSymbol icon={Moon} replaceIcon={Sun} replaced={mounted && resolvedTheme === 'dark'} scale="small" effect="rotate" />
              </button>
              {showOpenAppCta ? (
                <Link
                  href="/dashboard"
                  className="ml-1 inline-flex items-center gap-1 px-3 h-7 rounded-full bg-primary-600 dark:bg-primary-500 text-white text-[12px] font-medium hover:opacity-95 transition-opacity focus-ring"
                >
                  Open App <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              ) : (
                <Link
                  href={accountHref}
                  onClick={openAccount}
                  aria-label="Account"
                  className="w-8 h-8 rounded-full hover:bg-black/[0.06] dark:hover:bg-white/[0.10] inline-flex items-center justify-center text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] transition-colors focus-ring"
                >
                  <SFSymbol icon={User} scale="small" effect="bounce" />
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* Apple-Exact Smooth Hover Curtain Flyout (slides down on hover, retracts on leave) */}
        <AnimatePresence>
          {currentMenu && (
            <motion.div
              key="apple-mega-curtain"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: reduceMotion ? 0 : 0.24, ease: APPLE_EASE }}
              className="pointer-events-auto absolute left-2.5 right-2.5 sm:left-5 sm:right-5 max-w-6xl mx-auto top-[60px] z-40 rounded-[22px] bg-white/94 dark:bg-[#0c1224]/95 backdrop-blur-3xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_24px_64px_-16px_rgba(15,23,42,0.22)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.75)]"
            >
              <motion.div
                key={currentMenu.id}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.18, ease: APPLE_EASE }}
                className="max-w-5xl mx-auto px-6 sm:px-10 py-9 grid sm:grid-cols-3 gap-8"
              >
                {currentMenu.columns.map((col, colIdx) => (
                  <motion.div
                    key={col.heading}
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.2, delay: reduceMotion ? 0 : colIdx * 0.03, ease: APPLE_EASE }}
                    className="space-y-3"
                  >
                    <p className="text-[11px] font-medium text-[rgb(var(--text-tertiary))]">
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
                                ? 'text-[22px] leading-snug font-semibold tracking-[-0.02em] text-[rgb(var(--text-primary))]'
                                : 'text-[13px] font-semibold text-[rgb(var(--text-primary))]/85'
                            }`}
                          >
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          )}

          {searchOpen && (
            <motion.div
              key="apple-search-curtain"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: APPLE_EASE }}
              className="pointer-events-auto absolute left-2.5 right-2.5 sm:left-5 sm:right-5 max-w-6xl mx-auto top-[60px] z-40 rounded-[22px] bg-white/94 dark:bg-[#0c1224]/95 backdrop-blur-3xl border border-black/[0.08] dark:border-white/[0.12] shadow-[0_24px_64px_-16px_rgba(15,23,42,0.22)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.75)]"
            >
              <div className="max-w-4xl mx-auto px-6 sm:px-10 py-8 space-y-5">
                <div className="relative">
                  <Search className="w-5 h-5 absolute left-1 top-1/2 -translate-y-1/2 text-[rgb(var(--text-tertiary))]" />
                  <input
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search SmartCard AI..."
                    className="w-full bg-transparent pl-9 pr-4 py-2 text-xl font-semibold tracking-tight text-[rgb(var(--text-primary))] placeholder:text-[rgb(var(--text-tertiary))] focus:outline-none border-b border-[rgb(var(--separator)/var(--separator-alpha))]"
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-[rgb(var(--text-tertiary))]">
                    Quick Links
                  </p>
                  <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-1.5">
                    {searchItems.slice(0, 9).map((item) => (
                      <Link
                        key={item.label + item.href}
                        href={item.href}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[13px] font-medium transition-colors"
                      >
                        <span className="truncate">{item.label}</span>
                        <span className="text-[11px] text-[rgb(var(--text-tertiary))] shrink-0 ml-2">
                          {item.group}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Smooth Apple Page-Blur Backdrop Scrim */}
      <AnimatePresence>
        {isCurtainOpen && (
          <motion.div
            key="apple-nav-scrim"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: APPLE_EASE }}
            onClick={() => {
              setActiveMenu(null)
              setSearchOpen(false)
            }}
            className="fixed inset-0 z-40 bg-black/15 dark:bg-black/45 backdrop-blur-md"
          />
        )}
      </AnimatePresence>
    </>
  )
}
