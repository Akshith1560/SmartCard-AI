import React from 'react'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'

export default function Loading() {
  return (
    <div className="min-h-screen bg-[rgb(var(--bg-canvas))] p-6 max-w-5xl mx-auto">
      <LoadingSkeleton rows={4} />
    </div>
  )
}
