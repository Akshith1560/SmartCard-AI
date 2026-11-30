'use client'

import React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SwitchProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label?: string
  description?: string
  disabled?: boolean
  id?: string
}

/**
 * Apple HIG Switch toggle built on Radix UI Switch.
 * Includes non-color checkmark indicator and minimum 44px row touch target.
 */
export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  id,
}: SwitchProps) {
  const autoId = React.useId()
  const switchId = id || autoId

  return (
    <div className="flex items-center justify-between gap-4 min-h-[44px] py-1">
      {(label || description) && (
        <label
          htmlFor={switchId}
          className={cn('flex-1 cursor-pointer select-none', disabled && 'opacity-50 cursor-not-allowed')}
        >
          {label && (
            <span className="block text-sm font-medium text-[rgb(var(--text-primary))]">{label}</span>
          )}
          {description && (
            <span className="block text-xs text-[rgb(var(--text-secondary))] mt-0.5">{description}</span>
          )}
        </label>
      )}
      <SwitchPrimitive.Root
        id={switchId}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className={cn(
          'relative inline-flex h-[30px] w-[50px] shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus-ring disabled:opacity-50 disabled:cursor-not-allowed',
          checked
            ? 'bg-accent-600 dark:bg-accent-500'
            : 'bg-slate-300/90 dark:bg-zinc-700'
        )}
      >
        <SwitchPrimitive.Thumb
          className={cn(
            'pointer-events-none flex h-[26px] w-[26px] items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ease-apple',
            checked ? 'translate-x-5' : 'translate-x-0'
          )}
        >
          {checked && <Check className="w-3 h-3 text-accent-700 stroke-[3]" aria-hidden="true" />}
        </SwitchPrimitive.Thumb>
      </SwitchPrimitive.Root>
    </div>
  )
}
