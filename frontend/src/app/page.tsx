'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Calculator,
  Check,
  ChevronDown,
  CreditCard,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { SPRING_SMOOTH } from '@/lib/motion'
import { WalletArtwork } from '@/components/layout/WalletArtwork'
import studio from './wallet/Wallet.module.css'
import { LiquidSurface } from '@/components/ui/LiquidSurface'

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Real Net Benefit Math',
    desc: 'Accounts for instant discounts, cashback caps, realistic point conversions, processing fees, and 18% GST.',
  },
  {
    icon: Smartphone,
    title: 'UPI, Debit & No-Card Friendly',
    desc: 'Built for students, UPI-first payers, debit users, and 10-card optimisers alike—with zero credit-score gates.',
  },
  {
    icon: ShieldCheck,
    title: 'Eligibility Checked First',
    desc: 'Filters out expired promos or ineligible card tiers before recommending what works at checkout.',
  },
  {
    icon: Calculator,
    title: 'True EMI vs Full-Pay Audit',
    desc: 'Reveals hidden No-Cost EMI processing fees, 18% GST on interest, and foregone cashback before you split.',
  },
  {
    icon: TrendingUp,
    title: 'Missed Savings Detector',
    desc: 'Spots past transactions where another card or UPI rail in your wallet would have left more money in your pocket.',
  },
  {
    icon: Lock,
    title: 'Zero Sensitive Credential Storage',
    desc: 'Never asks for CVV, PIN, OTP, net-banking passwords, or full card numbers. DPDP-first privacy architecture.',
  },
]

