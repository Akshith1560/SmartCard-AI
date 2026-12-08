import type { Metadata, Viewport } from 'next'
import '@/styles/globals.css'
import '@/styles/workspace.css'
import { Providers } from '@/components/layout/Providers'

export const metadata: Metadata = {
  title: 'SmartCard AI — Universal Payment Optimisation Platform',
  description:
    'One purchase. Every possible payment option. One intelligent recommendation. Calculate real net savings across credit cards, debit cards, UPI, wallets, and EMI.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'SmartCard AI',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f2f2f7' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0b0d' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href={process.env.NEXT_PUBLIC_API_URL || 'https://backend-production-2a4c75aa.up.railway.app'} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_API_URL || 'https://backend-production-2a4c75aa.up.railway.app'} />
      </head>
      <body className="min-h-screen antialiased selection:bg-primary-500/20 selection:text-primary-700 dark:selection:text-primary-300">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
