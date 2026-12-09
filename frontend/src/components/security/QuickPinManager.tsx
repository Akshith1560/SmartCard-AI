'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PinCodeInput } from './PinCodeInput'
import {
  type QuickPinStatus,
  disableQuickPin,
  getQuickPinStatus,
  setupQuickPin,
} from '@/lib/api/authMethods'
import { authApi } from '@/lib/api/endpoints'
import { getStoredToken, setStoredTokens } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'

type PinActionMode = 'idle' | 'setup' | 'change' | 'reset' | 'disable'

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function formatUpdatedAt(unixSeconds: number | null): string | null {
  if (!unixSeconds) return null
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(unixSeconds * 1000))
  } catch {
    return null
  }
}

export function QuickPinManager({ onStatusChange }: { onStatusChange?: () => void }) {
  const { user, isAuthenticated } = useAuthStore()
  const [status, setStatus] = useState<QuickPinStatus | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(false)
  const [mode, setMode] = useState<PinActionMode>('idle')

  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [verifyPassword, setVerifyPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [lockoutSeconds, setLockoutSeconds] = useState(0)

  const hasSession = Boolean(isAuthenticated && user && getStoredToken())
  const isGuest = Boolean(status?.is_guest || user?.email?.endsWith('@guest.smartcard.ai'))

  const clearSensitiveFields = useCallback(() => {
    setNewPin('')
    setConfirmPin('')
    setVerifyPassword('')
  }, [])

  const fetchStatus = useCallback(async () => {
    if (!getStoredToken()) {
      setStatus(null)
      return
    }
    setLoadingStatus(true)
    try {
      const res = await getQuickPinStatus()
      setStatus(res)
      setLockoutSeconds(res.lockout_remaining_seconds || 0)
    } catch {
      // Keep graceful UI state when API is temporarily unreachable
    } finally {
      setLoadingStatus(false)
    }
  }, [])

  useEffect(() => {
    if (hasSession) {
      void fetchStatus()
    } else {
      setStatus(null)
      setLockoutSeconds(0)
    }
  }, [hasSession, fetchStatus])

  useEffect(() => {
    if (lockoutSeconds <= 0) return
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          void fetchStatus()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [lockoutSeconds, fetchStatus])

  const openMode = (nextMode: PinActionMode) => {
    setMode(nextMode)
    setError(null)
    setSuccess(null)
    clearSensitiveFields()
  }

  const elevateWithPassword = async (): Promise<boolean> => {
    // Active guest sessions do not have a user-chosen password; allow direct PIN activation on the guest account.
    if (isGuest) return true
    if (!user?.email) {
      setError('Sign in to your SmartCard AI account first.')
      return false
    }
    if (!verifyPassword || verifyPassword.length < 8) {
      setError('Enter your account password to verify your identity.')
      return false
    }
    const tokens = await authApi.login(user.email, verifyPassword)
    setStoredTokens(tokens.access_token, tokens.refresh_token)
    return true
  }

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (!/^\d{6}$/.test(newPin)) {
      setError('Enter a complete 6-digit numeric PIN.')
      return
    }
    if (newPin !== confirmPin) {
      setError('The two PIN entries do not match. Please re-enter to confirm.')
      return
    }

    setBusy(true)
    try {
      const verified = await elevateWithPassword()
      if (!verified) {
        setBusy(false)
        return
      }
      await setupQuickPin(newPin)
      const actionLabel =
        mode === 'reset'
          ? 'Quick PIN reset and lockout cleared.'
          : mode === 'change'
            ? 'Quick PIN updated successfully.'
            : isGuest
              ? `6-Digit Quick PIN is now enabled for your guest account (${user?.email}).`
              : '6-Digit Quick PIN is now enabled.'
      clearSensitiveFields()
      setMode('idle')
      setSuccess(actionLabel)
      await fetchStatus()
      onStatusChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save Quick PIN. Check your password and try again.')
    } finally {
      setBusy(false)
    }
  }

  const handleDisablePin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    setBusy(true)
    try {
      const verified = await elevateWithPassword()
      if (!verified) {
        setBusy(false)
        return
      }
      await disableQuickPin()
      clearSensitiveFields()
      setMode('idle')
      setSuccess('Quick PIN has been disabled.')
      await fetchStatus()
      onStatusChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to disable Quick PIN. Verify your password and try again.')
    } finally {
      setBusy(false)
    }
  }

  const isEnabled = Boolean(status?.enabled)
  const isLocked = Boolean(status?.is_locked && lockoutSeconds > 0)
  const requiresStrongAuth = Boolean(status?.requires_strong_auth)
  const updatedLabel = formatUpdatedAt(status?.updated_at ?? null)

  return (
    <section id="security-quick-pin" aria-labelledby="quick-pin-heading">
      <Card className="space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-gradient-to-br from-primary-500/15 via-cyan-400/10 to-transparent blur-2xl"
        />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
              Security · Quick PIN
            </p>
            <h2 id="quick-pin-heading" className="text-headline flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
              6-Digit Quick PIN
            </h2>
            <p className="text-footnote text-[rgb(var(--text-secondary))]">
              Fast, bcrypt-protected sign-in with your email and a personal six-digit passcode — available for both registered and guest accounts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {hasSession && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold hairline-border ${
                  isLocked
                    ? 'bg-danger-500/10 text-danger-700 dark:text-red-300 border-danger-500/30'
                    : isEnabled
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    isLocked ? 'bg-danger-500' : isEnabled ? 'bg-emerald-500' : 'bg-zinc-400'
                  }`}
                />
                {loadingStatus
                  ? 'Syncing...'
                  : isLocked
                    ? 'Temporarily locked'
                    : isEnabled
                      ? 'Configured'
                      : 'Not configured'}
              </span>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              key="pin-error"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="alert"
              className="rounded-[12px] border border-danger-500/30 bg-danger-500/10 p-3 text-xs text-danger-700 dark:text-red-300 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </motion.div>
          )}
          {success && (
            <motion.div
              key="pin-success"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="status"
              className="rounded-[12px] border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{success}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {!hasSession ? (
          <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[rgb(var(--text-primary))]">
                Activate Quick PIN for any registered or new account
              </p>
              <p className="text-xs text-[rgb(var(--text-secondary))]">
                Open the Sign In page and choose Quick PIN → Activate Quick PIN to set up a 6-digit PIN whether you already have an account or not.
              </p>
            </div>
            <Link href="/auth?next=settings-pin">
              <Button type="button" leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}>
                Activate or Sign In
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {isGuest && (
              <div className="rounded-[12px] border border-primary-500/25 bg-primary-500/10 p-3 text-xs text-primary-800 dark:text-primary-200 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  You&apos;re in a Guest session (<span className="font-mono">{user?.email}</span>). You can enable Quick PIN right now on this guest account, or upgrade to a permanent email account below to unlock TOTP 2FA and Passkeys.
                </span>
              </div>
            )}

            {requiresStrongAuth && !isGuest && (
              <div className="rounded-[12px] border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  You unlocked this session with Quick PIN (30-minute limited session). Confirm your account password below to change, reset, or remove your Quick PIN.
                </span>
              </div>
            )}

            {isLocked && (
              <div className="rounded-[12px] border border-danger-500/30 bg-danger-500/10 p-3.5 text-xs text-danger-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    Quick PIN locked after {status?.failed_attempts ?? 5}/{status?.max_attempts ?? 5} failed attempts
                  </p>
                  <p className="tabular-nums">
                    Unlocks automatically in <strong>{formatCountdown(lockoutSeconds)}</strong>, or reset immediately.
                  </p>
                </div>
                {mode !== 'reset' && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openMode('reset')}
                  >
                    Reset PIN
                  </Button>
                )}
              </div>
            )}

            {mode === 'idle' && (
              <div className="space-y-4">
                <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[rgb(var(--text-primary))]">
                      {isEnabled ? 'Quick PIN is active on this account' : 'Create your 6-digit Quick PIN'}
                    </p>
                    {updatedLabel && isEnabled && (
                      <span className="text-[11px] text-[rgb(var(--text-tertiary))]">
                        Updated {updatedLabel}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[rgb(var(--text-secondary))]">
                    {isEnabled
                      ? `Protected with bcrypt hashing, a ${status?.max_attempts ?? 5}-attempt lockout (15 min), and 30-minute PIN access tokens.`
                      : 'Sign in faster without typing your full password. Your PIN is never stored in plain text or browser storage.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {!isEnabled ? (
                    <Button
                      type="button"
                      leftIcon={<KeyRound className="w-4 h-4" aria-hidden="true" />}
                      onClick={() => openMode('setup')}
                    >
                      Enable Quick PIN
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
                        onClick={() => openMode('change')}
                      >
                        Change PIN
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => openMode('reset')}
                      >
                        Forgot PIN? Reset
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                        onClick={() => openMode('disable')}
                      >
                        Disable Quick PIN
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}

            {(mode === 'setup' || mode === 'change' || mode === 'reset') && (
              <motion.form
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleSavePin}
                className="rounded-[16px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 sm:p-5 space-y-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))]">
                    {mode === 'setup'
                      ? 'Create your 6-digit Quick PIN'
                      : mode === 'reset'
                        ? 'Reset your Quick PIN'
                        : 'Change your 6-digit Quick PIN'}
                  </h3>
                  <p className="text-xs text-[rgb(var(--text-secondary))] mt-0.5">
                    {isGuest
                      ? 'Choose and confirm a 6-digit PIN for this guest session.'
                      : 'Enter a 6-digit PIN, confirm it, and verify your account password to save.'}
                  </p>
                </div>

                <PinCodeInput
                  idPrefix="quick-pin-new"
                  label={mode === 'setup' ? 'Create 6-Digit PIN' : 'New 6-Digit PIN'}
                  value={newPin}
                  onChange={(next) => {
                    setNewPin(next)
                    if (error) setError(null)
                  }}
                  disabled={busy}
                  autoFocus
                />

                <PinCodeInput
                  idPrefix="quick-pin-confirm"
                  label="Confirm 6-Digit PIN"
                  value={confirmPin}
                  onChange={(next) => {
                    setConfirmPin(next)
                    if (error) setError(null)
                  }}
                  disabled={busy}
                  error={
                    confirmPin.length === 6 && newPin.length === 6 && confirmPin !== newPin
                      ? 'PIN entries do not match.'
                      : null
                  }
                />

                {!isGuest && (
                  <Input
                    label="Verify Account Password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="current-password"
                    value={verifyPassword}
                    onChange={(e) => setVerifyPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
                    hint="Strong authentication is required before enabling or changing Quick PIN."
                  />
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button
                    type="submit"
                    isLoading={busy}
                    disabled={
                      newPin.length !== 6 ||
                      confirmPin.length !== 6 ||
                      (!isGuest && verifyPassword.length < 8)
                    }
                  >
                    {mode === 'setup'
                      ? 'Enable Quick PIN'
                      : mode === 'reset'
                        ? 'Reset & Unlock Quick PIN'
                        : 'Save New PIN'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => openMode('idle')}
                  >
                    Cancel
                  </Button>
                </div>
              </motion.form>
            )}

            {mode === 'disable' && (
              <motion.form
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleDisablePin}
                className="rounded-[16px] border border-danger-500/25 bg-danger-500/5 p-4 sm:p-5 space-y-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[rgb(var(--text-primary))]">
                    Disable 6-Digit Quick PIN
                  </h3>
                  <p className="text-xs text-[rgb(var(--text-secondary))] mt-0.5">
                    Your PIN hash will be permanently deleted from the server.
                  </p>
                </div>

                {!isGuest && (
                  <Input
                    label="Verify Account Password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="current-password"
                    value={verifyPassword}
                    onChange={(e) => setVerifyPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
                  />
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="submit"
                    isLoading={busy}
                    disabled={!isGuest && verifyPassword.length < 8}
                  >
                    Confirm &amp; Disable PIN
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => openMode('idle')}
                  >
                    Cancel
                  </Button>
                </div>
              </motion.form>
            )}
          </div>
        )}

        <p className="text-[11px] text-[rgb(var(--text-secondary))] flex items-center gap-1.5 pt-1 border-t border-black/[0.06] dark:border-white/[0.08]">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          Never use your bank, ATM, or UPI PIN as your SmartCard AI Quick PIN.
        </p>
      </Card>
    </section>
  )
}
