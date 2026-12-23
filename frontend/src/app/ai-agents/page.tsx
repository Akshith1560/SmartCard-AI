'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Database,
  ExternalLink,
  Link2,
  Play,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Wrench,
  XCircle,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge, BadgeVariant } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { Sheet } from '@/components/ui/Sheet'
import { SmartIcon } from '@/components/ui/SmartIcon'
import { LiquidSurface } from '@/components/ui/LiquidSurface'
import { Switch } from '@/components/ui/Switch'
import { aiEcosystemApi } from '@/lib/api/endpoints'
import { cn, formatINR } from '@/lib/utils'

interface AgentSpec {
  name: string
  title: string
  complexity: 'LOW' | 'MEDIUM' | 'HIGH'
  purpose: string
  controlled_tools: string[]
  output_contract: string
  requires_purchase_amount?: boolean
}

const KNOWN_MERCHANTS: Record<string, string> = {
  amazon: 'Amazon India',
  flipkart: 'Flipkart',
  swiggy: 'Swiggy',
  zomato: 'Zomato',
  myntra: 'Myntra',
  makemytrip: 'MakeMyTrip',
  cleartrip: 'Cleartrip',
  bigbasket: 'BigBasket',
  blinkit: 'Blinkit',
  bookmyshow: 'BookMyShow',
  croma: 'Croma',
  irctc: 'IRCTC',
  indianoil: 'IndianOil',
}

function extractClientQueryContext(raw: string): {
  amount: string
  merchant: string
  currencyWarning: boolean
} {
  const lower = (raw || '').toLowerCase()
  let amount = ''
  const kMatch = lower.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*k\b/)
  const numMatch = lower.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/)
  if (kMatch) {
    amount = String(Math.round(Number(kMatch[1]) * 1000))
  } else if (numMatch) {
    amount = numMatch[1].replace(/,/g, '')
  }
  let merchant = ''
  for (const [k, label] of Object.entries(KNOWN_MERCHANTS)) {
    if (lower.includes(k)) {
      merchant = label
      break
    }
  }
  const currencyWarning = /(\$|usd|eur|€|gbp|£)/i.test(raw)
  return { amount, merchant, currencyWarning }
}

function statusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'OPERATIONAL':
    case 'CONNECTED':
      return 'success'
    case 'CONFIGURED':
    case 'AVAILABLE':
      return 'info'
    case 'RATE_LIMITED':
    case 'MISSING_API_KEY':
      return 'warning'
    case 'AUTHENTICATION_FAILED':
    case 'UNAVAILABLE':
    case 'MISCONFIGURED':
      return 'error'
    default:
      return 'neutral'
  }
}

function providerStatusLabel(status: string, isLocalhostUnverified = false, isFallback = false): string {
  if (isFallback) return 'Fallback Active'
  if (isLocalhostUnverified && (status === 'CONFIGURED' || status === 'AVAILABLE')) {
    return 'Configured (Localhost Only)'
  }
  switch (status) {
    case 'OPERATIONAL':
    case 'CONNECTED':
      return 'Operational'
    case 'MODEL_AVAILABLE':
      return 'Model Available'
    case 'AUTHENTICATED':
      return 'Authenticated'
    case 'REACHABLE':
      return 'Reachable'
    case 'CONFIGURED':
    case 'AVAILABLE':
      return 'Configured (Unverified)'
    case 'MISSING_API_KEY':
      return 'Fallback Active · Key Missing'
    case 'AUTHENTICATION_FAILED':
      return 'Authentication Failed'
    case 'RATE_LIMITED':
      return 'Rate Limited'
    case 'UNAVAILABLE':
      return 'Unreachable · Fallback Active'
    default:
      return status
  }
}

