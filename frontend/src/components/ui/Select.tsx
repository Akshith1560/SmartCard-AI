'use client'

import React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  hint?: string
  error?: string
}

/**
 * Cupertino-aligned accessible native picker with custom chevron and 44px minimum hit height.
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, hint, error, id, children, ...props }, ref) => {
    const autoId = React.useId()
    const selectId = id || autoId

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs sm:text-sm font-medium text-[rgb(var(--text-primary))]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            style={{
              WebkitAppearance: 'none',
              MozAppearance: 'none',
              appearance: 'none',
              backgroundImage: 'none',
            }}
            className={cn(
              'w-full min-h-[44px] appearance-none rounded-[12px] px-3.5 pr-9 text-sm bg-[rgb(var(--bg-surface))] text-[rgb(var(--text-primary))] control-border transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500/25 focus:border-primary-600 dark:focus:border-primary-500',
              error && 'border-danger-500 focus:border-danger-500 focus:ring-danger-500/20',
              className
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            className="w-4 h-4 text-[rgb(var(--text-secondary))] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
        {error && <p className="text-xs text-danger-600 dark:text-red-400">{error}</p>}
        {!error && hint && <p className="text-xs text-[rgb(var(--text-secondary))]">{hint}</p>}
      </div>
    )
  }
)
Select.displayName = 'Select'
