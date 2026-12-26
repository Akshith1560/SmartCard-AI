'use client'

import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'

import React from 'react'
import { motion, HTMLMotionProps } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { APPLE_SPRING_SNAPPY } from '@/lib/applePrinciples'
import { releaseStudioLight, trackStudioLight } from '@/lib/studioLight'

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

/**
 * Apple HIG Pill / Concentric Touch Targets:
 * - Minimum 44px height on standard & large actions for effortless tap accuracy on phones
 * - Studio light inside buttons responds to mouse on desktop and tactile press on mobile
 */
const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] px-4 text-xs rounded-full gap-1.5',
  md: 'min-h-[44px] px-5 text-sm rounded-full gap-2',
  lg: 'min-h-[50px] px-6 text-[15px] rounded-full gap-2',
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
      onPointerDown,
      onPointerUp,
      onPointerLeave,
      ...props
    },
    ref
  ) => {
    const reduceMotion = useHydratedReducedMotion()
    const useStudioLight = variant === 'primary' || variant === 'accent'

    return (
      <motion.button
        ref={ref}
        whileTap={reduceMotion || disabled || isLoading ? undefined : { scale: 0.965 }}
        transition={APPLE_SPRING_SNAPPY}
        disabled={disabled || isLoading}
        onPointerMove={(event) => {
          if (useStudioLight && event.pointerType === 'mouse') trackStudioLight(event.currentTarget, event.clientX, event.clientY)
          onPointerMove?.(event)
        }}
        onPointerDown={(event) => {
          if (useStudioLight && event.pointerType === 'touch') trackStudioLight(event.currentTarget, event.clientX, event.clientY)
          onPointerDown?.(event)
        }}
        onPointerUp={(event) => {
          if (useStudioLight && event.pointerType === 'touch') releaseStudioLight(event.currentTarget)
          onPointerUp?.(event)
        }}
        onPointerLeave={(event) => {
          if (useStudioLight) releaseStudioLight(event.currentTarget)
          onPointerLeave?.(event)
        }}
        className={cn(
          useStudioLight && 'studio-light',
          'inline-flex items-center justify-center font-medium tracking-[-0.01em] transition-colors duration-150 focus-ring disabled:opacity-45 disabled:pointer-events-none select-none cursor-pointer',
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
