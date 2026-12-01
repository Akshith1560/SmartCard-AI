import React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'default' | 'elevated' | 'glass' | 'bordered'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  interactive?: boolean
}

const variantClasses: Record<CardVariant, string> = {
  default:
    'bg-[rgb(var(--bg-surface))] shadow-card',
  elevated:
    'bg-[rgb(var(--bg-surface))] shadow-card-lg',
  glass:
    'bg-[rgb(var(--bg-surface))] shadow-card',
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
        'rounded-[18px] p-5 sm:p-6 transition-all duration-200 ease-apple',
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
