import React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'default' | 'elevated' | 'glass' | 'bordered'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
  interactive?: boolean
}

const variantClasses: Record<CardVariant, string> = {
  default:
    'bg-white/95 dark:bg-zinc-900/90 border border-slate-200/80 dark:border-white/[0.08] shadow-card dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_12px_30px_-14px_rgba(0,0,0,0.65)]',
  elevated:
    'bg-white dark:bg-zinc-900/95 border border-slate-200/90 dark:border-white/[0.11] shadow-card-lg dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_18px_40px_-16px_rgba(0,0,0,0.75)]',
  glass:
    'glass dark:glass-dark shadow-glass border border-white/25 dark:border-white/[0.10]',
  bordered:
    'bg-slate-50/80 dark:bg-zinc-900/65 border border-slate-200 dark:border-white/[0.08]',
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
        'sc-scroll-card relative rounded-2xl p-5 sm:p-6 transition-[transform,box-shadow,border-color] duration-200 ease-out',
        variantClasses[variant],
        interactive &&
          'cursor-pointer hover:-translate-y-0.5 hover:shadow-card-md hover:border-primary-400/40 dark:hover:border-white/20 active:translate-y-0',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}
