'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { CreditCard, ShieldCheck, Smartphone, Trash2, Wallet } from 'lucide-react'
import type { PaymentMethod } from '@/lib/types'
import { SPRING_SNAPPY } from '@/lib/motion'
import { formatINR, getBankGradientClass, maskCardNumber } from '@/lib/utils'

interface PaymentMethodCardProps {
  method: PaymentMethod
  onRemove?: (id: string) => void
  onSelect?: (method: PaymentMethod) => void
  compact?: boolean
}

export function PaymentMethodCard({
  method,
  onRemove,
  onSelect,
  compact = false,
}: PaymentMethodCardProps) {
  const bankName = method.bank?.name || method.nickname || 'SmartCard'
  const gradClass = getBankGradientClass(bankName)
  const isCard = method.type === 'CREDIT_CARD' || method.type === 'DEBIT_CARD'

  return (
    <motion.div
      whileHover={onSelect ? { y: -2 } : undefined}
      whileTap={onSelect ? { scale: 0.985 } : undefined}
      transition={SPRING_SNAPPY}
      onClick={() => onSelect?.(method)}
      className={`relative overflow-hidden rounded-[20px] text-white shadow-card-lg ring-1 ring-white/15 ${gradClass} ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } ${onSelect ? 'cursor-pointer' : ''}`}
    >
      {/* Subtle Apple Wallet top specular sheen */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      <div className="relative z-10 flex flex-col justify-between gap-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.1em] text-white/75 font-semibold">
              {method.bank?.short_name || method.type.replace('_', ' ')}
            </p>
            <h3 className="text-base sm:text-[17px] font-semibold tracking-tight mt-0.5 truncate">
              {method.nickname || method.card_product?.name || method.type.replace('_', ' ')}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide backdrop-blur-md">
              {method.network || method.type}
            </span>
            {onRemove && (
              <button
                type="button"
                aria-label={`Remove ${method.nickname || 'payment method'}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onRemove(method.id)
                }}
                className="min-w-[36px] min-h-[36px] rounded-full inline-flex items-center justify-center bg-white/12 hover:bg-red-500/80 transition-colors focus-ring"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2 font-mono tracking-wider text-white/95">
            {isCard ? (
              <CreditCard className="w-4 h-4 text-white/80" aria-hidden="true" />
            ) : method.type === 'UPI' ? (
              <Smartphone className="w-4 h-4 text-white/80" aria-hidden="true" />
            ) : (
              <Wallet className="w-4 h-4 text-white/80" aria-hidden="true" />
            )}
            <span>
              {method.last4 ? maskCardNumber(method.last4) : method.type.replace('_', ' ')}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Masked
          </span>
        </div>

        {!compact && (
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15 text-xs">
            <div>
              <p className="text-white/65">Annual Fee</p>
              <p className="font-semibold tabular-nums mt-0.5">
                {method.card_product
                  ? method.card_product.is_lifetime_free
                    ? 'Lifetime Free'
                    : formatINR(method.card_product.annual_fee)
                  : '₹0'}
              </p>
            </div>
            <div>
              <p className="text-white/65">Base Yield / Pts</p>
              <p className="font-semibold tabular-nums mt-0.5">
                {method.card_product
                  ? `${method.card_product.reward_rate}${
                      method.card_product.reward_type === 'CASHBACK' ? '% CB' : ' pts/₹100'
                    }`
                  : 'Zero-fee Rail'}
              </p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  )
}
