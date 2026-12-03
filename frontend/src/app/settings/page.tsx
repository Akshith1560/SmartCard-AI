'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useTheme } from 'next-themes'
import { Check, Moon, Shield, Sun, Monitor, Sliders, Box } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Select } from '@/components/ui/Select'
import { Switch } from '@/components/ui/Switch'
import { authApi, nextgenApi } from '@/lib/api/endpoints'
import { getStoredToken } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'
import {
  resolveEffectiveSpatialTier,
  useSpatialQualityStore,
  type SpatialQualityMode,
} from '@/lib/stores/spatialQualityStore'

const WIDGET_OPTIONS = [
  ['savings_summary', 'Monthly Savings Metric Cards'],
  ['promo_calendar', 'Opportunity Calendar Highlights'],
  ['network_health', 'Live Bank/UPI Switch Status'],
  ['household_plans', 'Shared Household Purchases'],
]

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { user, setUser } = useAuthStore()
  const {
    qualityMode,
    capabilities,
    downgradedTier,
    measuredFps,
    hydrated: spatialHydrated,
    hydrate: hydrateSpatial,
    setQualityMode,
    resetDowngrade,
  } = useSpatialQualityStore()
  const [mounted, setMounted] = useState(false)
  const [fullName, setFullName] = useState('Aarav Mehta')
  const [upiOnly, setUpiOnly] = useState(false)
  const [notifyExpiry, setNotifyExpiry] = useState(true)

  // Feature 134: Personalisation Studio
  const [studentMode, setStudentMode] = useState(false)
  const [preferredLang, setPreferredLang] = useState('en')
  const [voiceGuide, setVoiceGuide] = useState(false)
  const [highContrast, setHighContrast] = useState(false)
  const [reducedTransparency, setReducedTransparency] = useState(false)
  const [transparencyPreferenceLoaded, setTransparencyPreferenceLoaded] = useState(false)
  const [recPriority, setRecPriority] = useState('MAX_NET_SAVINGS')
  const [widgets, setWidgets] = useState<string[]>(['savings_summary', 'network_health'])
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setMounted(true)
    if (user) {
      setFullName(user.full_name || 'Aarav Mehta')
      setUpiOnly(user.preferences?.upi_only_mode || false)
      setNotifyExpiry(user.preferences?.notify_offer_expiry ?? true)
      setStudentMode(user.preferences?.student_mode || false)
      setPreferredLang(user.preferences?.preferred_language || 'en')
      setVoiceGuide(user.preferences?.voice_guide_enabled || false)
      setHighContrast(user.preferences?.high_contrast_mode || false)
      setRecPriority(user.preferences?.recommendation_priority || 'MAX_NET_SAVINGS')
      if (user.preferences?.dashboard_widgets?.length) {
        setWidgets(user.preferences.dashboard_widgets)
      }
    }
  }, [user])

  useEffect(() => {
    if (!spatialHydrated) hydrateSpatial()
  }, [spatialHydrated, hydrateSpatial])

  useEffect(() => {
    let saved = false
    try {
      saved = window.localStorage.getItem('smartcard-reduced-transparency') === 'true'
    } catch {
      // The operating system's transparency preference still applies if storage is blocked.
    }
    setReducedTransparency(saved)
    setTransparencyPreferenceLoaded(true)
  }, [])

  useEffect(() => {
    if (!transparencyPreferenceLoaded) return
    document.documentElement.classList.toggle('reduced-transparency', reducedTransparency)
    try {
      window.localStorage.setItem('smartcard-reduced-transparency', String(reducedTransparency))
    } catch {
      // The in-memory preference remains active for this session.
    }
  }, [reducedTransparency, transparencyPreferenceLoaded])

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast)
  }, [highContrast])

  useEffect(() => {
    if (!getStoredToken()) return
    nextgenApi
      .getPersonalisation()
      .then((p) => {
        setStudentMode(Boolean(p.student_mode))
        setPreferredLang(String(p.preferred_language || 'en'))
        setVoiceGuide(Boolean(p.voice_guide_enabled))
        setHighContrast(Boolean(p.high_contrast_mode))
        setRecPriority(String(p.recommendation_priority || 'MAX_NET_SAVINGS'))
        if (Array.isArray(p.dashboard_widgets) && p.dashboard_widgets.length) {
          setWidgets(p.dashboard_widgets as string[])
        }
      })
      .catch(() => {})
  }, [])

  const toggleWidget = (key: string) => {
    setWidgets((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const updated = await authApi.updateMe({
        full_name: fullName,
        preferences: {
          theme: (theme as 'light' | 'dark' | 'system') || 'system',
          preferred_categories: user?.preferences?.preferred_categories || [],
          notify_offer_expiry: notifyExpiry,
          notify_reward_expiry: true,
          notify_annual_fee: true,
          notify_missed_savings: true,
          upi_only_mode: upiOnly,
          student_mode: studentMode,
          preferred_language: preferredLang,
          voice_guide_enabled: voiceGuide,
          high_contrast_mode: highContrast,
          recommendation_priority: recPriority,
          dashboard_widgets: widgets,
        },
      })
      setUser(updated)
    } catch {
      // ignore if offline/demo
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <AppShell
      title="Personalisation Studio & Settings"
      subtitle="Customise recommendation priorities, student-safe mode, languages, accessibility & dashboard widgets."
    >
      <div className="max-w-3xl space-y-6">
        <Card className="space-y-4">
          <div>
            <h2 className="text-headline">Appearance</h2>
            <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
              Synchronise with macOS / iOS appearance or pick an explicit surface palette.
            </p>
          </div>
          <SegmentedControl
            layoutId="settings-appearance"
            ariaLabel="Appearance theme"
            value={mounted ? ((theme as 'light' | 'dark' | 'system') || 'system') : 'system'}
            onChange={(nextTheme) => setTheme(nextTheme)}
            options={[
              { value: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
              { value: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
              { value: 'system', label: 'Adaptive', icon: <Monitor className="w-4 h-4" /> },
            ]}
          />
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="text-headline flex items-center gap-2">
              <Box className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" /> Spatial 3D &amp; Graphics Quality
            </h2>
            <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
              Choose how interactive card geometry and optical highlights render in Wallet Studio. Saved locally per device.
            </p>
          </div>
          <div className="overflow-x-auto no-scrollbar pb-1">
            <SegmentedControl
              layoutId="settings-spatial-quality"
              ariaLabel="Spatial 3D graphics quality"
              value={spatialHydrated ? qualityMode : 'auto'}
              onChange={(nextQuality) => {
                resetDowngrade()
                setQualityMode(nextQuality as SpatialQualityMode)
              }}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'high', label: 'High (Reflections)' },
                { value: 'balanced', label: 'Balanced (WebGL2)' },
                { value: 'off', label: 'Off (2.5D CSS)' },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[rgb(var(--text-secondary))]">
            <span className="px-2.5 py-1 rounded-full hairline-border bg-[rgb(var(--bg-surface-sub))]">
              Active tier:{' '}
              <strong className="text-[rgb(var(--text-primary))]">
                {spatialHydrated
                  ? resolveEffectiveSpatialTier(qualityMode, capabilities, downgradedTier).toUpperCase()
                  : 'AUTO'}
              </strong>
            </span>
            <span className="px-2.5 py-1 rounded-full hairline-border bg-[rgb(var(--bg-surface-sub))]">
              WebGL2: {capabilities.webgl2Supported ? 'Supported' : 'Unavailable (2.5D fallback)'}
            </span>
            <span className="px-2.5 py-1 rounded-full hairline-border bg-[rgb(var(--bg-surface-sub))]">
              WebGPU Probe: {capabilities.webgpuSupported ? 'Adapter Detected' : 'Unavailable'}
            </span>
            {measuredFps !== null && (
              <span className="px-2.5 py-1 rounded-full hairline-border bg-[rgb(var(--bg-surface-sub))] tabular-nums">
                Measured: {measuredFps} fps
              </span>
            )}
          </div>
        </Card>

        <Card>
          <form onSubmit={handleSave} className="space-y-5">
            <h2 className="text-headline flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary-600 dark:text-primary-400" /> SmartCard Personalisation Studio
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="Display Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              <Select
                label="Recommendation Priority Strategy"
                value={recPriority}
                onChange={(e) => setRecPriority(e.target.value)}
              >
                <option value="MAX_NET_SAVINGS">Highest Verified Net Rupee Savings</option>
                <option value="INSTANT_DISCOUNT_FIRST">Prioritise Instant Checkout Discounts</option>
                <option value="ZERO_FEE_UPI">Zero-Surcharge UPI / Debit Only</option>
                <option value="TRAVEL_POINTS">Maximise Airline / Hotel Miles</option>
              </Select>
              <Select
                label="Financial Terminology Language"
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value)}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="ta">தமிழ் (Tamil)</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="mr">मराठी (Marathi)</option>
              </Select>
            </div>

            <div className="hairline-divider rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-4 py-1">
              <Switch
                label="Prefer UPI / No-Credit-Card Recommendations"
                description="Prioritise zero-fee UPI, RuPay & debit rails ahead of credit cards"
                checked={upiOnly}
                onCheckedChange={setUpiOnly}
              />
              <Switch
                label="Student-Friendly Safe Mode"
                description="Hide credit pitches & highlight strict budget guardrails"
                checked={studentMode}
                onCheckedChange={setStudentMode}
              />
              <Switch
                label="Accessibility Voice Guide Default"
                description="Enable spoken explanation summaries where supported"
                checked={voiceGuide}
                onCheckedChange={setVoiceGuide}
              />
              <Switch
                label="High-Contrast Accessibility Mode"
                description="Boost text & hairline separation across cards and tables"
                checked={highContrast}
                onCheckedChange={setHighContrast}
              />
              <Switch
                label="Reduce interface transparency"
                description="Use solid surfaces instead of translucent glass; saved on this device"
                checked={reducedTransparency}
                onCheckedChange={setReducedTransparency}
              />
              <Switch
                label="Notify me before offers & rewards expire"
                description="Receive timely alerts ahead of validity or point expiration"
                checked={notifyExpiry}
                onCheckedChange={setNotifyExpiry}
              />
            </div>

            <div className="space-y-2.5 pt-1">
              <p className="text-caption font-semibold uppercase tracking-wider text-[rgb(var(--text-secondary))]">
                Pinned Dashboard Widgets
              </p>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {WIDGET_OPTIONS.map(([k, lbl]) => {
                  const active = widgets.includes(k)
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleWidget(k)}
                      className={`min-h-[44px] flex items-center justify-between gap-3 rounded-[12px] hairline-border px-3.5 py-2.5 text-left text-xs font-medium transition-colors focus-ring ${
                        active
                          ? 'border-primary-500/60 bg-primary-50/70 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300'
                          : 'bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                      }`}
                    >
                      <span>{lbl}</span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                          active ? 'bg-primary-600 text-white' : 'bg-[rgb(var(--bg-control))]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" aria-hidden="true" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button type="submit" leftIcon={saved ? <Check className="w-4 h-4" /> : undefined}>
                {saved ? 'Saved Personalisation' : 'Save Personalisation'}
              </Button>
              <Link href="/settings/privacy">
                <Button type="button" variant="outline" leftIcon={<Shield className="w-4 h-4" />}>
                  Data Portability &amp; Privacy
                </Button>
              </Link>
            </div>
          </form>
        </Card>
      </div>
    </AppShell>
  )
}
