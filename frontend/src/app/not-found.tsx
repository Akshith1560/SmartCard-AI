import React from 'react'
import Link from 'next/link'
import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[rgb(var(--bg-canvas))] flex items-center justify-center p-6">
      <Card variant="elevated" className="max-w-md w-full text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-[14px] bg-primary-500/12 text-primary-600 dark:text-primary-400 flex items-center justify-center">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary-600 dark:text-primary-400">404</p>
          <h1 className="text-title-2">Page not found</h1>
          <p className="text-footnote text-[rgb(var(--text-secondary))]">
            The payment screen or offer you requested does not exist or has expired.
          </p>
        </div>
        <Link href="/dashboard" className="block">
          <Button className="w-full">Return to Dashboard</Button>
        </Link>
      </Card>
    </div>
  )
}
