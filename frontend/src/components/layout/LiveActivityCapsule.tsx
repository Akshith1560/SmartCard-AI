'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, AlertCircle, CheckCircle2, ChevronDown, Sparkles, Wifi, WifiOff } from 'lucide-react'
import { nextgenApi } from '@/lib/api/endpoints'
import { useAuthStore } from '@/lib/stores/authStore'
import { useRecommendationStore } from '@/lib/stores/recommendationStore'
import { SPRING_SNAPPY } from '@/lib/motion'
import { formatINR } from '@/lib/utils'

interface HealthSnapshot {
  overall_platform_health?: string
  unresolved_offer_conflicts?: number
  services?: { status?: string; name?: string }[]
}

/**
 * Dynamic Island-inspired Floating Activity Capsule for web chrome.
 * Surfaces live backend health, session mode, and active checkout calculation without obscuring page content.
 * Note: This is a responsive web UI capsule (not native iOS ActivityKit).
 */
export function LiveActivityCapsule() {
  const { user, isDemoMode, isAuthenticated } = useAuthStore()
  const { currentResult } = useRecommendationStore()
  const [expanded, setExpanded] = useState(false)
  const [health, setHealth] = useState<HealthSnapshot | null>(null)
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    nextgenApi
      .integrationHealth()
      .then((res) => {
        if (!active) return
        setHealth(res as HealthSnapshot)
        setBackendReachable(true)
      })
      .catch(() => {
        if (!active) return
        setBackendReachable(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!expanded) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setExpanded(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onClickOutside)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onClickOutside)
    }
  }, [expanded])

  const bestRec = currentResult?.best_recommendation
  const degradedCount = (health?.services || []).filter((s) => s.status && s.status !== 'OPERATIONAL').length

  const statusTone =
    backendReachable === false
      ? 'text-amber-600 dark:text-amber-400'
      : bestRec
      ? 'text-accent-700 dark:text-accent-400'
      : 'text-primary-600 dark:text-primary-400'

  const compactLabel = bestRec
    ? `Best: ${formatINR(bestRec.net_benefit)}`
    : backendReachable === false
    ? 'Offline'
    : isDemoMode
    ? 'Demo Live'
    : isAuthenticated
    ? 'Synced'
    : 'Live Engine'

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label="Live activity status capsule"
        className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1 rounded-full liquid-glass-orb text-[11px] font-semibold tracking-tight text-[rgb(var(--text-primary))] transition-all hover:scale-[1.02] active:scale-[0.98] focus-ring cursor-pointer whitespace-nowrap"
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            backendReachable === false
              ? 'bg-amber-500'
              : bestRec
              ? 'bg-emerald-500 animate-pulse'
              : 'bg-primary-500'
          }`}
          aria-hidden="true"
        />
        <span className={`hidden sm:inline ${statusTone}`}>{compactLabel}</span>
        <Activity className="w-3.5 h-3.5 sm:hidden text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
        <ChevronDown
          className={`w-3 h-3 text-[rgb(var(--text-tertiary))] transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={SPRING_SNAPPY}
            role="dialog"
            aria-label="SmartCard Live Activity Summary"
            className="fixed sm:absolute right-2 sm:right-0 top-16 sm:top-12 w-[calc(100vw-1rem)] max-w-[320px] rounded-[20px] material-elevated hairline-border p-4 z-50 space-y-3 text-xs shadow-card-lg"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[rgb(var(--separator)/var(--separator-alpha))]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-[rgb(var(--text-primary))]">Live Activity Capsule</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[rgb(var(--text-secondary))]">
                {backendReachable === false ? (
                  <>
                    <WifiOff className="w-3 h-3 text-amber-500" aria-hidden="true" /> Unreachable
                  </>
                ) : (
                  <>
                    <Wifi className="w-3 h-3 text-emerald-500" aria-hidden="true" /> API Connected
                  </>
                )}
              </span>
            </div>

            {bestRec ? (
              <div className="rounded-[14px] bg-accent-500/10 border border-accent-500/20 p-3 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-accent-700 dark:text-accent-300">
                  Latest Recommendation
                </p>
                <p className="font-semibold text-[rgb(var(--text-primary))] truncate">
                  {bestRec.payment_method?.nickname || bestRec.payment_method?.type || 'Top Option'}
                </p>
                <p className="text-[rgb(var(--text-secondary))] tabular-nums">
                  Net Benefit: <strong className="text-accent-700 dark:text-accent-400">{formatINR(bestRec.net_benefit)}</strong> · Payable {formatINR(bestRec.final_payable_amount)}
                </p>
                <Link
                  href="/analyse"
                  onClick={() => setExpanded(false)}
                  className="inline-block pt-1 text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                >
                  Open full comparison →
                </Link>
              </div>
            ) : (
              <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3 space-y-1">
                <p className="font-medium text-[rgb(var(--text-primary))]">Ready to optimise next spend</p>
                <p className="text-[11px] text-[rgb(var(--text-secondary))]">
                  {isAuthenticated
                    ? `Signed in as ${user?.full_name}${isDemoMode ? ' (Demo DB Account)' : ''}.`
                    : 'Browsing in Guest Mode — sign in or enter Demo Mode to evaluate personal cards.'}
                </p>
                <Link
                  href="/analyse"
                  onClick={() => setExpanded(false)}
                  className="inline-block pt-1 text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline"
                >
                  Launch Purchase Optimiser →
                </Link>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-[11px] text-[rgb(var(--text-secondary))]">
              <span className="inline-flex items-center gap-1.5">
                {degradedCount > 0 ? (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                    {degradedCount} rail advisory active
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                    Core engine operational
                  </>
                )}
              </span>
              <Link
                href="/platform-studio"
                onClick={() => setExpanded(false)}
                className="font-medium text-primary-600 dark:text-primary-400 hover:underline shrink-0"
              >
                Health &amp; Rules
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
