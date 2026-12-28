'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTheme } from 'next-themes'
import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'
import { AnimatePresence, animate, motion, useMotionValue } from 'framer-motion'
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Calculator,
  ChevronRight,
  Compass,
  CreditCard,
  FlaskConical,
  Globe2,
  Home,
  Layers,
  LayoutGrid,
  LineChart,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Tag,
  User,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { isDemoModeEnabled, useAuthStore } from '@/lib/stores/authStore'
import { Badge } from '@/components/ui/Badge'
import { Sheet } from '@/components/ui/Sheet'
import { AppleGlobalNav } from '@/components/layout/AppleGlobalNav'
import { SmartCardFooter } from '@/components/layout/SmartCardFooter'
import { LiveActivityCapsule } from '@/components/layout/LiveActivityCapsule'
import { LiquidSurface } from '@/components/ui/LiquidSurface'
import { SFSymbol } from '@/components/ui/SFSymbol'
import { SmartSymbol, type SmartSymbolName } from '@/components/ui/SmartSymbol'

interface NavItem {
  href: string
  label: string
  icon: React.ElementType
  section: 'Essentials' | 'Savings & Labs' | 'Safety & Trust' | 'AI & Ecosystem'
  keywords?: string
}

const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: Home, section: 'Essentials', keywords: 'overview home summary' },
  { href: '/analyse', label: 'Smart Pay', icon: Sparkles, section: 'Essentials', keywords: 'optimise card upi checkout' },
  { href: '/wallet', label: 'Smart Wallet', icon: CreditCard, section: 'Essentials', keywords: 'cards debit bank accounts' },
  { href: '/card-catalog', label: 'Card Catalog', icon: CreditCard, section: 'Essentials', keywords: 'issuer cards fees artwork' },
  { href: '/offers', label: 'Offers', icon: Tag, section: 'Essentials', keywords: 'discounts cashback coupons' },
  { href: '/rewards', label: 'Rewards', icon: Award, section: 'Savings & Labs', keywords: 'points fee waiver' },
  { href: '/emi', label: 'EMI Intel', icon: Calculator, section: 'Savings & Labs', keywords: 'installments interest gst' },
  { href: '/analytics', label: 'Analytics', icon: BarChart3, section: 'Savings & Labs', keywords: 'spending charts missed savings' },
  { href: '/checkout-lab', label: 'Checkout & Cart', icon: Layers, section: 'Savings & Labs', keywords: 'stacking acceptance dcc' },
  { href: '/financial-lab', label: 'Financial Lab', icon: LineChart, section: 'Savings & Labs', keywords: 'breakeven calendar forecast' },
  { href: '/price-intel', label: 'Price & Household', icon: ShoppingBag, section: 'Savings & Labs', keywords: 'unit price bundles family' },
  { href: '/records-safety', label: 'Records & Safety', icon: ShieldAlert, section: 'Safety & Trust', keywords: 'vault invoices qr scam mandates' },
  { href: '/trust', label: 'Trust & Proof', icon: ShieldCheck, section: 'Safety & Trust', keywords: 'authenticity privacy disputes' },
  { href: '/learn', label: 'Knowledge', icon: BookOpen, section: 'Safety & Trust', keywords: 'education glossary guides' },
  { href: '/ai-agents', label: 'AI Router & Agents', icon: Bot, section: 'AI & Ecosystem', keywords: 'models gemini agents telemetry' },
  { href: '/ecosystem', label: 'Ecosystem Graph', icon: Globe2, section: 'AI & Ecosystem', keywords: 'passport marketplace api graph' },
  { href: '/platform-studio', label: 'Platform Studio', icon: Wrench, section: 'AI & Ecosystem', keywords: 'rule simulator mcc health' },
  { href: '/innovation-lab', label: 'Innovation Lab', icon: FlaskConical, section: 'AI & Ecosystem', keywords: 'roadmap proposals r&d' },
]

const SECTIONS: NavItem['section'][] = [
  'Essentials',
  'Savings & Labs',
  'Safety & Trust',
  'AI & Ecosystem',
]

