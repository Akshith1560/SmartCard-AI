'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Lock,
  ThumbsUp,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { SmartIcon } from '@/components/ui/SmartIcon'
import { LiquidSurface } from '@/components/ui/LiquidSurface'
import { innovationApi } from '@/lib/api/endpoints'
import { useAuthStore } from '@/lib/stores/authStore'
import type { InnovationProposal } from '@/lib/types'
import { cn } from '@/lib/utils'

export default function InnovationLabPage() {
  const { isAuthenticated, isOfflineFallback, enterDemoMode } = useAuthStore()
  const [proposals, setProposals] = useState<InnovationProposal[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [expandAll, setExpandAll] = useState(false)
  const [votingId, setVotingId] = useState<string | null>(null)
  const [voteNotice, setVoteNotice] = useState<{ type: 'info' | 'auth' | 'error'; text: string } | null>(null)

  const railRef = useRef<HTMLElement>(null)

  const loadProposals = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const data = await innovationApi.list()
      setProposals(data)
    } catch {
      setLoadError('Unable to reach live Innovation Lab proposals endpoint.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadProposals()
  }, [isAuthenticated])

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(proposals.map((p) => p.category)))],
    [proposals]
  )

  const visible = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? proposals
        : proposals.filter((p) => p.category === categoryFilter),
    [proposals, categoryFilter]
  )

  const countFor = (cat: string) =>
    cat === 'ALL' ? proposals.length : proposals.filter((p) => p.category === cat).length

  const toggleSpecs = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !(expandAll ? prev[id] ?? true : prev[id]) }))
  }

  const isExpanded = (id: string) =>
    expandedIds[id] !== undefined ? expandedIds[id] : expandAll

  const toggleAllSpecs = () => {
    const next = !expandAll
    setExpandAll(next)
    setExpandedIds({})
  }

  const scrollCategories = (dir: 'left' | 'right') => {
    if (!railRef.current) return
    railRef.current.scrollBy({ left: dir === 'left' ? -200 : 200, behavior: 'smooth' })
  }

  const handleVote = async (p: InnovationProposal) => {
    if (!isAuthenticated || isOfflineFallback) {
      setVoteNotice({
        type: 'auth',
        text: `Sign in required to save your vote for "${p.title}". Account-bound voting prevents duplicate counting.`,
      })
      return
    }
    if (votingId) return
    setVotingId(p.id)
    setVoteNotice(null)
    try {
      const updated = p.has_upvoted
        ? await innovationApi.unvote(p.id)
        : await innovationApi.upvote(p.id)
      setProposals((prev) => prev.map((row) => (row.id === p.id ? updated : row)))
      setVoteNotice({
        type: 'info',
        text:
          updated.vote_status === 'removed'
            ? `Removed upvote from ${p.code}.`
            : updated.vote_status === 'already_voted'
            ? `Your upvote on ${p.code} was already recorded.`
            : `Upvote recorded on ${p.code}!`,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save vote right now.'
      if (msg.toLowerCase().includes('401') || msg.toLowerCase().includes('credential')) {
        setVoteNotice({
          type: 'auth',
          text: 'Your session is required to vote. Sign in or enter Demo DB Account.',
        })
      } else {
        setVoteNotice({ type: 'error', text: msg })
      }
    } finally {
      setVotingId(null)
    }
  }

  return (
    <AppShell
      title="SmartCard Innovation Lab"
      subtitle="Continuous R&D proposals for decisions before, during, and after spending"
      actions={
        <Button size="sm" variant="outline" onClick={toggleAllSpecs}>
          {expandAll ? 'Collapse Technical Specs' : 'Expand All 13-Field Specs'}
        </Button>
      }
    >
      {/* Responsive Liquid Glass Category Filter Rail with Mobile Scroll Controls & Desktop Wrapping */}
      <div className="flex items-center gap-2 max-w-full min-w-0">
        <LiquidSurface as="button" type="button" size="compact" fluid
          aria-label="Scroll categories left"
          onClick={() => scrollCategories('left')}
          className="md:hidden min-w-[34px] min-h-[34px] rounded-full inline-flex items-center justify-center shrink-0 focus-ring"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </LiquidSurface>

        <LiquidSurface
          ref={railRef}
          role="tablist"
          aria-label="Filter proposals by category"
          size="regular"
          fluid
          className="flex md:flex-wrap items-center gap-1.5 p-1.5 rounded-[18px] overflow-x-auto md:overflow-visible no-scrollbar flex-1 min-w-0"
        >
          {categories.map((cat) => {
            const selected = categoryFilter === cat
            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  'shrink-0 whitespace-nowrap min-h-[34px] px-3 rounded-[12px] text-xs font-medium transition-all focus-ring cursor-pointer inline-flex items-center gap-1.5',
                  selected
                    ? 'bg-[rgb(var(--bg-surface))] text-primary-700 dark:text-primary-300 font-semibold shadow-card'
                    : 'text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                )}
              >
                <span>{cat === 'ALL' ? 'All Proposals' : cat}</span>
                <span className="text-[10px] opacity-75 tabular-nums">({countFor(cat)})</span>
              </button>
            )
          })}
        </LiquidSurface>

        <LiquidSurface as="button" type="button" size="compact" fluid
          aria-label="Scroll categories right"
          onClick={() => scrollCategories('right')}
          className="md:hidden min-w-[34px] min-h-[34px] rounded-full inline-flex items-center justify-center shrink-0 focus-ring"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </LiquidSurface>
      </div>

      {/* Explicit Auth / Idempotent Vote Feedback Bar */}
      {voteNotice && (
        <div
          role="status"
          className={cn(
            'rounded-[16px] p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 border',
            voteNotice.type === 'auth'
              ? 'bg-primary-500/10 border-primary-500/25 text-[rgb(var(--text-primary))]'
              : voteNotice.type === 'error'
              ? 'bg-danger-500/10 border-danger-500/25 text-danger-700 dark:text-red-300'
              : 'bg-accent-500/10 border-accent-500/25 text-accent-800 dark:text-accent-300'
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            {voteNotice.type === 'auth' && <Lock className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0" aria-hidden="true" />}
            <span>{voteNotice.text}</span>
          </div>
          {voteNotice.type === 'auth' && (
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <Button size="sm" variant="secondary" onClick={() => void enterDemoMode()}>
                Sign In with Demo Account
              </Button>
              <Link href="/auth">
                <Button size="sm">Sign In</Button>
              </Link>
            </div>
          )}
        </div>
      )}

      {loadError && (
        <Card variant="bordered" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-danger-600 dark:text-red-400">{loadError}</p>
          <Button size="sm" variant="outline" onClick={() => void loadProposals()}>
            Retry
          </Button>
        </Card>
      )}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div
          className={cn(
            'grid gap-5',
            visible.length === 1 ? 'grid-cols-1 max-w-3xl mx-auto w-full' : 'grid-cols-1 md:grid-cols-2'
          )}
        >
          {visible.map((p) => {
            const specsOpen = isExpanded(p.id)
            return (
              <Card key={p.id} className="space-y-4 flex flex-col justify-between min-w-0">
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant="primary">{p.code}</Badge>
                      <Badge variant={p.status === 'In Development' ? 'success' : 'neutral'}>
                        {p.status}
                      </Badge>
                      <Badge variant="info">{p.implementation_phase}</Badge>
                      <Badge variant="neutral">{p.category}</Badge>
                    </div>
                    <button
                      type="button"
                      disabled={votingId === p.id}
                      aria-pressed={Boolean(p.has_upvoted)}
                      aria-label={p.has_upvoted ? `Remove upvote for ${p.title}` : `Upvote ${p.title}`}
                      onClick={() => void handleVote(p)}
                      className={cn(
                        'min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums transition-all focus-ring cursor-pointer disabled:opacity-60 shrink-0',
                        p.has_upvoted
                          ? 'bg-primary-600 dark:bg-primary-500 text-white shadow-primary/30'
                          : 'hairline-border bg-[rgb(var(--bg-surface-sub))] hover:bg-primary-50/70 dark:hover:bg-primary-500/15 text-[rgb(var(--text-primary))]'
                      )}
                    >
                      <SmartIcon
                        icon={ThumbsUp}
                        mode={p.has_upvoted ? 'monochrome' : 'hierarchical'}
                        tone="primary"
                        effect={p.has_upvoted ? 'bounce' : 'none'}
                        triggerKey={`${p.id}-${p.upvotes}`}
                        iconClassName="w-3.5 h-3.5"
                      />
                      <span>{p.upvotes}</span>
                    </button>
                  </div>

                  <h2 className="text-headline flex items-start gap-2.5 leading-snug">
                    <SmartIcon icon={FlaskConical} enclosed tone="primary" className="mt-0.5" />
                    <span className="min-w-0">{p.title}</span>
                  </h2>

                  {/* Always-visible scannable Problem & Financial Benefit */}
                  <div className="grid gap-2 text-caption text-[rgb(var(--text-secondary))] rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3.5">
                    <p><strong className="text-[rgb(var(--text-primary))]">Problem Solved:</strong> {p.problem_solved}</p>
                    <p><strong className="text-[rgb(var(--text-primary))]">Financial Benefit:</strong> {p.financial_benefit}</p>
                  </div>

                  {/* Progressive Disclosure preserving all remaining R&D metadata fields */}
                  <div>
                    <button
                      type="button"
                      aria-expanded={specsOpen}
                      onClick={() => toggleSpecs(p.id)}
                      className="w-full min-h-[36px] px-3 py-1.5 rounded-[11px] hairline-border bg-[rgb(var(--bg-surface))] hover:bg-black/[0.02] dark:hover:bg-white/[0.04] flex items-center justify-between text-xs font-medium text-[rgb(var(--text-primary))] focus-ring cursor-pointer"
                    >
                      <span>{specsOpen ? 'Hide Technical, Privacy & Feasibility Spec' : 'View Full R&D Spec (Users, UX, Integrations, Privacy, QA)'}</span>
                      <ChevronDown className={cn('w-4 h-4 transition-transform shrink-0', specsOpen && 'rotate-180')} aria-hidden="true" />
                    </button>
                    {specsOpen && (
                      <div className="mt-2.5 grid gap-2 text-caption text-[rgb(var(--text-secondary))] rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-3.5">
                        <p><strong className="text-[rgb(var(--text-primary))]">Target Users:</strong> {p.target_users}</p>
                        <p><strong className="text-[rgb(var(--text-primary))]">User Experience:</strong> {p.user_experience}</p>
                        <p><strong className="text-[rgb(var(--text-primary))]">Technical Feasibility:</strong> {p.technical_feasibility}</p>
                        <p><strong className="text-[rgb(var(--text-primary))]">Required Integrations:</strong> {p.required_integrations}</p>
                        <p><strong className="text-[rgb(var(--text-primary))]">Privacy &amp; Security:</strong> {p.privacy_security_implications}</p>
                        <p><strong className="text-[rgb(var(--text-primary))]">Testing Requirements:</strong> {p.testing_requirements}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[rgb(var(--separator)/var(--separator-alpha))] flex items-center justify-between gap-2 flex-wrap text-caption text-[rgb(var(--text-secondary))]">
                  <span>Complexity: <strong className="text-[rgb(var(--text-primary))]">{p.development_complexity}</strong></span>
                  <span>Priority: <strong className="text-[rgb(var(--text-primary))]">{p.priority}</strong></span>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </AppShell>
  )
}
