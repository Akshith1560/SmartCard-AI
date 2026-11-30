'use client'

import React, { useEffect, useState } from 'react'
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
import { DEMO_DASHBOARD } from '@/lib/api/demoFallback'
import type { DashboardAnalytics } from '@/lib/types'
import { formatINR } from '@/lib/utils'

const COLORS = ['#0071e3', '#1b9e3e', '#ff9f0a', '#5856d6', '#af52de']

const FALLBACK_CATS = [
  { category: 'Electronics', spent: 24999, saved: 1500 },
  { category: 'E-Commerce', spent: 12500, saved: 625 },
  { category: 'Travel', spent: 9400, saved: 1208 },
  { category: 'Groceries', spent: 2450, saved: 224.5 },
  { category: 'Food', spent: 840, saved: 8.4 },
]

const FALLBACK_TREND = [
  { month: 'Sep', spent: 34000, saved: 1420 },
  { month: 'Oct', spent: 42500, saved: 1890 },
  { month: 'Nov', spent: 50189, saved: 2072 },
]

export default function AnalyticsPage() {
  const { isAuthenticated, enterDemoMode } = useAuthStore()
  const [dash, setDash] = useState<DashboardAnalytics>(DEMO_DASHBOARD)
  const [categories, setCategories] = useState(FALLBACK_CATS)
  const [trend, setTrend] = useState(FALLBACK_TREND)
  const [isIllustrativePreview, setIsIllustrativePreview] = useState(true)
  const [byMethod, setByMethod] = useState([
    { method: 'HDFC Millennia', spent: 10160, saved: 1214 },
    { method: 'SBI Cashback', spent: 12500, saved: 625 },
    { method: 'Amazon Pay ICICI', spent: 2450, saved: 224.5 },
    { method: 'HDFC UPI', spent: 26999, saved: 0 },
  ])

  useEffect(() => {
    if (!getStoredToken()) {
      setIsIllustrativePreview(true)
      return
    }
    setIsIllustrativePreview(false)
    analyticsApi.dashboard().then(setDash).catch(() => setIsIllustrativePreview(true))
    analyticsApi
      .byCategory(6)
      .then((res) => {
        if (res.items.length > 0) setCategories(res.items as typeof FALLBACK_CATS)
      })
      .catch(() => {})
    analyticsApi
      .breakdown()
      .then((res: Record<string, unknown>) => {
        const m = res.by_method as typeof byMethod | undefined
        const t = res.monthly_trend as typeof FALLBACK_TREND | undefined
        if (m?.length) setByMethod(m)
        if (t?.length) setTrend(t)
      })
      .catch(() => {})
  }, [isAuthenticated])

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
      {isIllustrativePreview && (
        <div className="rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2 flex-wrap">
          <span>
            <strong>Illustrative Guest Benchmark:</strong> Sign in or load the Demo Account to view your real persisted transaction ledger analytics.
          </span>
          <Button size="sm" variant="secondary" onClick={() => void enterDemoMode()}>
            Load Demo Account
          </Button>
        </div>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard title="Total Spent" value={Number(dash.total_spent_this_month)} accent="primary" />
        <MetricCard title="Total Saved" value={Number(dash.total_savings_this_month)} accent="emerald" />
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

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <h2 className="text-headline">Spending by Category</h2>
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
        </Card>

        <Card className="space-y-4">
          <h2 className="text-headline">Monthly Savings Trend (₹)</h2>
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
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="text-headline">Payment Method Breakdown</h2>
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
      </Card>
    </AppShell>
  )
}
