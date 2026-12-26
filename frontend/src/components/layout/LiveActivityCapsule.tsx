'use client'

import { useHydratedReducedMotion } from '@/lib/useHydratedReducedMotion'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, Loader2, Sparkles, Wifi, WifiOff, X } from 'lucide-react'
import { useActivityStore } from '@/lib/stores/activityStore'
import { Symbol, SymbolReplace } from '@/components/ui/Symbol'
import { LiquidSurface } from '@/components/ui/LiquidSurface'
import { nextgenApi } from '@/lib/api/endpoints'
import { useAuthStore } from '@/lib/stores/authStore'
import { useRecommendationStore } from '@/lib/stores/recommendationStore'
import { cn, formatINR } from '@/lib/utils'

interface HealthSnapshot {
  overall_platform_health?: string
  unresolved_offer_conflicts?: number
  services?: { status?: string; name?: string }[]
}

/**
 * Island-style activity capsule for web chrome: one glass surface that springs between a pill and a panel.
 * Surfaces live backend health, session mode, and active checkout calculation without obscuring page content.
 * Note: This is a responsive web UI capsule (not native iOS ActivityKit).
 */
export function LiveActivityCapsule() {
  const reduceMotion = useHydratedReducedMotion()
  const { user, isDemoMode, isAuthenticated } = useAuthStore()
  const { currentResult } = useRecommendationStore()
  const [expanded, setExpanded] = useState(false)
  const [closing, setClosing] = useState(false)
  const shellOpen = expanded || closing
  const [health, setHealth] = useState<HealthSnapshot | null>(null)
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const islandRef = useRef<HTMLElement | null>(null)
  const [compactWidth, setCompactWidth] = useState<number | undefined>()
  const { activities, dismiss } = useActivityStore()
  const latest = activities[0]
  const running = activities.filter((a) => a.status === 'running').length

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

  const compactLabel = latest
    ? latest.status === 'running'
      ? `${latest.kind}…`
      : latest.status === 'error'
      ? `${latest.kind} failed`
      : latest.status === 'warning'
      ? `${latest.kind}: review`
      : `${latest.kind} done`
    : bestRec
    ? `Best: ${formatINR(bestRec.net_benefit)}`
    : backendReachable === false
    ? 'Offline'
    : isDemoMode
    ? 'Demo account'
    : isAuthenticated
    ? 'Synced'
    : 'Live Engine'

  const toggle = () => {
    if (expanded) setClosing(true)
    if (!shellOpen && islandRef.current) setCompactWidth(islandRef.current.offsetWidth)
    setExpanded((v) => !v)
  }

  return (
    <div ref={wrapperRef} className="relative h-9" style={{ minWidth: shellOpen ? compactWidth : undefined }}>
      <LiquidSurface as="div" size={shellOpen ? 'large' : 'compact'} fluid
        ref={(node: HTMLElement | null) => { islandRef.current = node }}
        style={{ borderRadius: shellOpen ? 26 : 18 }}
        data-island={shellOpen ? 'open' : 'closed'}
        className={cn(
          'liquid-glass-island overflow-hidden',
          shellOpen
            ? 'liquid-glass-popover island-open z-50 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.28)] dark:shadow-[0_28px_68px_-14px_rgba(0,0,0,0.72)] max-sm:absolute max-sm:right-0 max-sm:top-0 max-sm:w-[min(320px,calc(100vw-2.5rem))] sm:absolute sm:right-0 sm:top-0 sm:w-[320px]'
            : 'relative inline-flex'
        )}
      >
        <button type="button" onClick={toggle} aria-expanded={expanded} aria-label="Live activity status capsule"
          className={cn('relative z-[1] inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 py-1 text-[11px] font-semibold tracking-tight rounded-full focus-ring focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 cursor-pointer whitespace-nowrap', shellOpen && 'w-full rounded-[20px]')}>
        <SymbolReplace stateKey={latest ? latest.status : 'idle'}>
            {latest?.status === 'running' ? (
              <Symbol icon={Loader2} tone="blue" mode="hierarchical" weight="semibold" size={14} effect="pulse" />
            ) : latest?.status === 'success' ? (
              <Symbol icon={CheckCircle2} tone="green" mode="hierarchical" weight="semibold" size={14} effect="scale" effectKey={latest.id} />
            ) : latest?.status === 'warning' ? (
              <Symbol icon={AlertTriangle} tone="orange" mode="hierarchical" weight="semibold" size={14} effect="bounce" effectKey={latest.id} />
            ) : latest?.status === 'error' ? (
              <Symbol icon={AlertCircle} tone="red" mode="hierarchical" weight="semibold" size={14} effect="bounce" effectKey={latest.id} />
            ) : (
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${backendReachable === false ? 'bg-amber-500' : bestRec ? 'bg-emerald-500' : 'bg-primary-500'}`}
                aria-hidden="true"
              />
            )}
          </SymbolReplace>
          <span className={`hidden sm:inline max-w-[170px] truncate ${statusTone}`}>{compactLabel}</span>{running > 1 && <span className="hidden sm:inline text-[10px] tabular-nums text-[rgb(var(--text-tertiary))]">+{running - 1}</span>}
          <Activity className="w-3.5 h-3.5 sm:hidden text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
          <ChevronDown
            className={`w-3 h-3 text-[rgb(var(--text-tertiary))] transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        <AnimatePresence initial={false} onExitComplete={() => setClosing(false)}>
          {expanded && (
            <motion.div key="panel" role="dialog" aria-label="SmartCard Live Activity Summary"
              initial={reduceMotion ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }}
              className="relative z-[1] overflow-hidden space-y-3 text-xs px-4 pb-4 pt-1">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[rgb(var(--separator)/var(--separator-alpha))]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-[rgb(var(--text-primary))]">Live Activity Capsule</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[rgb(var(--text-secondary))]">
                {backendReachable === null ? (
                  <>Checking API…</>
                ) : backendReachable === false ? (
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

            {activities.length > 0 && (
              <ul className="space-y-1.5" aria-label="Recent activity">
                {activities.slice(0, 4).map((a) => (
                  <li key={a.id} className="inset-panel rounded-[14px] px-3 py-2 flex items-start gap-2">
                    <span className="mt-0.5">
                      {a.status === 'running' ? <Symbol icon={Loader2} tone="blue" mode="hierarchical" size={14} effect="pulse" />
                        : a.status === 'success' ? <Symbol icon={CheckCircle2} tone="green" mode="hierarchical" size={14} />
                        : a.status === 'warning' ? <Symbol icon={AlertTriangle} tone="orange" mode="hierarchical" size={14} />
                        : <Symbol icon={AlertCircle} tone="red" mode="hierarchical" size={14} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-[rgb(var(--text-primary))] truncate">{a.kind}</span>
                      <span className="block text-[11px] text-[rgb(var(--text-secondary))]">
                        {a.status === 'running' ? 'Running' : a.status === 'success' ? 'Completed' : a.status === 'warning' ? 'Needs review' : 'Failed'}
                        {a.detail ? ` · ${a.detail}` : ''}
                      </span>
                    </span>
                    {a.status !== 'running' && (
                      <button type="button" aria-label={`Dismiss ${a.kind}`} onClick={() => dismiss(a.id)} className="min-w-[28px] min-h-[28px] grid place-items-center rounded-full text-[rgb(var(--text-tertiary))] hover:bg-black/5 dark:hover:bg-white/10 focus-ring">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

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
                    ? `Signed in as ${user?.full_name}${isDemoMode ? ' (demo account, sample data)' : ''}.`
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
                {!health ? (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-[rgb(var(--text-tertiary))] shrink-0" aria-hidden="true" />
                    Engine status unknown
                  </>
                ) : degradedCount > 0 ? (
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
      </LiquidSurface>
    </div>
  )
}