const MOBILE_TABS: { href: string; label: string; symbol: SmartSymbolName }[] = [
  { href: '/dashboard', label: 'Home', symbol: 'home' },
  { href: '/analyse', label: 'Smart Pay', symbol: 'intelligence' },
  { href: '/wallet', label: 'Wallet', symbol: 'wallet' },
  { href: '/offers', label: 'Offers', symbol: 'offers' },
]

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const reduceMotion = useHydratedReducedMotion()
  const ambientLight = React.useRef<HTMLDivElement>(null)
  const { user, isDemoMode, initialize, enterDemoMode, logout } = useAuthStore()
  const [voiceActive, setVoiceActive] = useState(false)
  const [quickJumpOpen, setQuickJumpOpen] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  // AppShell is mounted by individual routes. Preserve the previous selection
  // geometry and scroll offset so a route remount doesn't reset the sidebar.
  const sidebarRef = React.useRef<HTMLElement | null>(null)
  const sidebarY = useMotionValue(0)
  React.useLayoutEffect(() => {
    const nav = sidebarRef.current
    if (!nav || !nav.clientHeight) return
    const active = nav.querySelector<HTMLElement>('.smart-sidebar-item[aria-current="page"]')
    if (!active) return
    const key = 'smartcard:sidebar-navigation'
    let previous: { path: string; top: number; scroll: number } | null = null
    try { previous = JSON.parse(sessionStorage.getItem(key) || 'null') } catch { /* storage unavailable */ }
    if (previous && Number.isFinite(previous.scroll)) nav.scrollTop = previous.scroll
    const position = () => active.getBoundingClientRect().top - nav.getBoundingClientRect().top
    const top = position()
    if (top < 0) nav.scrollTop += top
    else if (top + active.offsetHeight > nav.clientHeight) nav.scrollTop += top + active.offsetHeight - nav.clientHeight
    const target = position()
    const offset = previous && previous.path !== pathname && Number.isFinite(previous.top)
      ? Math.max(-nav.clientHeight, Math.min(nav.clientHeight, previous.top - target)) : 0
    sidebarY.set(reduceMotion ? 0 : offset)
    const animation = animate(sidebarY, 0, reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 440, damping: 34 })
    const save = () => {
      try { sessionStorage.setItem(key, JSON.stringify({ path: pathname, top: position(), scroll: nav.scrollTop })) } catch { /* optional UI preference */ }
    }
    save()
    nav.addEventListener('scroll', save, { passive: true })
    return () => { animation.stop(); nav.removeEventListener('scroll', save) }
  }, [pathname, reduceMotion, sidebarY])


  useEffect(() => {
    const resample = () => window.dispatchEvent(new Event('liquid-surface-resample'))
    const frame = window.requestAnimationFrame(() => window.requestAnimationFrame(resample))
    const timeout = window.setTimeout(resample, 380)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timeout)
    }
  }, [resolvedTheme])

  useEffect(() => {
    initialize()
  }, [initialize])

  // Auto-dismiss mobile drawer & spotlight sheet on route change
  useEffect(() => {
    setMobileMoreOpen(false)
    setQuickJumpOpen(false)
  }, [pathname])

  // Clear mobileMoreOpen when resizing from mobile to desktop (lg: 1024px)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(min-width: 1024px)')
    const handleChange = (e: MediaQueryListEvent | MediaQueryList) => {
      if (e.matches) setMobileMoreOpen(false)
    }
    handleChange(mq)
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  // Keyboard shortcut Cmd+K / Ctrl+K for Spotlight-style quick navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQuickJumpOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const base = user?.is_admin
      ? [
          ...NAV_ITEMS,
          { href: '/admin', label: 'Admin Operations', icon: Shield, section: 'AI & Ecosystem' as const, keywords: 'verify review queue router' },
          { href: '/settings', label: 'Settings', icon: Settings, section: 'Safety & Trust' as const, keywords: 'theme language' },
        ]
      : [
          ...NAV_ITEMS,
          { href: '/settings', label: 'Settings', icon: Settings, section: 'Safety & Trust' as const, keywords: 'theme language privacy' },
          { href: '/settings/privacy', label: 'Privacy & DPDP', icon: ShieldCheck, section: 'Safety & Trust' as const, keywords: 'export delete consent' },
        ]
    if (!q) return base
    return base.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        r.href.toLowerCase().includes(q) ||
        (r.keywords || '').toLowerCase().includes(q)
    )
  }, [searchQuery, user?.is_admin])

  const toggleVoiceGuide = () => {
    if (typeof window === 'undefined') return
    if (voiceActive) {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
      setVoiceActive(false)
      return
    }
    const text = `SmartCard AI: ${title}. ${subtitle || ''}`
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = user?.preferences?.preferred_language === 'hi' ? 'hi-IN' : 'en-IN'
      utter.rate = 0.98
      utter.onend = () => setVoiceActive(false)
      window.speechSynthesis.speak(utter)
      setVoiceActive(true)
    }
  }

  const displayName = user?.full_name || 'Guest Mode'

  return (
    <div className="min-h-screen shell-underlay relative isolate text-[rgb(var(--text-primary))] flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-full focus:bg-[rgb(var(--accent-primary))] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none"
      >
        Skip to main content
      </a>
      <AppleGlobalNav mobileTitle={title} onMobileMenuClick={() => setMobileMoreOpen(true)} />
      <div className="flex-1 flex min-w-0">
      {/* Main Content Canvas */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10">
        {/* Curved Floating Liquid Glass Contextual Header Pill (zero sharp rectangle or second bar) */}
        <div className="hidden md:block relative z-30 w-full px-3 sm:px-6 mt-3 mb-1.5">
        <div className="flex flex-wrap lg:flex-nowrap mx-auto w-full max-w-6xl min-h-[62px] rounded-[22px] apple-glass-header-rim bg-white/82 dark:bg-[#0d1326]/84 backdrop-blur-2xl px-6 py-3 items-center justify-between gap-3 lg:gap-4">
          <div className="min-w-0 flex-1 flex items-center gap-2.5">
            <LiquidSurface as="button" type="button" size="compact" fluid
              aria-label="Open navigation menu"
              aria-expanded={mobileMoreOpen}
              onClick={() => setMobileMoreOpen(true)}
              className="lg:hidden min-w-[36px] min-h-[36px] rounded-full inline-flex items-center justify-center shrink-0 focus-ring text-[rgb(var(--text-primary))]"
            >
              <Menu className="w-4 h-4" aria-hidden="true" />
            </LiquidSurface>
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={pathname}
                  initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[15px] sm:text-title-2 font-semibold text-[rgb(var(--text-primary))] truncate">
                  {title}
                </h1>
                {isDemoMode && (
                  <Badge variant="info" className="hidden sm:inline-flex">
                    Sample account
                  </Badge>
                )}
                {(user?.is_minor || user?.preferences?.student_mode) && (
                  <Badge variant="warning" className="hidden sm:inline-flex">
                    {user?.is_minor ? 'Educational Safe' : 'Student Mode'}
                  </Badge>
                )}
              </div>
              {subtitle && (
                <p className="text-caption text-[rgb(var(--text-secondary))] truncate hidden sm:block mt-0.5">
                  {subtitle}
                </p>
              )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {actions && <div className="hidden sm:flex items-center gap-2">{actions}</div>}
            <LiveActivityCapsule />
            <button
              type="button"
              aria-label="Quick search navigation"
              onClick={() => setQuickJumpOpen(true)}
              className="hidden sm:inline-flex lg:hidden min-w-[38px] min-h-[38px] rounded-full border border-black/10 dark:border-white/[0.12] bg-black/[0.06] dark:bg-white/[0.08] text-black/80 dark:text-[rgb(var(--text-primary))] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] items-center justify-center transition-colors focus-ring"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={voiceActive ? 'Stop Accessibility Voice Guide' : 'Start Accessibility Voice Guide'}
              title="Accessibility Voice Guide"
              onClick={toggleVoiceGuide}
              className={cn(
                'hidden sm:inline-flex min-w-[40px] min-h-[40px] rounded-full items-center justify-center transition-colors focus-ring',
                voiceActive
                  ? 'bg-primary-600 text-white'
                  : 'border border-black/10 dark:border-white/[0.12] bg-black/[0.06] dark:bg-white/[0.08] text-black/80 dark:text-[rgb(var(--text-primary))] hover:bg-black/[0.1] dark:hover:bg-white/[0.14]'
              )}
            >
              <SFSymbol icon={Volume2} replaceIcon={VolumeX} replaced={voiceActive} scale="small" effect="bounce" />
            </button>

            <Link
              href="/notifications"
              aria-label="Notifications"
              className="hidden min-[420px]:inline-flex min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-full border border-black/10 dark:border-white/[0.12] bg-black/[0.06] dark:bg-white/[0.08] text-black/80 dark:text-[rgb(var(--text-primary))] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] items-center justify-center transition-colors focus-ring"
            >
              <SFSymbol icon={Bell} scale="small" effect="swing" />
            </Link>
            {user ? (
              <button
                type="button"
                aria-label="Sign out"
                onClick={() => {
                  logout()
                  router.push('/auth')
                }}
                className="min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-full border border-black/10 dark:border-white/[0.12] bg-black/[0.06] dark:bg-white/[0.08] text-black/80 dark:text-[rgb(var(--text-primary))] hover:bg-black/[0.1] dark:hover:bg-white/[0.14] inline-flex items-center justify-center transition-colors focus-ring"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">

                <Link
                  href="/auth"
                  aria-label="Sign in"
                  className="inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[40px] text-xs font-semibold px-2.5 sm:px-3.5 rounded-full bg-primary-600 dark:bg-primary-500 text-white hover:opacity-95 focus-ring whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden min-[420px]:inline">Sign In</span>
                </Link>
              </div>
            )}
          </div>
        </div>
        </div>

        <main id="main-content" tabIndex={-1} className="relative z-10 flex-1 w-full min-w-0 min-h-[calc(100vh-3rem)] lg:min-h-0 py-4 sm:py-6 focus:outline-none"
          onPointerMove={event => {
            if (reduceMotion || event.pointerType !== 'mouse' || !ambientLight.current) return
            ambientLight.current.style.transform = `translate3d(${event.clientX - 192}px, ${event.clientY - 192}px, 0)`
          }}>
          <div aria-hidden="true" ref={ambientLight} className="workspace-ambient-light" />
          <div className="w-full min-w-0 px-3 sm:px-6">
          <div className="md:hidden relative z-30 mb-4 rounded-[22px] apple-glass-header-rim bg-white/86 dark:bg-[#0c1224]/88 backdrop-blur-2xl px-4 py-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3 min-w-0">
                <div className="min-w-0 flex-1">
                  <h1 className="text-[16px] font-semibold tracking-tight text-[rgb(var(--text-primary))] truncate">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-[11px] text-[rgb(var(--text-secondary))] line-clamp-1 mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
                <LiveActivityCapsule />
              </div>
              {actions && (
                <div className="flex items-center justify-start overflow-x-auto no-scrollbar py-0.5">
                  {actions}
                </div>
              )}
            </div>
          {/* Page-to-page transition: the content rises in; header, sidebar and dock stay put. */}
          <motion.div data-page-transition="" className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-6 min-w-0"
            initial={reduceMotion ? false : { opacity: 0.95, y: 3 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}>
            {children}
          </motion.div>
          </div>
        </main>
        <SmartCardFooter />
      </div>
      </div>

      {/* Apple iOS 26 Liquid Glass Floating Mobile Dock + Detached Orb */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 inset-x-2 min-[380px]:inset-x-3 z-40 flex items-center gap-1.5 min-[380px]:gap-2.5 max-w-[460px] mx-auto safe-pb pointer-events-none"
      >
        <LiquidSurface size="compact" fluid className="smart-spatial-dock rounded-full p-1 grid grid-cols-4 flex-1 min-w-0 pointer-events-auto">
          {MOBILE_TABS.map((tab) => {
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'smart-dock-tab relative isolate flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 text-[10px] font-medium rounded-full focus-ring min-w-0',
                  active
                    ? 'text-primary-600 dark:text-primary-400 font-semibold'
                    : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                )}
              >
                {active && <motion.span aria-hidden="true" layoutId="smart-dock-selection" transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 440, damping: 34 }} className="smart-dock-selection absolute inset-0 -z-10 rounded-full liquid-segment-indicator" />}
                <SmartSymbol name={tab.symbol} active={active} mode={active ? 'gradient' : 'hierarchical'} className="smart-dock-symbol w-[22px] h-[22px] shrink-0" />
                <span className="relative truncate max-w-full">{tab.label}</span>
              </Link>
            )
          })}
        </LiquidSurface>
        <LiquidSurface as="button" type="button" size="compact" fluid
          onClick={() => setQuickJumpOpen(true)}
          aria-label="Quick search"
          className="smart-spatial-dock w-11 h-11 min-[380px]:w-12 min-[380px]:h-12 rounded-full flex items-center justify-center text-[rgb(var(--text-primary))] shadow-card focus-ring shrink-0 pointer-events-auto"
        >
          <SmartSymbol name="search" mode="hierarchical" className="w-[21px] h-[21px]" />
        </LiquidSurface>
        <LiquidSurface as="button" type="button" size="compact" fluid
          onClick={() => setMobileMoreOpen(true)}
          aria-label="All workspaces"
          aria-expanded={mobileMoreOpen}
          className="smart-spatial-dock w-11 h-11 min-[380px]:w-12 min-[380px]:h-12 rounded-full flex items-center justify-center text-[rgb(var(--text-primary))] shadow-card focus-ring shrink-0 pointer-events-auto"
        >
          <SmartSymbol name="workspaces" mode="hierarchical" className="w-[21px] h-[21px]" />
        </LiquidSurface>
      </nav>

      {/* Spotlight-style Quick Jump Sheet */}
      <Sheet
        open={quickJumpOpen}
        onOpenChange={(open) => {
          setQuickJumpOpen(open)
          if (!open) setSearchQuery('')
        }}
        title="Quick Navigation"
        description="Search any SmartCard screen or intelligence workspace"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[rgb(var(--text-tertiary))] absolute left-3.5 top-3.5" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              aria-label="Search SmartCard screens and workspaces"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredRoutes.length > 0) {
                  e.preventDefault()
                  setQuickJumpOpen(false)
                  setSearchQuery('')
                  router.push(filteredRoutes[0].href)
                }
              }}
              placeholder="Search Smart Pay, EMI, Vault, AI Agents, Privacy…"
              className="w-full min-h-[44px] rounded-[12px] control-border bg-[rgb(var(--bg-surface))] pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600 dark:focus:border-primary-500"
            />
          </div>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] overflow-hidden">
            {filteredRoutes.map((route) => {
              const Icon = route.icon
              return (
                <button
                  key={route.href}
                  type="button"
                  onClick={() => {
                    setQuickJumpOpen(false)
                    setSearchQuery('')
                    router.push(route.href)
                  }}
                  className="w-full flex items-center justify-between px-4 min-h-[46px] text-left text-sm hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors focus-ring"
                >
                  <span className="flex items-center gap-3 font-medium">
                    <Icon className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                    {route.label}
                  </span>
                  <span className="text-caption text-[rgb(var(--text-tertiary))] flex items-center gap-1">
                    {route.section}
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </Sheet>

      {/* Mobile "More" Destination Sheet */}
      <Sheet
        open={mobileMoreOpen}
        onOpenChange={setMobileMoreOpen}
        title="All Workspaces"
        description="Savings labs, payment safety tools, AI agents & settings"
        footer={
          <div className="flex items-center justify-between gap-2">
            {!user ? (
(
                <Link
                  href="/auth"
                  onClick={() => setMobileMoreOpen(false)}
                  className="flex-1 min-h-[40px] rounded-full bg-primary-600 text-white text-xs font-semibold px-3 inline-flex items-center justify-center focus-ring"
                >
                  Sign In
                </Link>
              )
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false)
                  logout()
                  router.push('/auth')
                }}
                className="flex-1 min-h-[40px] rounded-full bg-danger-500/10 text-danger-600 dark:text-red-400 text-xs font-semibold px-3 focus-ring"
              >
                Sign Out
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMoreOpen(false)}
              className="min-h-[40px] px-4 rounded-full control-border bg-[rgb(var(--bg-surface))] text-xs font-semibold text-[rgb(var(--text-primary))] focus-ring"
            >
              Close Menu
            </button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <button
            type="button"
            onClick={() => {
              setMobileMoreOpen(false)
              setQuickJumpOpen(true)
            }}
            className="w-full min-h-[42px] px-3.5 rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] text-xs text-[rgb(var(--text-secondary))] flex items-center justify-between focus-ring"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <Search className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
              Search all screens &amp; tools…
            </span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          {SECTIONS.map((section) => (
            <div key={section} className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[rgb(var(--text-tertiary))] px-1">
                {section}
              </p>
              <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
                {NAV_ITEMS.filter((i) => i.section === section).map((item) => {
                  const Icon = item.icon
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileMoreOpen(false)}
                      className={cn(
                        'flex items-center justify-between px-3.5 min-h-[44px] text-sm font-medium transition-colors',
                        active
                          ? 'bg-primary-600/10 dark:bg-primary-500/15 text-primary-700 dark:text-primary-300 font-semibold'
                          : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.05]'
                      )}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[rgb(var(--text-tertiary))] shrink-0" aria-hidden="true" />
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            <Link href="/notifications" onClick={() => setMobileMoreOpen(false)} className="flex items-center justify-between px-3.5 min-h-[44px] text-sm font-medium">
              <span className="flex items-center gap-3"><Bell className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Notifications</span>
              <ChevronRight className="w-4 h-4 text-[rgb(var(--text-tertiary))]" />
            </Link>
            <button
              type="button"
              onClick={() => {
                toggleVoiceGuide()
                setMobileMoreOpen(false)
              }}
              className="w-full flex items-center justify-between px-3.5 min-h-[44px] text-sm font-medium text-left"
            >
              <span className="flex items-center gap-3">
                <Volume2 className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                {voiceActive ? 'Stop Voice Guide' : 'Accessibility Voice Guide'}
              </span>
              <ChevronRight className="w-4 h-4 text-[rgb(var(--text-tertiary))]" />
            </button>
            <Link href="/settings" onClick={() => setMobileMoreOpen(false)} className="flex items-center justify-between px-3.5 min-h-[44px] text-sm font-medium">
              <span className="flex items-center gap-3"><Settings className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Settings</span>
              <ChevronRight className="w-4 h-4 text-[rgb(var(--text-tertiary))]" />
            </Link>
            <Link href="/profile" onClick={() => setMobileMoreOpen(false)} className="flex items-center justify-between px-3.5 min-h-[44px] text-sm font-medium">
              <span className="flex items-center gap-3"><User className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Profile</span>
              <ChevronRight className="w-4 h-4 text-[rgb(var(--text-tertiary))]" />
            </Link>
            {user?.is_admin && (
              <Link href="/admin" onClick={() => setMobileMoreOpen(false)} className="flex items-center justify-between px-3.5 min-h-[44px] text-sm font-medium">
                <span className="flex items-center gap-3"><Shield className="w-4 h-4 text-warning-600" /> Admin Operations</span>
                <ChevronRight className="w-4 h-4 text-[rgb(var(--text-tertiary))]" />
              </Link>
            )}
          </div>
        </div>
      </Sheet>
    </div>
  )
}
