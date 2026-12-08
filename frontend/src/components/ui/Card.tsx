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
    'bg-[rgb(var(--bg-surface))] shadow-card hairline-border',
  elevated:
    'bg-[rgb(var(--bg-surface))] shadow-card-lg hairline-border',
  glass:
    'bg-[rgb(var(--bg-surface))] shadow-card hairline-border',
  bordered:
    'bg-[rgb(var(--bg-surface-sub))] hairline-border',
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
        'rounded-[24px] p-5 sm:p-6 transition-all duration-200 ease-apple',
        variantClasses[variant],
        interactive && 'hover:shadow-card-md hover:-translate-y-0.5 active:translate-y-0 cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
