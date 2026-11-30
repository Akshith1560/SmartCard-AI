'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Download, FileSpreadsheet, Lock, ShieldCheck, Trash2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Switch } from '@/components/ui/Switch'
import { API_BASE_URL, getStoredToken } from '@/lib/api/client'
import { authApi } from '@/lib/api/endpoints'
import { useAuthStore } from '@/lib/stores/authStore'

export default function PrivacySecurityPage() {
  const router = useRouter()
  const { user, logout } = useAuthStore()
  const [marketingConsent, setMarketingConsent] = useState(user?.consent_marketing || false)
  const [exportMessage, setExportMessage] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleExport = async () => {
    try {
      const data = await authApi.exportData()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'smartcard-data-export.json'
      a.click()
      URL.revokeObjectURL(url)
      setExportMessage('Your DPDP data export JSON has been downloaded.')
    } catch {
      setExportMessage('Demo export preview: sign in with backend running to export server data.')
    }
  }

  const handlePortableExport = async (fmt: 'json' | 'csv') => {
    const token = getStoredToken()
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/nextgen/experience/portability-export?format=${fmt}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error('Sign in required')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `smartcard-portable-archive.${fmt}`
      a.click()
      URL.revokeObjectURL(url)
      setExportMessage(`Portable ${fmt.toUpperCase()} archive downloaded (vault, cash bridge, digital txns & mandates).`)
    } catch {
      setExportMessage('Sign in with live backend running to download your full portable JSON/CSV archive.')
    }
  }

  const handleDelete = async () => {
    await authApi.deleteMe().catch(() => {})
    logout()
    router.push('/')
  }

  return (
    <AppShell title="Privacy & Security" subtitle="DPDP Act controls, consent management, data export & erasure">
      <div className="max-w-2xl space-y-5">
        <Card className="space-y-3 border-accent-500/25 bg-accent-50/40 dark:bg-accent-500/10">
          <h2 className="text-headline flex items-center gap-2 text-accent-700 dark:text-accent-400">
            <ShieldCheck className="w-5 h-5" /> Strict Credential Non-Collection Policy
          </h2>
          <p className="text-sm text-[rgb(var(--text-secondary))] leading-relaxed">
            SmartCard AI never stores card CVV, PIN, OTP, internet banking credentials, or full
            card numbers. Only issuing bank, card variant, network, and optional last 4 digits are
            stored for eligibility matching.
          </p>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-headline flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary-600 dark:text-primary-400" /> Consent Management
          </h2>
          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-4 py-1.5">
            <Switch
              label="Receive optional savings insights & digests"
              description="Periodic anonymised offer & savings summaries under DPDP consent"
              checked={marketingConsent}
              onCheckedChange={(checked) => {
                setMarketingConsent(checked)
                authApi.updateMe({ consent_marketing: checked }).catch(() => {})
              }}
            />
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-headline">Feature 129 · Financial Data Portability Centre &amp; Account Erasure</h2>
          <p className="text-footnote text-[rgb(var(--text-secondary))]">
            Export preferences, masked payment metadata, digital/cash records, Vault items, and active mandates in JSON or CSV.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={handleExport} leftIcon={<Download className="w-4 h-4" />}>
              DPDP Summary JSON
            </Button>
            <Button variant="outline" onClick={() => handlePortableExport('json')} leftIcon={<Download className="w-4 h-4" />}>
              Full Portable JSON
            </Button>
            <Button variant="outline" onClick={() => handlePortableExport('csv')} leftIcon={<FileSpreadsheet className="w-4 h-4" />}>
              Portable CSV Spreadsheet
            </Button>
            <Link href="/trust?tab=privacy">
              <Button type="button" variant="ghost">Inspect Privacy Footprint</Button>
            </Link>
            {!confirmDelete ? (
              <Button
                variant="destructive"
                onClick={() => setConfirmDelete(true)}
                leftIcon={<Trash2 className="w-4 h-4" />}
              >
                Delete Account
              </Button>
            ) : (
              <Button variant="destructive" onClick={handleDelete}>
                Confirm Permanent Account Erasure
              </Button>
            )}
          </div>
          {exportMessage && <p className="text-xs text-emerald-600 dark:text-emerald-400">{exportMessage}</p>}
        </Card>
      </div>
    </AppShell>
  )
}
