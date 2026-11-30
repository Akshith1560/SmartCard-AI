import React from 'react'
import { CreditCard } from 'lucide-react'

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" role="status" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="rounded-[18px] bg-[rgb(var(--bg-surface))] shadow-card p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 rounded-lg skeleton" />
            <div className="h-5 w-20 rounded-full skeleton" />
          </div>
          <div className="h-6 w-3/5 rounded-lg skeleton" />
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="h-10 rounded-xl skeleton" />
            <div className="h-10 rounded-xl skeleton" />
            <div className="h-10 rounded-xl skeleton" />
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Modeled after Apple's ContentUnavailableView: clean icon container,
 * clear explanation headline, concise guidance, and actionable CTA.
 */
export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description: string
  action?: React.ReactNode
  icon?: React.ReactNode
}) {
  return (
    <div className="rounded-[20px] bg-[rgb(var(--bg-surface))] shadow-card px-6 py-12 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-[14px] bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-[rgb(var(--text-tertiary))]">
        {icon || <CreditCard className="w-6 h-6" aria-hidden="true" />}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-headline text-[rgb(var(--text-primary))]">{title}</h3>
        <p className="text-footnote text-[rgb(var(--text-secondary))]">{description}</p>
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
