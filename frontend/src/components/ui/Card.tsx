import React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'default' | 'elevated' | 'glass' | 'bordered'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  interactive?: boolean
}

/**
 * Apple HIG Layer 1 Content Surface:
 * - Consistent 18px radius with a crisp one-pixel hairline border
 * - Crisp opaque/tinted surface (no stacked glass-on-glass visual noise over content)
 * - Symmetrical padding rhythm across mobile and desktop
 */
const variantClasses: Record<CardVariant, string> = {
  default:
    'bg-[rgb(var(--bg-surface-sub))] border border-black/[0.08] dark:border-white/[0.10]',
  elevated:
    'bg-[rgb(var(--bg-surface-sub))] border border-black/[0.08] dark:border-white/[0.10]',
  glass:
    'bg-[rgb(var(--bg-surface))] border border-black/[0.08] dark:border-white/[0.10]',
  bordered:
    'bg-[rgb(var(--bg-surface-sub))] border border-black/[0.08] dark:border-white/[0.10]',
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
