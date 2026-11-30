import React from 'react'
import { cn } from '@/lib/utils'

export type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'primary'

const styles: Record<BadgeVariant, string> = {
  success:
    'bg-accent-500/12 text-accent-700 border-accent-500/20 dark:bg-accent-400/15 dark:text-accent-300 dark:border-accent-400/25',
  warning:
    'bg-warning-500/12 text-warning-700 border-warning-500/20 dark:bg-warning-500/15 dark:text-amber-300 dark:border-warning-500/25',
  error:
    'bg-danger-500/12 text-danger-700 border-danger-500/20 dark:bg-danger-500/15 dark:text-red-300 dark:border-danger-500/25',
  info:
    'bg-sky-500/12 text-sky-700 border-sky-500/20 dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/25',
  primary:
    'bg-primary-600/10 text-primary-700 border-primary-600/20 dark:bg-primary-500/18 dark:text-primary-300 dark:border-primary-400/25',
  neutral:
    'bg-black/[0.05] text-[rgb(var(--text-secondary))] border-black/[0.06] dark:bg-white/[0.08] dark:border-white/[0.08]',
}

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: BadgeVariant
  className?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight leading-tight',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
