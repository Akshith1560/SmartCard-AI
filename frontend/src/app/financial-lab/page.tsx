'use client'

import React, { useEffect, useState } from 'react'
import { Calendar, Clock, Grid, LineChart, Scale, ShieldAlert, TrendingUp } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PanelStatus, usePanelRequests } from '@/components/ui/PanelStatus'
import { financialIntelApi } from '@/lib/api/endpoints'
import { formatDate, formatINR } from '@/lib/utils'

type TabKey = 'breakeven' | 'timeline' | 'matrix' | 'calendar' | 'efficiency'

export default function FinancialLabPage() {
  const [tab, setTab] = useState<TabKey>('breakeven')

  // Break-even (76) & Small purchase (81)
  const [beFee, setBeFee] = useState('1000')
  const [beRate, setBeRate] = useState('5')
  const [beUnlock, setBeUnlock] = useState('2400')
  const [beRes, setBeRes] = useState<Record<string, unknown> | null>(null)

  const [spAmt, setSpAmt] = useState('150')
  const [spFee, setSpFee] = useState('10')
  const [spRes, setSpRes] = useState<Record<string, unknown> | null>(null)

  // Timeline (79) & Forecast (83)
  const [tlAmt, setTlAmt] = useState('25000')
  const [tlEmi, setTlEmi] = useState('0')
  const [tlRes, setTlRes] = useState<Record<string, unknown> | null>(null)
  const [fcEcom, setFcEcom] = useState('10000')
  const [fcFood, setFcFood] = useState('6000')
  const [fcRes, setFcRes] = useState<Record<string, unknown> | null>(null)

  // Matrix (78) & Hidden costs (82)
  const [matrixRes, setMatrixRes] = useState<Record<string, unknown> | null>(null)
  const [hiddenRes, setHiddenRes] = useState<Record<string, unknown> | null>(null)

  // Calendar (80) & Devaluation/History (77, 84)
  const [calRes, setCalRes] = useState<Record<string, unknown> | null>(null)
  const [devRes, setDevRes] = useState<Record<string, unknown> | null>(null)

  // Efficiency Report (85)
  const [effRes, setEffRes] = useState<Record<string, unknown> | null>(null)

  const { states, run } = usePanelRequests()
  const visited = React.useRef(new Set<TabKey>())
  const runBreakEven = () => run('breakEven', () => financialIntelApi.breakEven({
    additional_fee_or_spend: Number(beFee), expected_reward_rate_pct: Number(beRate), unlocked_benefit_inr: Number(beUnlock),
  }), setBeRes, () => setBeRes(null))
  const runSmallPurchase = () => run('small', () => financialIntelApi.smallPurchase({
    amount: Number(spAmt), gateway_fee_inr: Number(spFee),
  }), setSpRes, () => setSpRes(null))
  const runTimeline = () => run('timeline', () => financialIntelApi.costTimeline({
    amount: Number(tlAmt), method_type: 'CREDIT_CARD', instant_discount: 1500, annual_fee: 1000, emi_months: Number(tlEmi), annual_interest_rate: 15,
  }), setTlRes, () => setTlRes(null))
  const runForecast = () => run('forecast', () => financialIntelApi.forecast({
    monthly_ecommerce: Number(fcEcom), monthly_food_grocery: Number(fcFood), monthly_travel: 5000, monthly_utilities: 3000,
  }), setFcRes, () => setFcRes(null))
  const runTimelineAndForecast = () => { void runTimeline(); void runForecast() }
  const loadMatrix = () => run('matrix', () => financialIntelApi.compatibilityMatrix(), setMatrixRes, () => setMatrixRes(null))
  const loadHidden = () => run('hidden', () => financialIntelApi.hiddenCosts(), setHiddenRes, () => setHiddenRes(null))
  const loadCalendar = () => run('calendar', () => financialIntelApi.opportunityCalendar(), setCalRes, () => setCalRes(null))
  const loadDevaluation = () => run('devaluation', () => financialIntelApi.devaluationAndChanges(), setDevRes, () => setDevRes(null))
  const loadEfficiency = () => run('efficiency', () => financialIntelApi.efficiencyReport(), setEffRes, () => setEffRes(null))

  useEffect(() => {
    if (visited.current.has(tab)) return
    visited.current.add(tab)
    if (tab === 'breakeven') { void runBreakEven(); void runSmallPurchase() }
    if (tab === 'timeline') runTimelineAndForecast()
    if (tab === 'matrix') { void loadMatrix(); void loadHidden() }
    if (tab === 'calendar') { void loadCalendar(); void loadDevaluation() }
    if (tab === 'efficiency') void loadEfficiency()
    // Load only the selected workspace on its first visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  const TABS: { key: TabKey; label: string; icon: React.ElementType }[] = [
    { key: 'breakeven', label: 'Break-Even & Micro-Spend', icon: Scale },
    { key: 'timeline', label: 'Cost Timeline & Forecast', icon: TrendingUp },
    { key: 'matrix', label: 'Compatibility & Fees', icon: Grid },
    { key: 'calendar', label: 'Calendar & Devaluations', icon: Calendar },
    { key: 'efficiency', label: 'Habit Efficiency Report', icon: LineChart },
  ]

  return (
    <AppShell
      title="Financial & Savings Lab"
      subtitle="Break-even math, devaluation alerts, compatibility matrix, timelines & forecasts"
    >
      <div className="overflow-x-auto no-scrollbar pb-1">
        <SegmentedControl
          layoutId="financial-lab-tabs"
          ariaLabel="Financial & savings lab tools"
          size="sm"
          value={tab}
          onChange={setTab}
          options={TABS.map((t) => {
            const Icon = t.icon
            return { value: t.key, label: t.label, icon: <Icon className="w-3.5 h-3.5" /> }
          })}
        />
      </div>

      {tab === 'breakeven' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold">Savings Break-Even Calculator</h2>
            <Input label="Fee / Threshold Cost (₹)" type="number" value={beFee} onChange={(e) => setBeFee(e.target.value)} />
            <Input label="Card Reward Rate (%)" type="number" value={beRate} onChange={(e) => setBeRate(e.target.value)} />
            <Input label="Benefit Unlocked (₹)" type="number" value={beUnlock} onChange={(e) => setBeUnlock(e.target.value)} />
            <Button onClick={runBreakEven} className="w-full">Calculate Break-Even</Button>
            <PanelStatus state={states.breakEven} empty={!beRes} onRetry={runBreakEven} />
            {beRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3.5 text-xs space-y-1">
                <Badge variant={beRes.is_worthwhile ? 'success' : 'warning'}>{beRes.is_worthwhile ? 'Worthwhile' : 'Caution'}</Badge>
                <p className="font-semibold">Effective Cost (+18% GST): {formatINR(Number(beRes.effective_cost_with_gst))}</p>
                <p className="text-slate-600 dark:text-zinc-300">{String(beRes.verdict)}</p>
              </div>
            )}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold">Small Purchase Optimiser</h2>
            <Input label="Micro Purchase Amount (₹)" type="number" value={spAmt} onChange={(e) => setSpAmt(e.target.value)} />
            <Input label="Gateway Convenience Fee (₹)" type="number" value={spFee} onChange={(e) => setSpFee(e.target.value)} />
            <Button onClick={runSmallPurchase} variant="outline" className="w-full">Check Fee vs Reward</Button>
            <PanelStatus state={states.small} empty={!spRes} onRetry={runSmallPurchase} />
            {spRes && (
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3.5 text-xs space-y-1">
                <p className="font-bold text-primary-600">{String(spRes.recommendation)}</p>
                <p className="text-slate-600 dark:text-zinc-300">{String(spRes.explanation)}</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'timeline' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2"><Clock className="w-4 h-4 text-primary-500" /> Payment Method Cost Timeline</h2>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Purchase Amount (₹)" type="number" value={tlAmt} onChange={(e) => setTlAmt(e.target.value)} />
              <Input label="EMI Months (0 = Full Pay)" type="number" value={tlEmi} onChange={(e) => setTlEmi(e.target.value)} />
            </div>
            <Button onClick={runTimelineAndForecast} className="w-full">Update Timeline & Forecast</Button>
            <PanelStatus state={states.timeline} empty={!((tlRes?.timeline as unknown[]) || []).length} onRetry={runTimeline} />
            <div className="space-y-2">
              {((tlRes?.timeline as Record<string, unknown>[]) || []).map((step, i) => (
                <div key={i} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3 text-xs flex justify-between gap-3">
                  <div>
                    <p className="font-bold">{String(step.stage)}</p>
                    <p className="text-slate-500">{String(step.description)}</p>
                  </div>
                  <span className={`font-mono font-semibold tabular-nums ${Number(step.cashflow_inr) >= 0 ? 'text-emerald-600' : 'text-slate-800 dark:text-zinc-200'}`}>
                    {formatINR(Number(step.cashflow_inr))}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold">Savings Forecast Scenarios</h2>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Monthly E-Com (₹)" type="number" value={fcEcom} onChange={(e) => setFcEcom(e.target.value)} />
              <Input label="Monthly Food/Grocery (₹)" type="number" value={fcFood} onChange={(e) => setFcFood(e.target.value)} />
            </div>
            <PanelStatus state={states.forecast} empty={!((fcRes?.scenarios as unknown[]) || []).length} onRetry={runForecast} />
            {fcRes && (
              <>
                <Badge variant="warning">{String(fcRes.label)}</Badge>
                <div className="space-y-3">
                  {((fcRes.scenarios as Record<string, unknown>[]) || []).map((sc, i) => (
                    <div key={i} className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3.5 text-xs space-y-1">
                      <p className="font-bold text-sm">{String(sc.name)}</p>
                      <p className="text-emerald-600 font-semibold tabular-nums">
                        Est. 12-Month Savings: {formatINR(Number(sc.horizon_savings_inr))} ({formatINR(Number(sc.monthly_savings_inr))}/mo)
                      </p>
                      <ul className="list-disc pl-4 text-slate-500">
                        {((sc.assumptions as string[]) || []).map((a, j) => <li key={j}>{a}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {tab === 'matrix' && (
        <div className="space-y-6">
          <Card className="min-w-0 max-w-full overflow-x-auto space-y-3">
            <h2 className="text-base font-bold">Benefits Compatibility Matrix</h2>
            <PanelStatus state={states.matrix} empty={!((matrixRes?.matrix as unknown[]) || []).length} onRetry={loadMatrix} />
            {matrixRes && (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-zinc-800">
                    <th className="py-2 pr-3">Benefit</th>
                    {((matrixRes.benefit_types as string[]) || []).map((t) => <th key={t} className="py-2 px-2">{t}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {((matrixRes.matrix as Record<string, unknown>[]) || []).map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 pr-3 font-semibold">{String(row.benefit)}</td>
                      {((row.cells as Record<string, string>[]) || []).map((cell, cIdx) => (
                        <td key={cIdx} className="py-2.5 px-2" title={cell.note}>
                          <Badge variant={cell.status === 'COMPATIBLE' ? 'success' : cell.status === 'INCOMPATIBLE' ? 'error' : cell.status === 'SELF' ? 'neutral' : 'warning'}>
                            {cell.status}
                          </Badge>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card className="min-w-0 max-w-full overflow-x-auto space-y-3">
            <h2 className="text-base font-bold">Hidden Cost Benchmarking</h2>
            <PanelStatus state={states.hidden} empty={!((hiddenRes?.items as unknown[]) || []).length} onRetry={loadHidden} />
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-zinc-800">
                  <th className="py-2 px-2">Merchant</th>
                  <th className="py-2 px-2">Delivery Fee</th>
                  <th className="py-2 px-2">Platform Fee</th>
                  <th className="py-2 px-2">Card Conv. Fee %</th>
                  <th className="py-2 px-2">Charge on ₹10k (+GST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {((hiddenRes?.items as Record<string, unknown>[]) || []).map((row, i) => (
                  <tr key={i}>
                    <td className="py-2.5 px-2 font-medium">{String(row.merchant_name)}</td>
                    <td className="py-2.5 px-2 tabular-nums">{formatINR(Number(row.delivery_fee_inr))}</td>
                    <td className="py-2.5 px-2 tabular-nums">{formatINR(Number(row.platform_fee_inr))}</td>
                    <td className="py-2.5 px-2 tabular-nums">{String(row.card_convenience_fee_pct)}%</td>
                    <td className="py-2.5 px-2 tabular-nums font-semibold">{formatINR(Number(row.est_charge_on_10k_with_gst_inr))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'calendar' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <h2 className="text-base font-bold">Financial Opportunity Calendar</h2>
            <PanelStatus state={states.calendar} empty={!((calRes?.events as unknown[]) || []).length} onRetry={loadCalendar} />
            <div className="space-y-2.5">
              {((calRes?.events as Record<string, unknown>[]) || []).map((ev, i) => (
                <div key={i} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <Badge variant="primary">{String(ev.event_type)}</Badge>
                    <span className="text-slate-400">{formatDate(String(ev.starts_at))}</span>
                  </div>
                  <p className="font-bold text-sm">{String(ev.title)}</p>
                  <p className="text-slate-500">{String(ev.description)}</p>
                  <p className="text-emerald-600 font-semibold">{String(ev.benefit_hint)}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-bold flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-amber-500" /> Devaluation Predictor & History</h2>
            <PanelStatus state={states.devaluation} empty={!((devRes?.devaluation_predictions as unknown[]) || []).length && !((devRes?.change_history as unknown[]) || []).length} onRetry={loadDevaluation} />
            <div className="space-y-2.5">
              {((devRes?.devaluation_predictions as Record<string, unknown>[]) || []).map((p, i) => (
                <div key={i} className="rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-3 text-xs flex justify-between items-center gap-2">
                  <div>
                    <p className="font-bold">{String(p.card_name)}</p>
                    <p className="text-slate-500">{String(p.rationale)}</p>
                  </div>
                  <Badge variant={p.devaluation_risk === 'HIGH' ? 'error' : p.devaluation_risk === 'MEDIUM' ? 'warning' : 'success'}>
                    {String(p.devaluation_risk)} RISK
                  </Badge>
                </div>
              ))}
              {((devRes?.change_history as Record<string, unknown>[]) || []).map((c, i) => (
                <div key={i} className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="font-bold">{String(c.entity_name)}</span>
                    <Badge variant={c.severity === 'HIGH' ? 'error' : 'neutral'}>{String(c.change_type)}</Badge>
                  </div>
                  <p className="text-slate-500">{String(c.previous_value)} → <strong>{String(c.new_value)}</strong></p>
                  <p>{String(c.impact_summary)}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'efficiency' && !effRes && <Card><PanelStatus state={states.efficiency} empty onRetry={loadEfficiency} /></Card>}
      {tab === 'efficiency' && effRes && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-5 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs text-[rgb(var(--text-secondary))]">Payment Habit Efficiency Score</p>
                <p className="text-4xl font-bold text-primary-600 dark:text-primary-400 tabular-nums mt-1">
                  {String(effRes.efficiency_score)} / 100
                </p>
              </div>
              <Badge variant="success">{String(effRes.blended_yield_pct)}% Blended Yield</Badge>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[rgb(var(--bg-control))] overflow-hidden">
              <div
                className="h-full rounded-full gradient-primary transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, Number(effRes.efficiency_score || 0)))}%` }}
              />
            </div>
            <p className="text-xs text-[rgb(var(--text-secondary))] leading-relaxed">
              Measures how consistently your payment choices capture eligible instant discounts, fee-waiver milestones, and category reward multipliers.
            </p>
          </Card>

          <Card className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))]">Unused Perks &amp; Fee-Waiver Alerts</h3>
              <ul className="list-disc pl-5 text-xs text-[rgb(var(--text-secondary))] space-y-1.5">
                {((effRes.unused_perks as string[]) || []).map((u, i) => <li key={i}>{u}</li>)}
              </ul>
            </div>
            <div className="space-y-2 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
              <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))]">Actionable Next Steps</h3>
              <ul className="list-disc pl-5 text-xs text-[rgb(var(--text-secondary))] space-y-1.5">
                {((effRes.recommendations as string[]) || []).map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  )
}
