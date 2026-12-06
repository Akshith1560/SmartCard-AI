'use client'

import React from 'react'
import { motion, HTMLMotionProps } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SPRING_SNAPPY } from '@/lib/motion'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'outline' | 'accent'
type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  children?: React.ReactNode
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-600 dark:bg-primary-500 text-white hover:bg-primary-700 dark:hover:bg-primary-400 shadow-primary/35 border border-transparent',
  accent:
    'bg-accent-600 dark:bg-accent-500 text-white dark:text-zinc-950 font-semibold hover:bg-accent-700 dark:hover:bg-accent-400 shadow-accent/30 border border-transparent',
  secondary:
    'bg-black/[0.06] text-[rgb(var(--text-primary))] hover:bg-black/[0.10] dark:bg-white/[0.10] dark:hover:bg-white/[0.16] border border-transparent',
  outline:
    'bg-[rgb(var(--bg-surface))] text-[rgb(var(--text-primary))] control-border hover:bg-black/[0.03] dark:hover:bg-white/[0.06]',
  ghost:
    'bg-transparent text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] border border-transparent',
  destructive:
    'bg-danger-600 dark:bg-danger-500 text-white hover:opacity-90 border border-transparent',
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 text-xs rounded-[11px] gap-1.5',
  md: 'min-h-[44px] px-4 sm:px-5 text-sm rounded-[12px] gap-2',
  lg: 'min-h-[50px] px-6 text-[15px] rounded-[14px] gap-2',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      children,
      onPointerMove,
      ...props
    },
    ref
  ) => {
    return (
      <motion.button
        ref={ref}
        whileTap={{ scale: disabled || isLoading ? 1 : 0.97 }}
        transition={SPRING_SNAPPY}
        disabled={disabled || isLoading}
        onPointerMove={(event) => {
          if (event.pointerType === 'mouse') {
            const rect = event.currentTarget.getBoundingClientRect()
            event.currentTarget.style.setProperty('--lg-pointer-x', `${event.clientX - rect.left}px`)
            event.currentTarget.style.setProperty('--lg-pointer-y', `${event.clientY - rect.top}px`)
          }
          onPointerMove?.(event)
        }}
        className={cn(
          'studio-light inline-flex items-center justify-center font-medium tracking-[-0.008em] transition-colors duration-150 focus-ring disabled:opacity-45 disabled:pointer-events-none select-none cursor-pointer',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        ) : (
          leftIcon
        )}
        <span>{children}</span>
        {!isLoading && rightIcon}
      </motion.button>
    )
  }
)
Button.displayName = 'Button'
