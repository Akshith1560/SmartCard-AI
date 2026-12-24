'use client'

import React, { useCallback, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowUpRight,
  CreditCard,
  Info,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react'
import type { PaymentMethod } from '@/lib/types'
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

  const cardRef = useRef<HTMLDivElement | null>(null)
  const [flipped, setFlipped] = useState(false)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25, active: false })

  // Desktop-only GPU-accelerated 3D tilt + metallic sheen (skipped on touch for locked 120 FPS)
  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    const ry = (px - 0.5) * 10
    const rx = (0.5 - py) * 8
    setTilt({
      rx,
      ry,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    })
  }, [])

  const handlePointerLeave = useCallback(() => {
    setTilt((prev) => (prev.active ? { rx: 0, ry: 0, gx: 50, gy: 25, active: false } : prev))
  }, [])

  const rewardSummary = method.card_product
    ? `${method.card_product.reward_rate}${
        method.card_product.reward_type === 'CASHBACK' ? '% Cashback' : ' pts / ₹100'
      }`
    : method.type === 'UPI'
      ? 'Instant Zero-Fee UPI'
      : 'Zero-Fee Digital Rail'

  const feeSummary = method.card_product
    ? method.card_product.is_lifetime_free
      ? 'Lifetime Free'
      : `${formatINR(method.card_product.annual_fee)} / yr`
    : '₹0'

  const cardLabel = method.nickname || method.card_product?.name || method.type.replace('_', ' ')

  return (
    <div
      ref={cardRef}
      onClick={() => onSelect?.(method)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        tilt.active
          ? {
              transform: `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-2px)`,
            }
          : undefined
      }
      className={`sc-scroll-card group relative overflow-hidden rounded-2xl text-white shadow-card-lg border border-white/20 transition-transform duration-200 ease-out will-change-transform ${gradClass} ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } ${onSelect ? 'cursor-pointer' : ''}`}
    >
      {/* Dynamic holographic specular sheen (mouse pointer on desktop, soft static glow on mobile) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: tilt.active ? 0.95 : 0.45,
          background: `radial-gradient(circle 220px at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.28), rgba(255,255,255,0.06) 45%, transparent 72%)`,
        }}
      />

      {/* Subtle architectural diagonal light line & top hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10"
      />

      {!flipped ? (
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:gap-5">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-[11px] uppercase tracking-[0.16em] text-white/75 font-semibold">
                  {method.bank?.short_name || method.type.replace('_', ' ')}
                </p>
                {method.card_product?.is_lifetime_free && (
                  <span className="rounded-full bg-emerald-400/20 border border-emerald-300/35 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-100">
                    LTF
                  </span>
                )}
              </div>
              <h3 className="mt-0.5 truncate text-base sm:text-lg font-bold tracking-tight drop-shadow-sm">
                {cardLabel}
              </h3>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="rounded-lg bg-black/20 border border-white/20 px-2.5 py-1 text-[11px] font-semibold tracking-wide">
                {method.network || method.type}
              </span>
              {!compact && (
                <button
                  type="button"
                  aria-label={`Inspect ${cardLabel} details`}
                  onClick={(e) => {
                    e.stopPropagation()
                    setFlipped(true)
                  }}
                  className="p-1.5 rounded-lg bg-white/12 hover:bg-white/25 border border-white/15 transition-colors"
                  title="Quick inspect perks & actions"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  aria-label={`Remove ${method.nickname || 'payment method'}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(method.id)
                  }}
                  className="p-1.5 rounded-lg bg-white/12 hover:bg-red-500/80 border border-white/15 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Realistic Metallic EMV Chip + Contactless Wave + Masked Number */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {isCard ? (
                <div
                  aria-hidden="true"
                  className="h-7 w-10 shrink-0 rounded-md border border-amber-200/60 bg-gradient-to-br from-amber-100/90 via-amber-300/85 to-yellow-600/85 shadow-inner relative overflow-hidden"
                >
                  <div className="absolute inset-x-0 top-1/2 h-px bg-amber-900/30" />
                  <div className="absolute inset-y-0 left-1/3 w-px bg-amber-900/30" />
                  <div className="absolute inset-y-0 right-1/3 w-px bg-amber-900/30" />
                </div>
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/20">
                  {method.type === 'UPI' ? (
                    <Smartphone className="w-4 h-4 text-white" />
                  ) : (
                    <Wallet className="w-4 h-4 text-white" />
                  )}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-sm tracking-[0.14em] text-white/95 truncate">
                  {isCard && <CreditCard className="w-3.5 h-3.5 text-white/75 shrink-0 hidden sm:inline" />}
                  <span className="truncate">
                    {method.last4 ? maskCardNumber(method.last4) : method.type.replace('_', ' ')}
                  </span>
                </div>
                {compact && (
                  <p className="text-[11px] text-white/70 truncate mt-0.5">{rewardSummary}</p>
                )}
              </div>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/15 border border-emerald-300/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
              <ShieldCheck className="w-3 h-3" />
              Masked
            </span>
          </div>

          {/* Bottom Telemetry Strip */}
          {!compact && (
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15 text-xs">
              <div>
                <p className="text-[11px] text-white/65">Annual Fee</p>
                <p className="font-semibold tabular-nums mt-0.5">{feeSummary}</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-white/65">Base Yield / Pts</p>
                <p className="font-semibold tabular-nums mt-0.5 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-200" />
                  {rewardSummary}
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Interactive Smart Back-Face (Zero sensitive digits — only perks, yield & quick action) */
        <div className="relative z-10 flex flex-col justify-between gap-4 min-h-[158px]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-white/70 font-semibold">
                SmartCard Intel
              </p>
              <h4 className="text-sm sm:text-base font-bold truncate">{cardLabel}</h4>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                setFlipped(false)
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 px-2.5 py-1 text-[11px] font-semibold transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Front
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-black/20 border border-white/15 p-2.5">
              <p className="text-[10px] text-white/65 uppercase tracking-wider">Rail & Network</p>
              <p className="mt-0.5 font-semibold truncate">
                {method.network || method.type.replace('_', ' ')}
              </p>
            </div>
            <div className="rounded-xl bg-black/20 border border-white/15 p-2.5">
              <p className="text-[10px] text-white/65 uppercase tracking-wider">Reward Engine</p>
              <p className="mt-0.5 font-semibold truncate">{rewardSummary}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-100/90">
              <ShieldCheck className="w-3.5 h-3.5" />
              Zero CVV / PIN / PAN stored
            </span>
            <Link
              href="/analyse"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-lg bg-white text-slate-900 hover:bg-white/90 px-2.5 py-1 text-[11px] font-bold transition-colors"
            >
              Test Spend
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
