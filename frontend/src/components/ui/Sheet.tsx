'use client'

import React from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { LiquidSurface } from '@/components/ui/LiquidSurface'

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  footer?: React.ReactNode
  className?: string
}

/**
 * Apple HIG Sheet presentation built over Radix Dialog.
 * Enforces independent internal scroll, zero footer/divider overlap down to 306x688,
 * safe-area bottom spacing, Escape/click-outside dismissal, and accessible focus trapping.
 */
export function Sheet({ open, onOpenChange, title, description, children, footer, className }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 dark:bg-black/65 backdrop-blur-sm" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[calc(100vw-1rem)] sm:w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 focus:outline-none',
            className
          )}
        >
          <LiquidSurface size="large" className="w-full max-h-[84dvh] rounded-[22px] p-4 sm:p-6 shadow-card-lg flex flex-col overflow-hidden">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-slate-300/80 dark:bg-zinc-700 sm:hidden shrink-0" />
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[rgb(var(--separator)/var(--separator-alpha))] shrink-0">
            <div className="min-w-0">
              <Dialog.Title className="text-headline text-[rgb(var(--text-primary))] truncate">
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5 line-clamp-2">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="Close modal"
              className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] shrink-0 rounded-full inline-flex items-center justify-center bg-black/5 dark:bg-white/10 text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] focus-ring transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <div className="overflow-y-auto overscroll-contain pt-3 pb-2 min-h-0 flex-1 pr-0.5">
            {children}
          </div>
          {footer && (
            <div className="pt-3 mt-1 border-t border-[rgb(var(--separator)/var(--separator-alpha))] shrink-0 safe-pb">
              {footer}
            </div>
          )}
          </LiquidSurface>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