const FAQS = [
  {
    q: 'Do I need a credit card or high CIBIL score to use SmartCard AI?',
    a: 'No. SmartCard AI includes dedicated optimisation pathways for UPI-only users, debit card holders, digital wallet users, and people with no cards at all.',
  },
  {
    q: 'Do you store my CVV, PIN, or full 16-digit card number?',
    a: 'Never. We only store the card variant name, issuing bank, network, and optional last 4 digits so we remain completely outside sensitive card credential scope.',
  },
  {
    q: 'Can banks or affiliate partners pay to rank their card #1?',
    a: 'Strictly prohibited. Commercial relationships are always disclosed and never influence recommendation order. Highest net rupee benefit always wins.',
  },
  {
    q: 'Why does SmartCard show a confidence score and source date?',
    a: 'Offer terms change frequently. Showing verification status, source attribution, and confidence prevents misleading promises on expired or unverified deals.',
  },
]

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  return (
    <div className="min-h-screen smart-color-canvas text-[rgb(var(--text-primary))]"
      onPointerMove={event => {
        if (event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return
        event.currentTarget.style.setProperty('--canvas-x', `${event.clientX}px`)
        event.currentTarget.style.setProperty('--canvas-y', `${event.clientY}px`)
      }}>
      {/* Floating Translucent Navbar */}
      <LiquidSurface as="header" size="large" className="sticky top-0 z-30 border-b border-black/[0.06] dark:border-white/[0.08] liquid-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 min-h-[64px] flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 focus-ring rounded-xl py-1">
            <div className="w-8 h-8 rounded-[10px] gradient-primary flex items-center justify-center text-white shadow-primary">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="font-semibold text-[16px] tracking-tight">SmartCard AI</span>
          </Link>

          <nav aria-label="Landing links" className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[rgb(var(--text-secondary))]">
            <Link href="/analyse" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              Smart Optimiser
            </Link>
            <Link href="/offers" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              Offers
            </Link>
            <Link href="/emi" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              EMI Calculator
            </Link>
            <Link href="/ai-agents" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              AI Hub
            </Link>
            <Link href="/learn" className="hover:text-[rgb(var(--text-primary))] transition-colors">
              Knowledge
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/auth"
              className="min-h-[40px] px-3 inline-flex items-center text-[13px] font-medium text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] rounded-[10px] focus-ring"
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

      <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-5 sm:pt-8">
        <div className={studio.studio}>
          <div>
            <h1 className="text-[clamp(42px,5.8vw,82px)] font-semibold leading-[0.99] tracking-[-0.065em]">
              Which way<br />to pay?
            </h1>
            <p className="mt-5">Compare the cards, UPI and wallets you already use. See what you save in rupees after fees and rewards.</p>
            <div className="flex flex-wrap items-center gap-4 mt-6">
              <Link href="/analyse" className={studio.action + ' focus-ring'}>Compare a purchase <ArrowRight size={16} /></Link>
              <Link href="/wallet" className="py-3 text-sm font-semibold focus-ring">Open wallet</Link>
            </div>
          </div>
          <div className={studio.art}><WalletArtwork /></div>
        </div>
        <div>
          {/* Grounded Math Preview */}
          <Card variant="elevated" className="mt-6 text-left">
            <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] pb-4 gap-3 flex-wrap">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[rgb(var(--text-secondary))]">
                  Example Calculation · Amazon India · Electronics
                </p>
                <p className="text-title-2 mt-1 tabular-nums">Purchase: ₹25,000</p>
              </div>
              <Badge variant="success">Illustrative example</Badge>
            </div>
            <div className="grid sm:grid-cols-3 gap-3.5 pt-4 text-sm">
              <div className="rounded-[14px] bg-accent-500/10 border border-accent-500/25 p-3.5">
                <p className="text-xs font-semibold text-accent-700 dark:text-accent-300">
                  #1 HDFC Millennia
                </p>
                <p className="text-xl font-bold text-accent-700 dark:text-accent-300 mt-1 tabular-nums">
                  +₹1,735
                </p>
                <p className="text-xs text-[rgb(var(--text-secondary))] mt-1">
                  ₹1,500 instant cap + ₹235 cashback
                </p>
              </div>
              <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3.5">
                <p className="text-xs font-medium text-[rgb(var(--text-secondary))]">
                  #2 Amazon Pay ICICI
                </p>
                <p className="text-xl font-bold mt-1 tabular-nums">+₹1,250</p>
                <p className="text-xs text-[rgb(var(--text-secondary))] mt-1">
                  5% Prime wallet cashback
                </p>
              </div>
              <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3.5">
                <p className="text-xs font-medium text-[rgb(var(--text-secondary))]">
                  #3 UPI Direct
                </p>
                <p className="text-xl font-bold mt-1 tabular-nums">+₹150</p>
                <p className="text-xs text-[rgb(var(--text-secondary))] mt-1">
                  Zero-card UPI cashback option
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Three Steps */}
      <section className="py-16 max-w-6xl mx-auto px-4 sm:px-8">
        <div className="text-center mb-10 space-y-2">
          <h2 className="text-title-1">How SmartCard AI Works</h2>
          <p className="text-sm sm:text-base text-[rgb(var(--text-secondary))]">
            Three deterministic steps before you tap Pay
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              title: 'Add Your Payment Rails',
              desc: 'Credit cards, debit cards, UPI, net banking, or wallets—using metadata only. Never CVV, PIN, or full PAN.',
            },
            {
              step: '02',
              title: 'Enter Amount & Merchant',
              desc: 'Type ₹25,000 at Amazon or ask our assistant in plain English. We match active, non-expired, eligible offers.',
            },
            {
              step: '03',
              title: 'Get Honest Net Savings',
              desc: 'See exact payable rupees, caps, realisable reward value, GST on charges, and confidence level.',
            },
          ].map((item) => (
            <Card key={item.step} className="space-y-3">
              <span className="inline-flex w-9 h-9 rounded-[11px] bg-primary-500/12 text-primary-600 dark:text-primary-400 items-center justify-center font-bold text-xs tabular-nums">
                {item.step}
              </span>
              <h3 className="text-headline">{item.title}</h3>
              <p className="text-footnote text-[rgb(var(--text-secondary))] leading-relaxed">
                {item.desc}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Capabilities */}
      <section className="py-16 bg-[rgb(var(--bg-surface))] border-y border-black/[0.06] dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8">
          <div className="text-center mb-10">
            <h2 className="text-title-1">Built for Real Financial Accuracy</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <Card key={f.title} variant="bordered" className="space-y-3">
                  <div className="w-10 h-10 rounded-[12px] bg-primary-500/12 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-headline">{f.title}</h3>
                  <p className="text-footnote text-[rgb(var(--text-secondary))] leading-relaxed">
                    {f.desc}
                  </p>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* Comparison */}
      <section className="py-16 max-w-5xl mx-auto px-4 sm:px-8">
        <div className="text-center mb-10">
          <h2 className="text-title-1">Why SmartCard AI Outperforms Legacy Apps</h2>
        </div>
        <Card className="min-w-0 max-w-full overflow-x-auto p-0">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-black/[0.06] dark:border-white/[0.08] bg-[rgb(var(--bg-surface-sub))] text-xs">
              <tr>
                <th className="py-3.5 px-5 font-semibold text-[rgb(var(--text-secondary))]">Capability</th>
                <th className="py-3.5 px-4 font-semibold text-primary-600 dark:text-primary-400">
                  SmartCard AI
                </th>
                <th className="py-3.5 px-4 font-semibold text-[rgb(var(--text-secondary))]">CRED</th>
                <th className="py-3.5 px-4 font-semibold text-[rgb(var(--text-secondary))]">CheQ</th>
                <th className="py-3.5 px-4 font-semibold text-[rgb(var(--text-secondary))]">Manual Search</th>
              </tr>
            </thead>
            <tbody className="hairline-divider">
              {[
                ['Works for UPI-only & Debit users', true, false, false, true],
                ['No 750+ credit score gatekeeping', true, false, false, true],
                ['Calculates caps, GST & point realisability', true, false, false, false],
                ['No email inbox / bank password access', true, false, true, true],
                ['Verified source & confidence rating', true, false, false, false],
                ['True No-Cost EMI vs Instant Discount math', true, false, false, false],
              ].map(([label, sc, cred, cheq, manual], idx) => (
                <tr key={idx}>
                  <td className="py-3.5 px-5 font-medium">{label as string}</td>
                  {[sc, cred, cheq, manual].map((ok, cIdx) => (
                    <td key={cIdx} className="py-3.5 px-4">
                      {ok ? (
                        <Check className="w-4 h-4 text-accent-600 dark:text-accent-400" aria-label="Supported" />
                      ) : (
                        <X className="w-4 h-4 text-[rgb(var(--text-tertiary))]" aria-label="Not supported" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      {/* Accordion FAQ */}
      <section className="py-12 max-w-3xl mx-auto px-4 sm:px-8">
        <h2 className="text-title-1 text-center mb-8">Frequently Asked Questions</h2>
        <div className="rounded-[20px] bg-[rgb(var(--bg-surface))] shadow-card hairline-divider overflow-hidden">
          {FAQS.map((item, idx) => (
            <div key={idx}>
              <button
                type="button"
                aria-expanded={openFaq === idx}
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 min-h-[54px] py-3.5 flex items-center justify-between text-left font-semibold text-sm sm:text-[15px] hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors focus-ring"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 text-[rgb(var(--text-tertiary))] transition-transform duration-200 ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              <AnimatePresence initial={false}>
                {openFaq === idx && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={SPRING_SMOOTH}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-4 text-footnote text-[rgb(var(--text-secondary))] leading-relaxed">
                      {item.a}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-black/[0.06] dark:border-white/[0.08] py-10 px-4 sm:px-8 mt-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[rgb(var(--text-secondary))]">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
            <span>SmartCard AI — Transparent Payment Optimisation</span>
          </div>
          <div className="flex items-center gap-5 flex-wrap justify-center">
            <Link href="/settings/privacy" className="hover:text-[rgb(var(--text-primary))]">
              Privacy &amp; DPDP
            </Link>
            <Link href="/learn" className="hover:text-[rgb(var(--text-primary))]">
              Financial Education
            </Link>
            <Link href="/innovation-lab" className="hover:text-[rgb(var(--text-primary))]">
              Innovation Lab
            </Link>
            <Link href="/admin" className="hover:text-[rgb(var(--text-primary))]">
              Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
