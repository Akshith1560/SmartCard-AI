'use client'

import React from 'react'
import Link from 'next/link'
import { ShieldCheck, User as UserIcon } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuthStore } from '@/lib/stores/authStore'
import { getInitials } from '@/lib/utils'

export default function ProfilePage() {
  const { user, isDemoMode } = useAuthStore()

  return (
    <AppShell title="User Profile" subtitle="Account identity, eligibility pathway & preferences">
      <Card className="max-w-2xl space-y-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-[20px] gradient-primary text-white flex items-center justify-center text-xl font-bold shadow-card">
            {user ? getInitials(user.full_name) : <UserIcon className="w-7 h-7" />}
          </div>
          <div>
            <h2 className="text-title-2">{user?.full_name || 'Guest Preview'}</h2>
            <p className="text-footnote text-[rgb(var(--text-secondary))]">{user?.email || 'Not signed in'}</p>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant={user?.is_minor ? 'warning' : 'success'}>
                {user?.is_minor ? 'Under-18 Educational Pathway' : 'Full Optimisation Access'}
              </Badge>
              {isDemoMode && <Badge variant="info">Demo Mode</Badge>}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 text-sm">
          <div>
            <p className="text-caption text-[rgb(var(--text-secondary))]">Phone</p>
            <p className="font-medium mt-0.5">{user?.phone || 'Not provided'}</p>
          </div>
          <div>
            <p className="text-caption text-[rgb(var(--text-secondary))]">DPDP Data Consent</p>
            <p className="font-medium inline-flex items-center gap-1.5 text-accent-700 dark:text-accent-400 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
              {user?.consent_data_processing !== false ? 'Granted' : 'Restricted'}
            </p>
          </div>
        </div>

        <div className="flex gap-3 flex-wrap">
          <Link href="/settings">
            <Button variant="outline">Edit Preferences</Button>
          </Link>
          <Link href="/settings/privacy">
            <Button variant="secondary">Privacy & Data Controls</Button>
          </Link>
        </div>
      </Card>
    </AppShell>
  )
}
