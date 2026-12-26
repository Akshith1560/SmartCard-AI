'use client'

import Link from 'next/link'

const FOOTER_GROUPS = [
  {
    title: 'Explore',
    links: [
      { label: 'Dashboard', href: '/dashboard' },
      { label: 'Smart Pay', href: '/analyse' },
      { label: 'Smart Wallet', href: '/wallet' },
      { label: 'Card Catalog', href: '/card-catalog' },
      { label: 'Live Offers', href: '/offers' },
    ],
  },
  {
    title: 'Savings & insights',
    links: [
      { label: 'Rewards', href: '/rewards' },
      { label: 'EMI Intel', href: '/emi' },
      { label: 'Analytics', href: '/analytics' },
      { label: 'Checkout Lab', href: '/checkout-lab' },
      { label: 'Financial Lab', href: '/financial-lab' },
    ],
  },
  {
    title: 'Trust & safety',
    links: [
      { label: 'Trust & Proof', href: '/trust' },
      { label: 'Records & Safety', href: '/records-safety' },
      { label: 'Privacy Controls', href: '/settings/privacy' },
      { label: 'Knowledge Hub', href: '/learn' },
    ],
  },
  {
    title: 'Intelligence',
    links: [
      { label: 'AI Router & Agents', href: '/ai-agents' },
      { label: 'Ecosystem', href: '/ecosystem' },
      { label: 'Platform Studio', href: '/platform-studio' },
      { label: 'Innovation Lab', href: '/innovation-lab' },
    ],
  },
  {
    title: 'Your account',
    links: [
      { label: 'Profile', href: '/profile' },
      { label: 'Settings', href: '/settings' },
      { label: 'Notifications', href: '/notifications' },
      { label: 'Sign in', href: '/auth' },
    ],
  },
]

export function SmartCardFooter() {
  return (
    <footer className="border-t border-black/[0.08] dark:border-white/[0.10] bg-[rgb(var(--bg-surface))]">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-9 sm:py-11">
        <nav aria-label="SmartCard AI directory" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-8">
          {FOOTER_GROUPS.map((group) => (
            <section key={group.title} aria-labelledby={`footer-${group.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
              <h2 id={`footer-${group.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className="text-xs font-semibold text-[rgb(var(--text-primary))]">
                {group.title}
              </h2>
              <ul className="mt-3 space-y-2">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-xs text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hover:underline underline-offset-2">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        <div className="mt-8 border-t border-black/[0.08] dark:border-white/[0.10] pt-4 flex flex-col sm:flex-row gap-2 justify-between text-[11px] text-[rgb(var(--text-tertiary))]">
          <p>SmartCard AI · Payment intelligence with privacy built in.</p>
          <p>Zero CVV. Zero PIN. Zero full card numbers.</p>
        </div>
      </div>
    </footer>
  )
}
