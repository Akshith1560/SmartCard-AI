'use client'

import React from 'react'
import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="min-h-screen bg-[rgb(var(--bg-canvas))] flex items-center justify-center p-6">
      <Card variant="elevated" className="max-w-md w-full text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-[14px] bg-danger-500/12 text-danger-600 dark:text-red-400 flex items-center justify-center">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-title-2">Something went wrong</h1>
          <p className="text-footnote text-[rgb(var(--text-secondary))]">
            {error.message || 'An unexpected interface error occurred.'}
          </p>
        </div>
        <Button onClick={reset} className="w-full">Try Again</Button>
      </Card>
    </div>
  )
}