export default function AIAgentsHubPage() {
  const [liveStatus, setLiveStatus] = useState<Record<string, unknown> | null>(null)
  const [backendOffline, setBackendOffline] = useState(false)
  const [probingProviders, setProbingProviders] = useState(false)

  const [providers, setProviders] = useState<Record<string, unknown>[]>([])
  const [verifyingProvider, setVerifyingProvider] = useState<string | null>(null)
  const [models, setModels] = useState<Record<string, unknown>[]>([])
  const [agents, setAgents] = useState<AgentSpec[]>([])

  // Routing & Execution Controls
  const [selectedAgent, setSelectedAgent] = useState('customer_assistance')
  const [complexityTier, setComplexityTier] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM')
  const [preferredProvider, setPreferredProvider] = useState<string>('')
  const [selectedModelId, setSelectedModelId] = useState<string>('')
  const [allowFallback, setAllowFallback] = useState(true)
  const [timeoutMs, setTimeoutMs] = useState('5000')
  const [routePreview, setRoutePreview] = useState<Record<string, unknown> | null>(null)

  // Query <-> Form Synchronisation
  const [agentQuery, setAgentQuery] = useState('Best option for ₹25,000 electronics on Amazon India')
  const [agentAmount, setAgentAmount] = useState('25000')
  const [agentMerchant, setAgentMerchant] = useState('Amazon India')
  const [manualAmountEdited, setManualAmountEdited] = useState(false)
  const [manualMerchantEdited, setManualMerchantEdited] = useState(false)
  const [syncedContext, setSyncedContext] = useState<Record<string, unknown> | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  // Execution State & Output
  const [running, setRunning] = useState(false)
  const [execStage, setExecStage] = useState<string>('Idle')
  const [execError, setExecError] = useState<string | null>(null)
  const [agentResult, setAgentResult] = useState<Record<string, unknown> | null>(null)
  const [showRawJson, setShowRawJson] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  // Persistent Telemetry & Filters
  const [invocations, setInvocations] = useState<Record<string, unknown>[]>([])
  const [invTotal, setInvTotal] = useState(0)
  const [invPage, setInvPage] = useState(1)
  const [invPages, setInvPages] = useState(1)
  const [filterAgent, setFilterAgent] = useState('ALL')
  const [filterProvider, setFilterProvider] = useState('ALL')
  const [filterStatus, setFilterStatus] = useState('ALL')
  const [filterSort, setFilterSort] = useState('newest')
  const [invSearch, setInvSearch] = useState('')
  const [inspectRun, setInspectRun] = useState<Record<string, unknown> | null>(null)

  const loadTelemetry = useCallback(
    async (pageNum = invPage) => {
      try {
        const res = await aiEcosystemApi.listInvocations({
          page: pageNum,
          limit: 10,
          agent_name: filterAgent,
          provider: filterProvider,
          status_filter: filterStatus,
          search: invSearch.trim() || undefined,
          sort: filterSort,
        })
        setInvocations((res.invocations as Record<string, unknown>[]) || [])
        setInvTotal(Number(res.total || 0))
        setInvPage(Number(res.page || 1))
        setInvPages(Number(res.pages || 1))
      } catch {
        // Keep existing or backendOffline banner
      }
    },
    [invPage, filterAgent, filterProvider, filterStatus, invSearch, filterSort]
  )

  const loadAll = useCallback(async (probe = false) => {
    if (probe) setProbingProviders(true)
    try {
      const [live, prov, mod, ag] = await Promise.all([
        aiEcosystemApi.liveStatus(probe),
        aiEcosystemApi.providerStatus(probe),
        aiEcosystemApi.listModels(),
        aiEcosystemApi.listAgents(),
      ])
      setBackendOffline(false)
      setLiveStatus(live)
      setProviders((prov.providers as Record<string, unknown>[]) || [])
      setModels(Array.isArray(mod) ? mod : [])
      setAgents((ag.agents as AgentSpec[]) || [])
    } catch {
      setBackendOffline(true)
      setProviders([])
      setLiveStatus(null)
    } finally {
      if (probe) setProbingProviders(false)
    }
  }, [])

  useEffect(() => {
    void loadAll(false)
  }, [loadAll])

  useEffect(() => {
    void loadTelemetry(invPage)
  }, [loadTelemetry, invPage])

  // Debounced Query -> Backend Parse & Sync
  useEffect(() => {
    const quick = extractClientQueryContext(agentQuery)
    if (!manualAmountEdited && quick.amount) setAgentAmount(quick.amount)
    if (!manualMerchantEdited && quick.merchant) setAgentMerchant(quick.merchant)

    const timer = setTimeout(() => {
      if (!agentQuery.trim()) return
      aiEcosystemApi
        .parseQuery(agentQuery)
        .then((res) => {
          setSyncedContext(res)
          if (!manualAmountEdited && res.amount) setAgentAmount(String(res.amount))
          if (!manualMerchantEdited && res.merchant_name) setAgentMerchant(String(res.merchant_name))
        })
        .catch(() => {})
    }, 280)
    return () => clearTimeout(timer)
  }, [agentQuery, manualAmountEdited, manualMerchantEdited])

  const resyncFromQuery = async () => {
    setManualAmountEdited(false)
    setManualMerchantEdited(false)
    setValidationError(null)
    const quick = extractClientQueryContext(agentQuery)
    setAgentAmount(quick.amount)
    setAgentMerchant(quick.merchant)
    try {
      const res = await aiEcosystemApi.parseQuery(agentQuery)
      setSyncedContext(res)
      if (res.amount) setAgentAmount(String(res.amount))
      if (res.merchant_name) setAgentMerchant(String(res.merchant_name))
    } catch {
      // client extraction already applied
    }
  }

  const verifyOneProvider = async (provName: string) => {
    setVerifyingProvider(provName)
    try {
      const updated = await aiEcosystemApi.verifyProvider(provName)
      setProviders((prev) => prev.map((p) => (p.provider === provName ? updated : p)))
      await loadAll(false)
    } catch {
      setBackendOffline(true)
    } finally {
      setVerifyingProvider(null)
    }
  }

  const runPreview = async (tier: 'LOW' | 'MEDIUM' | 'HIGH') => {
    setComplexityTier(tier)
    try {
      const res = await aiEcosystemApi.routePreview({
        complexity: tier,
        preferred_provider: preferredProvider || undefined,
        selected_model_id: selectedModelId || undefined,
        sample_prompt: `${agentQuery} (contact aarav@example.com, +919876543210, UTR REF77229110)`,
      })
      setRoutePreview(res)
    } catch {
      setBackendOffline(true)
    }
  }

  const currentAgentSpec = useMemo(
    () => agents.find((a) => a.name === selectedAgent),
    [agents, selectedAgent]
  )

  const handleSelectAgent = (spec: AgentSpec) => {
    setSelectedAgent(spec.name)
    setComplexityTier(spec.complexity)
    setValidationError(null)
    setExecError(null)
  }

  const cancelExecution = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setRunning(false)
    setExecStage('Cancelled by user')
    setExecError('Agent execution cancelled cleanly before completion.')
  }

  const executeAgent = async () => {
    if (running) return
    setValidationError(null)
    setExecError(null)

    const needsAmt = Boolean(currentAgentSpec?.requires_purchase_amount)
    const numAmount = agentAmount.trim() !== '' ? Number(agentAmount) : NaN
    if (needsAmt && (!Number.isFinite(numAmount) || numAmount <= 0)) {
      setValidationError(
        `Agent "${currentAgentSpec?.title || selectedAgent}" requires a valid Purchase Amount (> ₹0). Update Amount or enter ₹ value in the query.`
      )
      return
    }

    const controller = new AbortController()
    abortRef.current = controller
    setRunning(true)
    setExecStage('1/4 Validating inputs & syncing query context…')

    const stageTimer1 = setTimeout(() => setExecStage('2/4 Redacting PII & executing grounded tools…'), 180)
    const stageTimer2 = setTimeout(() => setExecStage('3/4 Routing model tier & verifying INR numbers…'), 420)

    try {
      const res = await aiEcosystemApi.runAgent(
        selectedAgent,
        {
          preferred_provider: preferredProvider || undefined,
          complexity_override: complexityTier,
          selected_model_id: selectedModelId || undefined,
          allow_fallback: allowFallback,
          timeout_ms_override: Number(timeoutMs) || 5000,
          payload: {
            query: agentQuery,
            amount: Number.isFinite(numAmount) && numAmount > 0 ? numAmount : undefined,
            merchant_name: agentMerchant.trim() || undefined,
            raw_text: agentQuery,
            claim: agentQuery,
          },
        },
        controller.signal
      )
      setExecStage('4/4 Grounding audit complete')
      setAgentResult(res)
      setBackendOffline(false)
      await Promise.all([loadTelemetry(1), loadAll(false)])
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return
      const msg = err instanceof Error ? err.message : 'Agent execution failed.'
      setExecError(msg)
      setExecStage('Execution failed')
    } finally {
      clearTimeout(stageTimer1)
      clearTimeout(stageTimer2)
      abortRef.current = null
      setRunning(false)
    }
  }

  const lastOk = (liveStatus?.last_successful_invocation || null) as Record<string, unknown> | null
  const routingMeta = (agentResult?.routing_metadata || {}) as Record<string, unknown>
  const structuredOut = (agentResult?.structured_output || {}) as Record<string, unknown>

  return (
    <AppShell
      title="Multi-Model AI Router & 10-Agent Orchestrator"
      subtitle="Live provider connectivity, complexity routing, PII redaction, synchronized query execution & real persistent telemetry."
      actions={
        <Button
          size="sm"
          variant="outline"
          isLoading={probingProviders}
          onClick={() => void loadAll(true)}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          Probe Providers &amp; Health
        </Button>
      }
    >
      {backendOffline && (
        <Card variant="bordered" className="border-danger-500/35 bg-danger-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-danger-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Backend API Unavailable:</strong> Live AI Router &amp; Agents require the FastAPI backend. Mock provider telemetry is NOT fabricated while disconnected.
            </span>
          </div>
          <Button size="sm" onClick={() => void loadAll(true)}>
            Retry Connection
          </Button>
        </Card>
      )}

      {/* 1. Live Engine Status Ribbon & Dynamic Island-inspired Execution Capsule */}
      <Card variant="glass" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SmartIcon icon={Activity} enclosed tone={backendOffline ? 'danger' : 'accent'} />
            <div className="min-w-0">
              <h2 className="text-headline text-[rgb(var(--text-primary))]">
                Live Engine &amp; Orchestration Health
              </h2>
              <p className="text-caption text-[rgb(var(--text-secondary))]">
                Real backend diagnostics — deterministic engine never replaced by external LLM output
              </p>
            </div>
          </div>

          {/* Dynamic Island-inspired Web Activity Capsule for Execution Progress */}
          <LiquidSurface size="compact" fluid className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full text-xs max-w-full">
            <span
              className={cn(
                'w-2.5 h-2.5 rounded-full shrink-0',
                running
                  ? 'bg-primary-500 animate-pulse'
                  : execError
                  ? 'bg-danger-500'
                  : agentResult
                  ? 'bg-emerald-500'
                  : 'bg-slate-400'
              )}
              aria-hidden="true"
            />
            <span className="font-medium truncate">
              {running ? execStage : agentResult ? `Last run: ${String(agentResult.agent)} (${String(routingMeta.latency_ms || 0)}ms)` : 'Web Activity Capsule · Ready'}
            </span>
            {running && (
              <button
                type="button"
                onClick={cancelExecution}
                className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-danger-500/15 text-danger-700 dark:text-red-300 font-semibold text-[11px] hover:bg-danger-500/25 focus-ring cursor-pointer shrink-0"
              >
                <Square className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                Stop
              </button>
            )}
          </LiquidSurface>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 text-xs">
          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
            <span className="text-[rgb(var(--text-secondary))] flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" aria-hidden="true" /> Backend API
            </span>
            <div>
              <Badge variant={liveStatus?.backend_available ? 'success' : 'error'}>
                {liveStatus?.backend_available ? 'OPERATIONAL' : 'UNAVAILABLE'}
              </Badge>
            </div>
          </div>

          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
            <span className="text-[rgb(var(--text-secondary))] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" aria-hidden="true" /> Database
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant={liveStatus?.database_connected ? 'success' : 'error'}>
                {liveStatus?.database_connected ? 'CONNECTED' : 'UNAVAILABLE'}
              </Badge>
              {Boolean(liveStatus?.database_latency_ms) && (
                <span className="text-[11px] tabular-nums text-[rgb(var(--text-tertiary))]">
                  {String(liveStatus?.database_latency_ms)} ms
                </span>
              )}
            </div>
          </div>

          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
            <span className="text-[rgb(var(--text-secondary))] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" aria-hidden="true" /> AI Router
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant={liveStatus?.router_available ? 'success' : 'warning'}>
                {liveStatus?.router_available ? 'ACTIVE' : 'NO MODELS'}
              </Badge>
              <span className="text-[11px] tabular-nums text-[rgb(var(--text-tertiary))]">
                {String(liveStatus?.enabled_models_count || 0)} enabled
              </span>
            </div>
          </div>

          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
            <span className="text-[rgb(var(--text-secondary))] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-accent-600 dark:text-accent-400" aria-hidden="true" /> Decimal Engine
            </span>
            <div>
              <Badge variant={liveStatus?.deterministic_engine_available ? 'success' : 'error'}>
                {liveStatus?.deterministic_engine_available ? 'OPERATIONAL' : 'UNAVAILABLE'}
              </Badge>
            </div>
          </div>

          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
            <span className="text-[rgb(var(--text-secondary))] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" aria-hidden="true" /> External LLMs
            </span>
            <p className="font-semibold text-[rgb(var(--text-primary))] tabular-nums">
              {String(liveStatus?.external_operational_count || 0)} verified · {String(liveStatus?.external_configured_count || 0)} configured
            </p>
          </div>

          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
            <span className="text-[rgb(var(--text-secondary))] flex items-center gap-1.5">
              <Bot className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" aria-hidden="true" /> Last Invocation
            </span>
            <p className="font-medium truncate text-[rgb(var(--text-primary))]">
              {lastOk ? `${String(lastOk.agent_name)} (${String(lastOk.provider)})` : 'No logged runs yet'}
            </p>
          </div>
        </div>
      </Card>

      {/* 2. Provider Connectivity & Model Registry (Adaptive Grid) */}
      <div
        className={cn(
          'grid gap-4',
          providers.length <= 1
            ? 'grid-cols-1'
            : providers.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : providers.length === 3
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
        )}
      >
        {providers.map((p) => {
          const prov = String(p.provider)
          const st = String(p.status)
          const isFallback = Boolean(p.is_fallback_adapter)
          const availModels = (p.available_models as string[]) || []
          const rawNotes = `${String(p.notes || '')} ${String(p.billing_mode || '')}`.toLowerCase()
          const isLocalhostUnverified =
            !isFallback &&
            (rawNotes.includes('localhost') || rawNotes.includes('127.0.0.1')) &&
            st !== 'OPERATIONAL' &&
            st !== 'CONNECTED'
          return (
            <Card key={prov} className="space-y-2.5 flex flex-col justify-between min-w-0">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <span className="font-bold text-sm block">{String(p.display_name || prov.toUpperCase())}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[rgb(var(--text-tertiary))]">
                      {isFallback ? 'Non-Generative Deterministic Fallback' : 'External Generative AI Adapter'}
                    </span>
                  </div>
                  <Badge variant={isLocalhostUnverified ? 'warning' : statusBadgeVariant(st)}>
                    {providerStatusLabel(st, isLocalhostUnverified, isFallback)}
                  </Badge>
                </div>
                {st === 'MISSING_API_KEY' && (
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    API key not configured on backend — deterministic fallback remains active.
                  </p>
                )}
                {isLocalhostUnverified && (
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Localhost endpoint configured — not reachable from cloud unless hosted externally. Click Test Connection to verify live reachability.
                  </p>
                )}
                <p className="text-[11px] font-mono text-[rgb(var(--text-secondary))] break-all">{String(p.billing_mode)}</p>
                <p className="text-xs text-[rgb(var(--text-secondary))]">{String(p.notes)}</p>
                {availModels.length > 0 && prov !== 'mock' && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                    Live models: {availModels.slice(0, 3).join(', ')}
                  </p>
                )}
              </div>
              <div className="pt-2 border-t border-[rgb(var(--separator)/var(--separator-alpha))] flex items-center justify-between gap-2">
                <span className="text-[11px] text-[rgb(var(--text-tertiary))]">
                  {p.configured ? 'Key/Host set' : 'Not configured'}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={verifyingProvider === prov}
                  onClick={() => void verifyOneProvider(prov)}
                >
                  Test Connection
                </Button>
              </div>
            </Card>
          )
        })}
      </div>

      {/* 3. Complexity Router & Pre-Inference PII Redaction Preview */}
      <Card className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-headline flex items-start gap-2.5">
              <SmartIcon icon={Cpu} enclosed tone="primary" />
              <span className="min-w-0">Complexity-Based Multi-Model Router &amp; Pre-Inference PII Redaction</span>
            </h2>
            <p className="text-footnote text-[rgb(var(--text-secondary))] mt-1">
              LOW uses deterministic tools directly; MEDIUM and HIGH route through configured LLMs with strict PII masking and INR verification.
            </p>
          </div>
          <div className="flex flex-col items-start lg:items-end gap-1 shrink-0">
            <SegmentedControl
              layoutId="ai-router-tier"
              ariaLabel="Task complexity tier"
              size="sm"
              value={complexityTier}
              onChange={(tier) => void runPreview(tier)}
              options={[
                { value: 'LOW', label: 'Low' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'HIGH', label: 'High' },
              ]}
            />
            <span className="text-[11px] text-[rgb(var(--text-tertiary))] px-2">
              {complexityTier === 'LOW'
                ? 'Deterministic tools only'
                : complexityTier === 'MEDIUM'
                  ? 'Balanced hybrid routing'
                  : 'Multi-step reasoning + audit'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <Select
            label="Preferred Provider Override"
            value={preferredProvider}
            onChange={(e) => setPreferredProvider(e.target.value)}
          >
            <option value="">Auto Router Policy ({complexityTier})</option>
            <option value="mock">Deterministic Adapter (Non-AI Fallback)</option>
            <option value="google">Google Gemini</option>
            <option value="openai">OpenAI</option>
            <option value="ollama">Ollama (Self-Hosted)</option>
          </Select>
          <Select
            label="Target Model Configuration"
            value={selectedModelId}
            onChange={(e) => setSelectedModelId(e.target.value)}
          >
            <option value="">Auto Select by Priority ({complexityTier})</option>
            {models.map((m) => (
              <option key={String(m.id)} value={String(m.model_id)}>
                {String(m.provider)}:{String(m.model_id)} ({String(m.complexity_tier)})
              </option>
            ))}
          </Select>
          <Select
            label="Request Timeout Policy"
            value={timeoutMs}
            onChange={(e) => setTimeoutMs(e.target.value)}
          >
            <option value="3000">3.0 seconds (Fast SLA)</option>
            <option value="5000">5.0 seconds (Balanced)</option>
            <option value="10000">10.0 seconds (Deep Research)</option>
          </Select>
          <div className="px-3 rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))]">
            <Switch
              checked={allowFallback}
              onCheckedChange={setAllowFallback}
              label="Deterministic Fallback"
            />
          </div>
        </div>

        {routePreview && (
          <div className="rounded-[14px] bg-[rgb(var(--bg-surface-sub))] hairline-border p-4 text-xs space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <p className="text-[rgb(var(--text-secondary))]">Routed Model</p>
                <p className="font-semibold mt-0.5 break-all">
                  {String(routePreview.selected_provider)}:{String(routePreview.selected_model)}
                </p>
                <span className="text-[10px] text-[rgb(var(--text-tertiary))]">
                  {routePreview.is_generative_ai ? 'Generative AI' : 'Non-Generative Deterministic'}
                </span>
              </div>
              <div>
                <p className="text-[rgb(var(--text-secondary))]">Fallback Status</p>
                <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <Badge variant={routePreview.fallback_used ? 'warning' : 'success'}>
                    {routePreview.fallback_used ? 'FALLBACK TRIGGERED' : 'DIRECT ROUTE'}
                  </Badge>
                  {Boolean(routePreview.error_category) && (
                    <Badge variant="error">{String(routePreview.error_category)}</Badge>
                  )}
                </div>
              </div>
              <div>
                <p className="text-[rgb(var(--text-secondary))]">Pre-Inference PII Guard</p>
                <div className="mt-0.5">
                  <Badge variant={routePreview.pii_redacted ? 'success' : 'neutral'}>
                    {routePreview.pii_redacted ? 'MASKED BEFORE DISPATCH' : 'CLEAN'}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-[rgb(var(--text-secondary))]">Candidate Chain</p>
                <p className="font-mono text-[11px] break-all mt-0.5">
                  {((routePreview.candidate_chain as string[]) || []).join(' -> ')}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-[rgb(var(--text-secondary))]">
              <strong>Routing Rationale:</strong> {String(routePreview.routing_rationale)}
              {Boolean(routePreview.fallback_reason) && ` · ${String(routePreview.fallback_reason)}`}
            </p>
            {Boolean(routePreview.redacted_prompt_preview) && (
              <div className="rounded-[10px] bg-[rgb(var(--bg-surface))] hairline-border p-2.5 font-mono text-[11px] break-words">
                <strong className="font-sans text-[rgb(var(--text-primary))]">Redacted Preview: </strong>
                {String(routePreview.redacted_prompt_preview)}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* 4. 10 Specialized Agents Execution Workbench */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-5 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-headline flex items-center gap-2">
              <SmartIcon icon={Bot} enclosed tone="primary" />
              <span>10 Grounded Agents ({agents.length})</span>
            </h2>
            <Badge variant="neutral">{complexityTier} Tier</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {agents.map((a) => (
              <button
                key={a.name}
                type="button"
                onClick={() => handleSelectAgent(a)}
                className={cn(
                  'min-h-[44px] w-full text-left p-3 rounded-[14px] hairline-border text-xs transition-colors focus-ring cursor-pointer',
                  selectedAgent === a.name
                    ? 'border-primary-500/60 bg-primary-50/70 dark:bg-primary-500/15'
                    : 'bg-[rgb(var(--bg-surface-sub))] hover:border-primary-400/50'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[rgb(var(--text-primary))]">{a.title}</span>
                  <Badge variant="neutral">{a.complexity}</Badge>
                </div>
                <p className="text-[rgb(var(--text-secondary))] mt-1">{a.purpose}</p>
                <p className="text-[10px] font-mono text-[rgb(var(--text-tertiary))] mt-1 truncate">
                  Tools: {a.controlled_tools.join(', ')}
                </p>
              </button>
            ))}
          </div>

          {/* Synchronized Query -> Form Execution Inputs */}
          <div className="space-y-3 pt-3 border-t border-[rgb(var(--separator)/var(--separator-alpha))]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[rgb(var(--text-primary))]">
                Execution Input &amp; Context Sync
              </span>
              <button
                type="button"
                onClick={() => void resyncFromQuery()}
                className="text-[11px] font-semibold text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
              >
                Re-Sync from Query
              </button>
            </div>

            <Input
              label="Query / Raw Card Terms / Claim"
              value={agentQuery}
              onChange={(e) => setAgentQuery(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Amount (₹)"
                type="number"
                min="1"
                value={agentAmount}
                error={validationError || undefined}
                hint={manualAmountEdited ? 'Manual override active' : 'Synced from query'}
                onChange={(e) => {
                  setManualAmountEdited(true)
                  setValidationError(null)
                  setAgentAmount(e.target.value)
                }}
              />
              <Input
                label="Merchant"
                value={agentMerchant}
                hint={manualMerchantEdited ? 'Manual override active' : 'Synced from query'}
                onChange={(e) => {
                  setManualMerchantEdited(true)
                  setAgentMerchant(e.target.value)
                }}
              />
            </div>

            {Boolean(syncedContext?.pii_detected) && (
              <div className="rounded-[12px] bg-emerald-500/10 border border-emerald-500/20 p-2.5 text-[11px] space-y-1">
                <span className="font-semibold text-emerald-700 dark:text-emerald-300 block">
                  Pre-Inference PII Detected &amp; Masked ({((syncedContext?.pii_categories_masked as string[]) || []).join(', ')})
                </span>
                <p className="font-mono break-words text-[rgb(var(--text-secondary))]">
                  {String(syncedContext?.redacted_preview)}
                </p>
              </div>
            )}

            {Array.isArray(syncedContext?.missing_fields) &&
              (syncedContext.missing_fields as string[]).length > 0 &&
              !agentAmount.trim() && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Missing context detected: {(syncedContext.missing_fields as string[]).join(', ')}
                </p>
              )}

            <div className="flex items-center gap-2">
              <Button
                onClick={() => void executeAgent()}
                disabled={running}
                isLoading={running}
                leftIcon={<Play className="w-3.5 h-3.5" />}
                className="flex-1"
              >
                {running ? execStage : 'Execute Selected Agent'}
              </Button>
              {running && (
                <Button variant="destructive" onClick={cancelExecution} leftIcon={<Square className="w-3.5 h-3.5" />}>
                  Cancel
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Structured Audit Output Panel */}
        <Card className="lg:col-span-7 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-headline flex items-center gap-2">
              <SmartIcon icon={Sparkles} enclosed tone="primary" />
              <span>Structured Tool Output &amp; Grounding Audit</span>
            </h3>
            {agentResult && (
              <span className="text-xs font-medium text-[rgb(var(--text-secondary))] tabular-nums">
                Duration: {String(routingMeta.latency_ms || 0)} ms
              </span>
            )}
          </div>

          {execError && (
            <div className="rounded-[14px] border border-danger-500/30 bg-danger-500/10 p-3.5 text-xs text-danger-700 dark:text-red-300 flex items-center justify-between gap-3 flex-wrap">
              <span className="flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {execError}
              </span>
              <Button size="sm" variant="outline" onClick={() => void executeAgent()}>
                Retry Run
              </Button>
            </div>
          )}

          {!agentResult ? (
            <div className="space-y-4">
              <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-[rgb(var(--text-primary))]">
                    {currentAgentSpec ? currentAgentSpec.title : 'Ready to Execute Grounded Agent'}
                  </p>
                  <Badge variant="info">{complexityTier} Tier</Badge>
                </div>
                <p className="text-xs text-[rgb(var(--text-secondary))] leading-relaxed">
                  {currentAgentSpec
                    ? currentAgentSpec.purpose
                    : 'Select any of the 10 agents on the left and run Execute Selected Agent to inspect deterministic tool calls, grounding validation, and routing telemetry.'}
                </p>
                {currentAgentSpec && (
                  <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] space-y-1.5 text-[11px]">
                    <p className="text-[rgb(var(--text-secondary))]">
                      <strong className="text-[rgb(var(--text-primary))]">Controlled Tools:</strong>{' '}
                      <span className="font-mono">{currentAgentSpec.controlled_tools.join(', ')}</span>
                    </p>
                    <p className="text-[rgb(var(--text-secondary))]">
                      <strong className="text-[rgb(var(--text-primary))]">Output Contract:</strong>{' '}
                      {currentAgentSpec.output_contract}
                    </p>
                  </div>
                )}
              </div>
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">1. PII Redaction</p>
                  <p className="text-[11px] text-[rgb(var(--text-secondary))]">Emails, phone numbers &amp; UTRs are masked before any external dispatch.</p>
                </div>
                <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">2. Decimal Math</p>
                  <p className="text-[11px] text-[rgb(var(--text-secondary))]">All INR savings, caps &amp; GST are computed by deterministic backend tools.</p>
                </div>
                <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface))] p-3 space-y-1">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">3. Grounding Audit</p>
                  <p className="text-[11px] text-[rgb(var(--text-secondary))]">Every run logs provider status, latency &amp; verification checks below.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {/* Audit Badges */}
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">{String(agentResult.agent)}</Badge>
                <Badge variant="info">{String(agentResult.complexity)} Tier</Badge>
                <Badge variant={routingMeta.grounding_verified ? 'success' : 'error'}>
                  {routingMeta.grounding_verified ? 'Grounded PASS' : 'Grounding FAIL'}
                </Badge>
                <Badge variant={routingMeta.success === false ? 'error' : routingMeta.fallback_used ? 'warning' : 'neutral'}>
                  {String(routingMeta.provider)}:{String(routingMeta.model_id)}
                  {routingMeta.is_generative_ai ? ' (LLM)' : ' (Deterministic)'}
                </Badge>
                {Boolean(routingMeta.fallback_used) && <Badge variant="warning">Fallback Used</Badge>}
                {Boolean(routingMeta.error_category) && (
                  <Badge variant="error">{String(routingMeta.error_category)}</Badge>
                )}
              </div>

              {/* Warnings if any */}
              {Array.isArray(agentResult.warnings) && agentResult.warnings.length > 0 && (
                <div className="rounded-[12px] bg-amber-500/10 border border-amber-500/25 p-3 space-y-1 text-amber-800 dark:text-amber-200">
                  {(agentResult.warnings as string[]).map((w, i) => (
                    <p key={i} className="flex items-start gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              )}

              {/* Narrative Output */}
              <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 text-sm leading-relaxed text-[rgb(var(--text-primary))]">
                {String(agentResult.narrative)}
              </div>

              {/* Tool Calls Execution Trace */}
              {Array.isArray(agentResult.tool_trace) && agentResult.tool_trace.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-[rgb(var(--text-primary))] flex items-center gap-1.5">
                    <Wrench className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                    Tool Execution Trace
                  </p>
                  <div className="grid gap-1.5">
                    {(agentResult.tool_trace as { tool: string; status: string; detail: string }[]).map((t, idx) => (
                      <div key={idx} className="rounded-[11px] hairline-border bg-[rgb(var(--bg-surface))] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-primary-700 dark:text-primary-300">{t.tool}</span>
                          <p className="text-[11px] text-[rgb(var(--text-secondary))]">{t.detail}</p>
                        </div>
                        <Badge variant={t.status === 'OK' ? 'success' : t.status === 'FAIL' ? 'error' : 'warning'}>
                          {t.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Validation Checks & Source References */}
              <div className="grid sm:grid-cols-2 gap-3">
                {Array.isArray(agentResult.validation_checks) && agentResult.validation_checks.length > 0 && (
                  <div className="rounded-[14px] hairline-border p-3 space-y-1.5">
                    <p className="font-semibold text-[rgb(var(--text-primary))]">Validation Checks</p>
                    {(agentResult.validation_checks as { check: string; passed: boolean }[]).map((c, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-[rgb(var(--text-secondary))]">{c.check}</span>
                        <Badge variant={c.passed ? 'success' : 'error'}>{c.passed ? 'PASS' : 'FAIL'}</Badge>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-[14px] hairline-border p-3 space-y-1.5">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">Execution &amp; Token Metrics</p>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                    <span className="text-[rgb(var(--text-secondary))]">Total Latency:</span>
                    <span className="font-semibold text-right">{String(routingMeta.latency_ms || 0)} ms</span>
                    <span className="text-[rgb(var(--text-secondary))]">Tool Phase:</span>
                    <span className="font-semibold text-right">{String(routingMeta.tools_duration_ms || 0)} ms</span>
                    <span className="text-[rgb(var(--text-secondary))]">LLM Tokens:</span>
                    <span className="font-semibold text-right">
                      {routingMeta.total_tokens !== null && routingMeta.total_tokens !== undefined
                        ? String(routingMeta.total_tokens)
                        : '0 (Non-Generative)'}
                    </span>
                    <span className="text-[rgb(var(--text-secondary))]">Quality Score:</span>
                    <span className="font-semibold text-right">{String(routingMeta.quality_score ?? '—')}</span>
                  </div>
                </div>
              </div>

              {Array.isArray(agentResult.source_references) && agentResult.source_references.length > 0 && (
                <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 space-y-1 text-[11px]">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">Verified Source References</p>
                  {(agentResult.source_references as { label: string; url?: string }[]).map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[rgb(var(--text-secondary))]">{s.label}</span>
                      {s.url && (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary-600 dark:text-primary-400 hover:underline inline-flex items-center gap-1"
                        >
                          Source <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Calculation Breakdown if returned */}
              {Array.isArray(structuredOut.calculation_breakdown) && (
                <div className="rounded-[14px] hairline-border p-3 space-y-1.5 tabular-nums">
                  <p className="font-semibold text-[rgb(var(--text-primary))]">Authoritative Decimal Calculation Breakdown</p>
                  {(structuredOut.calculation_breakdown as { step: number; name: string; amount_inr: string; formula: string }[]).map((st) => (
                    <div key={st.step} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[rgb(var(--text-secondary))]">{st.step}. {st.name}</span>
                      <span className="font-semibold">{formatINR(Number(st.amount_inr))}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Collapsible Raw JSON Inspector */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowRawJson((v) => !v)}
                  className="w-full min-h-[36px] px-3 rounded-[11px] hairline-border bg-[rgb(var(--bg-surface))] flex items-center justify-between text-xs font-medium cursor-pointer focus-ring"
                >
                  <span>{showRawJson ? 'Hide Full Structured JSON Payload' : 'Inspect Full Structured JSON Payload'}</span>
                  <ChevronDown className={cn('w-4 h-4 transition-transform', showRawJson && 'rotate-180')} aria-hidden="true" />
                </button>
                {showRawJson && (
                  <pre className="mt-2 rounded-[14px] hairline-border bg-zinc-950 text-emerald-300 p-3.5 overflow-x-auto text-[11px] leading-relaxed">
                    {JSON.stringify(structuredOut, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* 5. Real Persistent Telemetry History with Search, Filtering, Sorting & Pagination */}
      <Card className="p-0 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[rgb(var(--separator)/var(--separator-alpha))] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-sm font-semibold">Persistent Model Invocation &amp; Quality Telemetry</h3>
              <p className="text-[11px] text-[rgb(var(--text-secondary))]">
                Real database records — click any run row to inspect full trace &amp; token metrics.
              </p>
            </div>
            <span className="text-xs text-[rgb(var(--text-secondary))] tabular-nums">
              {invTotal} total logged runs
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <Input
              aria-label="Search telemetry logs"
              placeholder="Search agent, model, error…"
              value={invSearch}
              onChange={(e) => {
                setInvPage(1)
                setInvSearch(e.target.value)
              }}
              leftIcon={<Search className="w-3.5 h-3.5" />}
            />
            <Select
              aria-label="Filter by agent"
              value={filterAgent}
              onChange={(e) => {
                setInvPage(1)
                setFilterAgent(e.target.value)
              }}
            >
              <option value="ALL">All Agents</option>
              {agents.map((a) => (
                <option key={a.name} value={a.name}>{a.name}</option>
              ))}
            </Select>
            <Select
              aria-label="Filter by provider"
              value={filterProvider}
              onChange={(e) => {
                setInvPage(1)
                setFilterProvider(e.target.value)
              }}
            >
              <option value="ALL">All Providers</option>
              <option value="mock">mock (Deterministic)</option>
              <option value="google">google</option>
              <option value="openai">openai</option>
              <option value="ollama">ollama</option>
            </Select>
            <Select
              aria-label="Filter by status"
              value={filterStatus}
              onChange={(e) => {
                setInvPage(1)
                setFilterStatus(e.target.value)
              }}
            >
              <option value="ALL">All Outcomes</option>
              <option value="SUCCESS">Success Only</option>
              <option value="FALLBACK">Fallback Used</option>
              <option value="FAILED">Failed Only</option>
            </Select>
            <Select
              aria-label="Sort telemetry runs"
              value={filterSort}
              onChange={(e) => {
                setInvPage(1)
                setFilterSort(e.target.value)
              }}
            >
              <option value="newest">Newest First</option>
              <option value="latency_desc">Slowest Latency</option>
              <option value="latency_asc">Fastest Latency</option>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[rgb(var(--bg-surface-sub))] border-b border-[rgb(var(--separator)/var(--separator-alpha))] text-[rgb(var(--text-secondary))]">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Timestamp</th>
                <th className="py-2.5 px-4 font-semibold">Agent</th>
                <th className="py-2.5 px-4 font-semibold">Tier</th>
                <th className="py-2.5 px-4 font-semibold">Provider / Model</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold">Fallback</th>
                <th className="py-2.5 px-4 font-semibold">Grounded</th>
                <th className="py-2.5 px-4 font-semibold">Tokens</th>
                <th className="py-2.5 px-4 font-semibold">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgb(var(--separator)/var(--separator-alpha))]">
              {invocations.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 px-4 text-center text-[rgb(var(--text-secondary))]">
                    No matching persistent invocations recorded yet. Execute an agent above to log real telemetry.
                  </td>
                </tr>
              ) : (
                invocations.map((inv) => (
                  <tr
                    key={String(inv.id)}
                    onClick={() => setInspectRun(inv)}
                    className="hover:bg-black/[0.025] dark:hover:bg-white/[0.04] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 whitespace-nowrap text-[11px] text-[rgb(var(--text-secondary))] tabular-nums">
                      {new Date(String(inv.created_at)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-4 font-medium">{String(inv.agent_name)}</td>
                    <td className="py-2.5 px-4">{String(inv.task_complexity)}</td>
                    <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                      {String(inv.provider)}:{String(inv.model_id)}
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge variant={inv.success === false ? 'error' : 'success'}>
                        {inv.success === false ? String(inv.error_category || 'FAILED') : 'SUCCESS'}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge variant={inv.fallback_used ? 'warning' : 'neutral'}>
                        {inv.fallback_used ? 'YES' : 'NO'}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge variant={inv.grounding_verified ? 'success' : 'error'}>
                        {inv.grounding_verified ? 'PASS' : 'FAIL'}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4 tabular-nums">
                      {inv.total_tokens !== null && inv.total_tokens !== undefined ? String(inv.total_tokens) : '0'}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums whitespace-nowrap">{String(inv.latency_ms)} ms</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-[rgb(var(--separator)/var(--separator-alpha))] flex items-center justify-between gap-2 text-xs">
          <span className="text-[rgb(var(--text-secondary))] tabular-nums">
            Page {invPage} of {invPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={invPage <= 1}
              onClick={() => setInvPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={invPage >= invPages}
              onClick={() => setInvPage((p) => Math.min(invPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* Run Detail Modal Sheet */}
      <Sheet
        open={Boolean(inspectRun)}
        onOpenChange={(open) => !open && setInspectRun(null)}
        title={`Execution Run · ${String(inspectRun?.agent_name || '')}`}
        description={inspectRun ? `Run ID: ${String(inspectRun.id)} · ${String(inspectRun.created_at)}` : undefined}
      >
        {inspectRun && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5 rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3.5">
              <div><span className="text-[rgb(var(--text-secondary))] block">Provider / Model</span><strong>{String(inspectRun.provider)}:{String(inspectRun.model_id)}</strong></div>
              <div><span className="text-[rgb(var(--text-secondary))] block">Requested Provider</span><strong>{String(inspectRun.requested_provider || 'Auto')}</strong></div>
              <div><span className="text-[rgb(var(--text-secondary))] block">Latency / Tier</span><strong>{String(inspectRun.latency_ms)} ms · {String(inspectRun.task_complexity)}</strong></div>
              <div><span className="text-[rgb(var(--text-secondary))] block">Tokens</span><strong>{String(inspectRun.total_tokens ?? 0)}</strong></div>
            </div>
            {Boolean(inspectRun.fallback_reason) && (
              <p className="rounded-[12px] bg-amber-500/10 border border-amber-500/20 p-3 text-amber-800 dark:text-amber-200">
                <strong>Fallback Reason:</strong> {String(inspectRun.fallback_reason)}
              </p>
            )}
            {Boolean(inspectRun.error_category) && (
              <p className="rounded-[12px] bg-danger-500/10 border border-danger-500/20 p-3 text-danger-700 dark:text-red-300">
                <strong>Error Category:</strong> {String(inspectRun.error_category)}
              </p>
            )}
            {Array.isArray(inspectRun.tools_executed) && (
              <div>
                <p className="font-semibold mb-1">Tools Executed</p>
                <div className="flex flex-wrap gap-1.5">
                  {(inspectRun.tools_executed as string[]).map((t, i) => (
                    <Badge key={i} variant="neutral">{t}</Badge>
                  ))}
                </div>
              </div>
            )}
            {Boolean(inspectRun.summary) && (
              <div>
                <p className="font-semibold mb-1">Redacted Telemetry Summary</p>
                <p className="rounded-[12px] hairline-border p-3 bg-[rgb(var(--bg-surface-sub))]">
                  {String(inspectRun.summary)}
                </p>
              </div>
            )}
          </div>
        )}
      </Sheet>
    </AppShell>
  )
}
