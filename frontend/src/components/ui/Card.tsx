import React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'default' | 'elevated' | 'glass' | 'bordered'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  interactive?: boolean
}

/**
 * Apple HIG Layer 1 Content Surface:
 * - Concentric 24px outer radius (pairs with 14px inner elements after 10-20px padding)
 * - Crisp opaque/tinted surface (no stacked glass-on-glass visual noise over content)
 * - Symmetrical padding rhythm across mobile and desktop
 */
const variantClasses: Record<CardVariant, string> = {
  default:
    'bg-white border border-black/[0.06] dark:border-white/[0.08]',
  elevated:
    'bg-white border border-black/[0.06] dark:border-white/[0.08]',
  glass:
    'bg-[rgb(var(--bg-surface))] border border-black/[0.06] dark:border-white/[0.08]',
  bordered:
    'bg-[rgb(var(--bg-surface-sub))] border border-black/[0.06] dark:border-white/[0.08]',
}

export function Card({
  className,
  variant = 'default',
  interactive = false,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg p-6 transition-all duration-200 ease-apple',
        variantClasses[variant],
        interactive && 'hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
