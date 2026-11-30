'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  leftIcon?: React.ReactNode
  rightElement?: React.ReactNode
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, leftIcon, rightElement, id, maxLength, value, ...props }, ref) => {
    const generatedId = React.useId()
    const inputId = id || generatedId
    const strLen = typeof value === 'string' ? value.length : undefined

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={inputId}
              className="block text-xs sm:text-sm font-medium text-[rgb(var(--text-primary))]"
            >
              {label}
            </label>
            {maxLength && strLen !== undefined && (
              <span className="text-caption text-[rgb(var(--text-tertiary))] tabular-nums">
                {strLen}/{maxLength}
              </span>
            )}
          </div>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 text-[rgb(var(--text-tertiary))] pointer-events-none flex items-center">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            maxLength={maxLength}
            value={value}
            className={cn(
              'w-full min-h-[44px] rounded-[12px] control-border bg-[rgb(var(--bg-surface))] px-3.5 text-sm text-[rgb(var(--text-primary))] placeholder:text-[rgb(var(--text-tertiary))] transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600 dark:focus:border-primary-500',
              leftIcon && 'pl-10',
              rightElement && 'pr-10',
              error && 'border-danger-500 focus:border-danger-500 focus:ring-danger-500/20',
              className
            )}
            aria-invalid={!!error}
            {...props}
          />
          {rightElement && (
            <div className="absolute right-3 flex items-center">{rightElement}</div>
          )}
        </div>
        {error && <p className="text-xs text-danger-600 dark:text-red-400">{error}</p>}
        {!error && hint && <p className="text-xs text-[rgb(var(--text-secondary))]">{hint}</p>}
      </div>
    )
  }
)
Input.displayName = 'Input'
