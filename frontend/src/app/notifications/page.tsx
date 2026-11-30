'use client'

import React, { useEffect, useState } from 'react'
import { Bell, Check, CheckCheck, Trash2 } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, LoadingSkeleton } from '@/components/ui/LoadingSkeleton'
import { notificationsApi } from '@/lib/api/endpoints'
import { getStoredToken } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'
import type { NotificationItem } from '@/lib/types'
import { timeAgo } from '@/lib/utils'

export default function NotificationsPage() {
  const { isAuthenticated } = useAuthStore()
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [guestModeNotice, setGuestModeNotice] = useState(false)

  useEffect(() => {
    if (!getStoredToken()) {
      setGuestModeNotice(true)
      setLoading(false)
      return
    }
    setGuestModeNotice(false)
    notificationsApi
      .list()
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [isAuthenticated])

  const markRead = async (id: string) => {
    await notificationsApi.markRead(id).catch(() => {})
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
  }

  const markAllRead = async () => {
    await notificationsApi.markAllRead().catch(() => {})
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  const remove = async (id: string) => {
    await notificationsApi.remove(id).catch(() => {})
    setItems((prev) => prev.filter((n) => n.id !== id))
  }

  return (
    <AppShell
      title="Smart Notifications"
      subtitle="Offer expiries, reward reminders, annual fee milestones & missed savings alerts"
      actions={
        <Button size="sm" variant="outline" onClick={markAllRead} leftIcon={<CheckCheck className="w-4 h-4" />}>
          Mark All Read
        </Button>
      }
    >
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : guestModeNotice ? (
        <EmptyState
          title="Sign in to view notifications"
          description="Offer expiry reminders, reward expiration warnings, and missed-savings alerts are tied to your personal account."
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="All caught up"
          description="You have no active reminders or alerts right now."
        />
      ) : (
        <div className="space-y-3 max-w-3xl">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`flex items-start justify-between gap-4 ${
                !n.is_read ? 'border-primary-500/40 bg-primary-50/35 dark:bg-primary-500/10' : 'opacity-85'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-[12px] bg-primary-50 dark:bg-primary-500/15 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0 mt-0.5">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={n.is_read ? 'neutral' : 'primary'}>
                      {n.type.replace(/_/g, ' ')}
                    </Badge>
                    <span className="text-caption text-[rgb(var(--text-tertiary))]">{timeAgo(n.created_at)}</span>
                  </div>
                  <h3 className="text-sm font-semibold">{n.title}</h3>
                  <p className="text-footnote text-[rgb(var(--text-secondary))]">{n.body}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!n.is_read && (
                  <button
                    type="button"
                    aria-label="Mark as read"
                    onClick={() => markRead(n.id)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[12px] hover:bg-accent-50 dark:hover:bg-accent-500/15 text-accent-700 dark:text-accent-400 transition-colors focus-ring"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Delete notification"
                  onClick={() => remove(n.id)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[12px] hover:bg-danger-50 dark:hover:bg-danger-500/15 text-[rgb(var(--text-tertiary))] hover:text-danger-600 dark:hover:text-red-400 transition-colors focus-ring"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  )
}
