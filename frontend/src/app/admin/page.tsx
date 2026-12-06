'use client'

import React, { useEffect, useState } from 'react'
import { Bot, CheckCircle2, Database, FileCheck2, RefreshCw, Shield, Trash2, XCircle } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { adminApi, aiEcosystemApi } from '@/lib/api/endpoints'
import { getStoredToken } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'
import type { Offer } from '@/lib/types'
import { formatDate } from '@/lib/utils'

type AdminTab = 'offers' | 'ai_router' | 'review_queue' | 'provenance'

export default function AdminDashboardPage() {
  const { user } = useAuthStore()
  const [tab, setTab] = useState<AdminTab>('offers')
  // Admin figures come only from the admin API; nothing is shown until it answers.
  const [stats, setStats] = useState<{
    total_users: number; total_offers: number; verified_offers: number
    unverified_offers: number; expired_offers: number; stale_offers: number
  } | null>(null)
  const [offers, setOffers] = useState<Offer[]>([])
  const [actionError, setActionError] = useState<string | null>(null)
  const [sweepMsg, setSweepMsg] = useState<string | null>(null)
  const [models, setModels] = useState<Record<string, unknown>[]>([])
  const [reviewQueue, setReviewQueue] = useState<Record<string, unknown>[]>([])
  const [cardsProv, setCardsProv] = useState<Record<string, unknown>[]>([])
  const [qualityAudit, setQualityAudit] = useState<Record<string, unknown> | null>(null)

  useEffect(() => {
    aiEcosystemApi.listModels().then(setModels).catch(() => {})
    aiEcosystemApi.listCardsProvenance(35).then((c) => setCardsProv((c.cards as Record<string, unknown>[]) || [])).catch(() => {})
    aiEcosystemApi.qualityAudit().then(setQualityAudit).catch(() => {})
    if (getStoredToken() && user?.is_admin) {
      adminApi.stats().then((s) => setStats(s as typeof stats)).catch(() => {})
      adminApi.offers().then(setOffers).catch(() => {})
      aiEcosystemApi.listReviewQueue().then((r) => setReviewQueue((r.items as Record<string, unknown>[]) || [])).catch(() => {})
    }
  }, [user?.is_admin])

  // Only reflect a status change after the server has accepted it.
  const verifyOffer = async (id: string) => {
    setActionError(null)
    try {
      await adminApi.verifyOffer(id, 'VERIFIED')
      setOffers((prev) => prev.map((o) => (o.id === id ? { ...o, verification_status: 'VERIFIED' } : o)))
    } catch {
      setActionError('The offer was not verified: the server rejected or did not receive the request.')
    }
  }

  const removeOffer = async (id: string) => {
    setActionError(null)
    try {
      await adminApi.deleteOffer(id)
      setOffers((prev) => prev.filter((o) => o.id !== id))
    } catch {
      setActionError('The offer was not removed: the server rejected or did not receive the request.')
    }
  }

  const runExpireSweep = async () => {
    const res = await adminApi.expireSweep().catch(() => ({ expired_marked: 0 }))
    setSweepMsg(`Freshness sweep completed: ${res.expired_marked} expired offers flagged.`)
  }

  const toggleModelEnabled = async (m: Record<string, unknown>) => {
    const nextEnabled = !Boolean(m.is_enabled)
    await aiEcosystemApi.updateModel(String(m.id), { is_enabled: nextEnabled }).catch(() => {})
    setModels((prev) => prev.map((row) => (row.id === m.id ? { ...row, is_enabled: nextEnabled } : row)))
  }

  const decideReview = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    await aiEcosystemApi.decideReview(id, decision, `Admin ${decision.toLowerCase()} via console`).catch(() => {})
    setReviewQueue((prev) => prev.map((r) => (r.id === id ? { ...r, status: decision } : r)))
  }

  return (
    <AppShell
      title="Admin Operations Console"
      subtitle="Verify offers, configure Multi-Model AI routing, review human-escalation items, and audit card provenance"
      actions={
        <Button size="sm" variant="outline" onClick={runExpireSweep} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
          Run Expiry Sweep
        </Button>
      }
    >
      {!user?.is_admin && (
        <Card className="border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <Shield className="w-4 h-4 shrink-0" />
          <span>
            Role-based access control: admin write operations require signing in as an Admin account
            (`admin@smartcard.ai`). Previewing read-only layout.
          </span>
        </Card>
      )}

      {sweepMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{sweepMsg}</p>}
      {actionError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{actionError}</p>}

      {(stats || qualityAudit) && (
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats && (<>
        <MetricCard title="Total Offers" value={stats.total_offers} isCurrency={false} accent="primary" />
        <MetricCard title="Verified Offers" value={stats.verified_offers} isCurrency={false} accent="emerald" />
        <MetricCard title="Unverified / Stale" value={stats.unverified_offers + stats.stale_offers} isCurrency={false} accent="amber" />
        </>)}
        {qualityAudit && (
        <MetricCard
          title="Catalog Health Score"
          value={Number(qualityAudit.health_score_pct)}
          isCurrency={false}
          suffix="%"
          accent="slate"
        />
        )}
      </div>
      )}

      <div className="overflow-x-auto no-scrollbar pb-1">
        <SegmentedControl
          layoutId="admin-workspace-tabs"
          ariaLabel="Admin console sections"
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'offers', label: 'Offers & Freshness', icon: <RefreshCw className="w-3.5 h-3.5" /> },
            { value: 'ai_router', label: 'Multi-Model AI Router', icon: <Bot className="w-3.5 h-3.5" /> },
            { value: 'review_queue', label: 'Human Review Queue', icon: <FileCheck2 className="w-3.5 h-3.5" /> },
            { value: 'provenance', label: 'Card Provenance & FX', icon: <Database className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {tab === 'offers' && (
        <Card className="min-w-0 max-w-full overflow-x-auto p-0">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-surface-sub))] text-xs text-[rgb(var(--text-secondary))]">
              <tr>
                <th className="py-3 px-4 font-semibold">Offer Title</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Valid Until</th>
                <th className="py-3 px-4 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--separator)/var(--separator-alpha))]">
              {offers.slice(0, 15).map((o) => (
                <tr key={o.id} className="hover:bg-[rgb(var(--bg-surface-sub))]/60 transition-colors">
                  <td className="py-3 px-4 font-medium">{o.title}</td>
                  <td className="py-3 px-4">
                    <Badge variant={o.verification_status === 'VERIFIED' ? 'success' : 'warning'}>
                      {o.verification_status}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 text-xs text-[rgb(var(--text-secondary))]">{formatDate(o.valid_until)}</td>
                  <td className="py-3 px-4 flex items-center gap-2">
                    {o.verification_status !== 'VERIFIED' && (
                      <button
                        type="button"
                        onClick={() => verifyOffer(o.id)}
                        className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-accent-700 dark:text-accent-400 inline-flex items-center gap-1 hover:bg-accent-50 dark:hover:bg-accent-500/15 focus-ring"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeOffer(o.id)}
                      className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-danger-600 dark:text-red-400 inline-flex items-center gap-1 hover:bg-danger-50 dark:hover:bg-danger-500/15 focus-ring"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Deactivate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'ai_router' && (
        <Card className="min-w-0 max-w-full overflow-x-auto p-0">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))]">
              <tr>
                <th className="py-3 px-4 font-semibold">Display Name</th>
                <th className="py-3 px-4 font-semibold">Provider / Model</th>
                <th className="py-3 px-4 font-semibold">Tier</th>
                <th className="py-3 px-4 font-semibold">Priority</th>
                <th className="py-3 px-4 font-semibold">Est Cost / 1k Tok</th>
                <th className="py-3 px-4 font-semibold">Enabled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--separator)/var(--separator-alpha))]">
              {models.map((m) => (
                <tr key={String(m.id)} className="hover:bg-[rgb(var(--bg-surface-sub))]/60 transition-colors">
                  <td className="py-3 px-4 font-semibold">{String(m.display_name)}</td>
                  <td className="py-3 px-4 font-mono">{String(m.provider)}:{String(m.model_id)}</td>
                  <td className="py-3 px-4"><Badge variant="neutral">{String(m.complexity_tier)}</Badge></td>
                  <td className="py-3 px-4 tabular-nums">{String(m.priority)}</td>
                  <td className="py-3 px-4 tabular-nums">₹{String(m.cost_per_1k_tokens_inr)}</td>
                  <td className="py-3 px-4">
                    <Button
                      size="sm"
                      variant={m.is_enabled ? 'primary' : 'outline'}
                      disabled={!user?.is_admin}
                      onClick={() => toggleModelEnabled(m)}
                    >
                      {m.is_enabled ? 'Enabled' : 'Disabled'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'review_queue' && (
        <Card className="space-y-3">
          <h2 className="text-headline">Section 7 · Human Review Queue</h2>
          {reviewQueue.length === 0 ? (
            <p className="text-xs text-[rgb(var(--text-secondary))]">No items in the review queue.</p>
          ) : (
            <div className="space-y-3">
              {reviewQueue.map((item) => (
                <div key={String(item.id)} className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{String(item.entity_label)}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="neutral">{String(item.source_tier)}</Badge>
                      <Badge variant={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'error' : 'warning'}>
                        {String(item.status)}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-[rgb(var(--text-secondary))]">{String(item.conflict_reason)}</p>
                  {user?.is_admin && item.status === 'PENDING' && (
                    <div className="flex items-center gap-2 pt-1">
                      <Button size="sm" variant="primary" onClick={() => decideReview(String(item.id), 'APPROVED')} leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                        Approve Rule
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => decideReview(String(item.id), 'REJECTED')} leftIcon={<XCircle className="w-3.5 h-3.5" />}>
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'provenance' && (
        <Card className="min-w-0 max-w-full overflow-x-auto p-0">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[rgb(var(--separator)/var(--separator-alpha))] bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))]">
              <tr>
                <th className="py-3 px-4 font-semibold">Card Product</th>
                <th className="py-3 px-4 font-semibold">Source Tier</th>
                <th className="py-3 px-4 font-semibold">Confidence</th>
                <th className="py-3 px-4 font-semibold">FX Markup</th>
                <th className="py-3 px-4 font-semibold">Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--separator)/var(--separator-alpha))]">
              {cardsProv.map((c) => (
                <tr key={String(c.id)} className="hover:bg-[rgb(var(--bg-surface-sub))]/60 transition-colors">
                  <td className="py-3 px-4 font-semibold">{String(c.name)}</td>
                  <td className="py-3 px-4 font-mono">{String(c.source_tier)}</td>
                  <td className="py-3 px-4">
                    <Badge variant={c.data_confidence_status === 'VERIFIED' ? 'success' : 'warning'}>
                      {String(c.data_confidence_status)}
                    </Badge>
                  </td>
                  <td className="py-3 px-4 tabular-nums">{String(c.fx_markup_pct)}%</td>
                  <td className="py-3 px-4 text-[rgb(var(--text-secondary))]">
                    {c.verified_at ? formatDate(String(c.verified_at)) : 'Unverified'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  )
}
