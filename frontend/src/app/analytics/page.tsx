'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { analyticsApi } from '@/lib/api/endpoints'
import { getStoredToken } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'
import { PanelStatus, usePanelRequests } from '@/components/ui/PanelStatus'
import type { DashboardAnalytics } from '@/lib/types'
import { formatINR } from '@/lib/utils'

const COLORS = ['#0071e3', '#1b9e3e', '#ff9f0a', '#5856d6', '#af52de']

type CategoryRow = { category: string; spent: number; saved: number }
type TrendRow = { month: string; spent: number; saved: number }
type MethodRow = { method: string; spent: number; saved: number }

export default function AnalyticsPage() {
  const { isAuthenticated } = useAuthStore()
  // No illustrative numbers: every figure on this page comes from the signed-in user's own ledger.
  const [dash, setDash] = useState<DashboardAnalytics | null>(null)
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [trend, setTrend] = useState<TrendRow[]>([])
  const [byMethod, setByMethod] = useState<MethodRow[]>([])
  const [signedIn, setSignedIn] = useState(true)
  const { states, run } = usePanelRequests()

  const load = useCallback(() => {
    if (!getStoredToken()) { setSignedIn(false); return }
    setSignedIn(true)
    void run('dash', () => analyticsApi.dashboard(), setDash)
    void run('cats', () => analyticsApi.byCategory(6), (res) => setCategories(res.items as CategoryRow[]))
    void run('breakdown', () => analyticsApi.breakdown(), (res: Record<string, unknown>) => {
      setByMethod((res.by_method as MethodRow[] | undefined) ?? [])
      setTrend((res.monthly_trend as TrendRow[] | undefined) ?? [])
    })
  }, [run])
  useEffect(() => { load() }, [load, isAuthenticated])

  return (
    <AppShell
      title="Smart Spending Analytics"
      subtitle="Track savings, payment rails, category distribution & historical trends"
      actions={
        <Link href="/analytics/missed">
          <Button size="sm" variant="outline" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
            Missed Savings
          </Button>
        </Link>
      }
    >
      {/* Band 1 · Obsidian #000000 hero band (full-bleed) */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#000000] text-white py-20 sm:py-28"
        aria-labelledby="analytics-hero-heading"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8 lg:px-12">
          <div className="space-y-5 text-center sm:text-left max-w-3xl mx-auto sm:mx-auto sm:text-left">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
              Spending Analytics
            </p>
            <h1
              id="analytics-hero-heading"
              className="mt-2 text-[clamp(40px,6vw,56px)] font-semibold leading-[1.07] tracking-[-0.28px]"
            >
              Track every rupee, rail & category
            </h1>
            <p className="mt-3 max-w-xl text-[20px] leading-[1.4] text-white/75">
              Category distribution, payment rails, and historical trends — all from your own recorded transactions.
            </p>
          </div>
        </div>
      </section>

      {/* Band 2 · #f5f5f7 studio light gray KPI bento + status */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-[#f5f5f7] text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          {!signedIn && (
            <div role="status" className="rounded-[14px] hairline-border bg-[#fafafc] px-4 py-3 text-sm flex items-center justify-between gap-3 flex-wrap">
              <span>Analytics are built only from your own recorded transactions. Sign in to see them.</span>
              <Link href="/auth"><Button size="sm" variant="secondary">Sign in</Button></Link>
            </div>
          )}
          {signedIn && <PanelStatus state={states.dash} onRetry={load} />}
          {dash && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard title="Spent This Month" value={Number(dash.total_spent_this_month)} accent="primary" />
              <MetricCard title="Saved This Month" value={Number(dash.total_savings_this_month)} accent="emerald" />
              <MetricCard
                title="Effective Return"
                value={Number(dash.savings_rate_pct)}
                isCurrency={false}
                suffix="%"
                accent="primary"
              />
              <MetricCard
                title="Potential Missed"
                value={Number(dash.missed_savings_estimate)}
                positive={false}
                accent="amber"
                icon={<AlertTriangle className="w-5 h-5" />}
              />
            </div>
          )}
        </div>
      </section>

      {/* Band 3 · #ffffff pure white charts & payment method breakdown */}
      <section
        className="relative left-[calc(50%-50vw)] w-[100vw] bg-white text-[#1d1d1f] border-t border-[#e0e0e0]/60 py-20 sm:py-28"
        aria-label="Spending charts and payment method breakdown"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          {signedIn && (<>
            <div className="grid lg:grid-cols-2 gap-6">
              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
              >
                <div>
                  <h2 className="text-headline">Spending by Category</h2>
                  <p className="text-footnote text-[rgb(var(--text-secondary))]">Last 6 months</p>
                </div>
                <PanelStatus state={states.cats} empty={categories.length === 0} onRetry={load} />
                {categories.length > 0 && (<>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={categories} dataKey="spent" nameKey="category" innerRadius={56} outerRadius={88} strokeWidth={2}>
                          {categories.map((_, idx) => (
                            <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: number) => formatINR(val)}
                          contentStyle={{ borderRadius: 12, border: '1px solid rgba(60,60,67,0.16)', fontSize: 12 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {categories.map((c, idx) => (
                      <div key={c.category} className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-[rgb(var(--text-secondary))]">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                          {c.category}
                        </span>
                        <span className="font-semibold tabular-nums">{formatINR(c.spent)}</span>
                      </div>
                    ))}
                  </div>
                </>)}
              </Card>

              <Card
                variant="glass"
                className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-4"
              >
                <div>
                  <h2 className="text-headline">Monthly Savings Trend (₹)</h2>
                  <p className="text-footnote text-[rgb(var(--text-secondary))]">All recorded transactions, by month</p>
                </div>
                <PanelStatus state={states.breakdown} empty={trend.length === 0} onRetry={load} />
                {trend.length > 0 && (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={trend}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.14} />
                        <XAxis dataKey="month" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip
                          formatter={(val: number) => formatINR(val)}
                          contentStyle={{ borderRadius: 12, border: '1px solid rgba(60,60,67,0.16)', fontSize: 12 }}
                        />
                        <Bar dataKey="saved" fill="#1b9e3e" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            </div>

            <Card
              variant="glass"
              className="rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-6 sm:p-8 space-y-3"
            >
              <div>
                <h2 className="text-headline">Payment Method Breakdown</h2>
                <p className="text-footnote text-[rgb(var(--text-secondary))]">All recorded transactions</p>
              </div>
              <PanelStatus state={states.breakdown} empty={byMethod.length === 0} onRetry={load} />
              {byMethod.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-[rgb(var(--separator)/var(--separator-alpha))] text-xs text-[rgb(var(--text-secondary))]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Payment Method</th>
                        <th className="py-2.5 px-3 font-semibold">Total Spent</th>
                        <th className="py-2.5 px-3 font-semibold">Benefits Earned</th>
                        <th className="py-2.5 px-3 font-semibold">Effective Yield</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgb(var(--separator)/var(--separator-alpha))]">
                      {byMethod.map((row) => {
                        const pct = row.spent > 0 ? ((row.saved / row.spent) * 100).toFixed(2) : '0.00'
                        return (
                          <tr key={row.method} className="hover:bg-[rgb(var(--bg-surface-sub))]/60 transition-colors">
                            <td className="py-3 px-3 font-medium">{row.method}</td>
                            <td className="py-3 px-3 tabular-nums">{formatINR(row.spent)}</td>
                            <td className="py-3 px-3 tabular-nums text-accent-700 dark:text-accent-400 font-semibold">
                              {formatINR(row.saved)}
                            </td>
                            <td className="py-3 px-3 tabular-nums">{pct}%</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>)}
        </div>
      </section>
    </AppShell>
  )
}
