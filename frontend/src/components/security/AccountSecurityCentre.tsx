'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Fingerprint,
  KeyRound,
  Laptop,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { QuickPinManager } from './QuickPinManager'
import { QrCodeSvg } from './QrCodeSvg'
import { PinCodeInput } from './PinCodeInput'
import {
  type ActiveSessionItem,
  type PasskeyItem,
  type SecurityOverview,
  changePassword,
  deletePasskey,
  disableTotp,
  enableTotp,
  generateRecoveryCodes,
  getSecurityOverview,
  listPasskeys,
  listSessions,
  requestPhoneLink,
  revokeOtherSessions,
  revokeSession,
  setupTotp,
  unlinkPhone,
  upgradeGuestAccount,
  verifyPhoneLink,
} from '@/lib/api/authMethods'
import { addPasskey } from '@/lib/api/passkeys'
import { getStoredToken, setStoredTokens } from '@/lib/api/client'
import { useAuthStore } from '@/lib/stores/authStore'

function StatusPill({
  label,
  tone,
}: {
  label: string
  tone: 'green' | 'amber' | 'neutral' | 'red'
}) {
  const styles =
    tone === 'green'
      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      : tone === 'amber'
        ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30'
        : tone === 'red'
          ? 'bg-danger-500/12 text-danger-700 dark:text-red-300 border-danger-500/30'
          : 'bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))]'
  const dot =
    tone === 'green'
      ? 'bg-emerald-500'
      : tone === 'amber'
        ? 'bg-amber-500'
        : tone === 'red'
          ? 'bg-danger-500'
          : 'bg-zinc-400'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold hairline-border ${styles}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  )
}

function formatUnix(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
      new Date(ts * 1000),
    )
  } catch {
    return ''
  }
}

export function AccountSecurityCentre() {
  const { user, isAuthenticated, initialize } = useAuthStore()
  const hasSession = Boolean(isAuthenticated && user && getStoredToken())

  const [overview, setOverview] = useState<SecurityOverview | null>(null)
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([])
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([])
  const [loading, setLoading] = useState(false)
  const [bannerError, setBannerError] = useState<string | null>(null)
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null)

  // TOTP enrollment state
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauth_uri: string } | null>(null)
  const [totpVerifyCode, setTotpVerifyCode] = useState('')
  const [totpDisableCode, setTotpDisableCode] = useState('')
  const [totpBusy, setTotpBusy] = useState(false)

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  // Guest upgrade state
  const [upgradeName, setUpgradeName] = useState('')
  const [upgradeEmail, setUpgradeEmail] = useState('')
  const [upgradePassword, setUpgradePassword] = useState('')
  const [upgradePin, setUpgradePin] = useState('')
  const [upgradeBusy, setUpgradeBusy] = useState(false)

  // Mobile number & SMS verification state
  const [phoneInput, setPhoneInput] = useState('')
  const [phoneChallengeId, setPhoneChallengeId] = useState<string | null>(null)
  const [phoneOtpCode, setPhoneOtpCode] = useState('')
  const [phoneDevCode, setPhoneDevCode] = useState<string | null>(null)
  const [phoneBusy, setPhoneBusy] = useState(false)

  // Passkey enrollment state
  const [passkeyPassword, setPasskeyPassword] = useState('')
  const [passkeyBusy, setPasskeyBusy] = useState(false)

  // Recovery codes state
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null)
  const [recoveryBusy, setRecoveryBusy] = useState(false)

  // Sessions state
  const [sessionBusy, setSessionBusy] = useState(false)

  const refreshAll = useCallback(async () => {
    if (!getStoredToken()) {
      setOverview(null)
      setSessions([])
      setPasskeys([])
      return
    }
    setLoading(true)
    try {
      const [ov, sessRes, pkRes] = await Promise.all([
        getSecurityOverview(),
        listSessions().catch(() => ({ items: [] })),
        listPasskeys().catch(() => ({ items: [] })),
      ])
      setOverview(ov)
      setSessions(sessRes.items || [])
      setPasskeys(pkRes.items || [])
      if (ov.phone_sms.phone && !phoneInput) {
        setPhoneInput(ov.phone_sms.phone)
      }
    } catch {
      // Keep graceful UI state if backend is temporarily unreachable
    } finally {
      setLoading(false)
    }
  }, [phoneInput])

  useEffect(() => {
    if (hasSession) {
      void refreshAll()
    }
  }, [hasSession, refreshAll, user])

  const isGuest = Boolean(overview?.is_guest || user?.email?.endsWith('@guest.smartcard.ai'))
  const isStrongLocked = Boolean(overview?.requires_strong_auth)

  const showSuccess = (msg: string) => {
    setBannerError(null)
    setBannerSuccess(msg)
  }

  const showError = (err: unknown, fallback: string) => {
    setBannerSuccess(null)
    setBannerError(err instanceof Error ? err.message : fallback)
  }

  const handleStartTotp = async () => {
    setTotpBusy(true)
    setBannerError(null)
    try {
      const res = await setupTotp()
      setTotpSetup(res)
      setTotpVerifyCode('')
    } catch (err) {
      showError(err, 'Unable to start authenticator setup.')
    } finally {
      setTotpBusy(false)
    }
  }

  const handleEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault()
    setTotpBusy(true)
    try {
      await enableTotp(totpVerifyCode.trim())
      setTotpSetup(null)
      setTotpVerifyCode('')
      showSuccess('Authenticator 2FA is now enabled and enforced on all logins.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Invalid authenticator code.')
    } finally {
      setTotpBusy(false)
    }
  }

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault()
    setTotpBusy(true)
    try {
      await disableTotp(totpDisableCode.trim())
      setTotpDisableCode('')
      showSuccess('Authenticator 2FA has been disabled.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to disable authenticator 2FA.')
    } finally {
      setTotpBusy(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmNewPassword) {
      setBannerError('New password and confirmation do not match.')
      return
    }
    setPwBusy(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      showSuccess('Password updated and all other active sessions have been signed out.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to change password.')
    } finally {
      setPwBusy(false)
    }
  }

  const handleUpgradeGuest = async (e: React.FormEvent) => {
    e.preventDefault()
    setUpgradeBusy(true)
    try {
      const tokens = await upgradeGuestAccount({
        email: upgradeEmail.trim(),
        password: upgradePassword,
        full_name: upgradeName.trim(),
        ...(upgradePin.length === 6 ? { quick_pin: upgradePin } : {}),
        consent_data_processing: true,
      })
      setStoredTokens(tokens.access_token, tokens.refresh_token)
      await initialize()
      setUpgradeName('')
      setUpgradeEmail('')
      setUpgradePassword('')
      setUpgradePin('')
      showSuccess('Guest session upgraded to a permanent SmartCard AI account.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to upgrade guest account.')
    } finally {
      setUpgradeBusy(false)
    }
  }

  const handleRequestPhoneLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setPhoneBusy(true)
    try {
      const res = await requestPhoneLink(phoneInput.trim())
      setPhoneChallengeId(res.challenge_id)
      setPhoneDevCode(res.dev_code || null)
      setPhoneOtpCode('')
      showSuccess(
        res.dev_code
          ? `SMS verification code generated (dev preview: ${res.dev_code}).`
          : `6-digit verification SMS sent to ${res.phone}.`,
      )
    } catch (err) {
      showError(err, 'Unable to send mobile verification code.')
    } finally {
      setPhoneBusy(false)
    }
  }

  const handleVerifyPhoneLink = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!phoneChallengeId) return
    setPhoneBusy(true)
    try {
      await verifyPhoneLink(phoneChallengeId, phoneOtpCode.trim())
      setPhoneChallengeId(null)
      setPhoneOtpCode('')
      setPhoneDevCode(null)
      showSuccess('Mobile number verified and linked for SMS sign-in.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to verify SMS code.')
    } finally {
      setPhoneBusy(false)
    }
  }

  const handleUnlinkPhone = async () => {
    setPhoneBusy(true)
    try {
      await unlinkPhone()
      setPhoneInput('')
      setPhoneChallengeId(null)
      showSuccess('Mobile number removed from your account.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to remove mobile number.')
    } finally {
      setPhoneBusy(false)
    }
  }

  const handleAddPasskey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.isSecureContext || !window.PublicKeyCredential) {
      setBannerError('Passkeys require a WebAuthn-compatible browser on HTTPS.')
      return
    }
    setPasskeyBusy(true)
    try {
      await addPasskey(passkeyPassword)
      setPasskeyPassword('')
      showSuccess('Passkey registered on this device.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to register passkey.')
    } finally {
      setPasskeyBusy(false)
    }
  }

  const handleDeletePasskey = async (id: string) => {
    setPasskeyBusy(true)
    try {
      await deletePasskey(id)
      showSuccess('Passkey removed from your account.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to delete passkey.')
    } finally {
      setPasskeyBusy(false)
    }
  }

  const handleGenerateRecovery = async () => {
    setRecoveryBusy(true)
    try {
      const res = await generateRecoveryCodes()
      setGeneratedCodes(res.codes)
      showSuccess('10 fresh backup recovery codes generated. Save them offline now — they are only shown once.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to generate recovery codes.')
    } finally {
      setRecoveryBusy(false)
    }
  }

  const handleRevokeSession = async (id: string) => {
    setSessionBusy(true)
    try {
      await revokeSession(id)
      showSuccess('Session revoked.')
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to revoke session.')
    } finally {
      setSessionBusy(false)
    }
  }

  const handleRevokeOthers = async () => {
    setSessionBusy(true)
    try {
      const res = await revokeOtherSessions()
      showSuccess(`Signed out ${res.revoked_count} other active session(s).`)
      await refreshAll()
    } catch (err) {
      showError(err, 'Unable to revoke other sessions.')
    } finally {
      setSessionBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Security Centre Summary Header */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
              Settings · Account &amp; Security Centre
            </p>
            <h2 className="text-headline flex items-center gap-2 mt-0.5">
              <ShieldCheck className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
              Authentication &amp; Device Security
            </h2>
            <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
              Every authentication method reflects live server configuration and security posture.
            </p>
          </div>
          {hasSession && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              isLoading={loading}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
              onClick={() => void refreshAll()}
            >
              Refresh Status
            </Button>
          )}
        </div>

        {bannerError && (
          <div
            role="alert"
            className="rounded-[12px] border border-danger-500/30 bg-danger-500/10 p-3 text-xs text-danger-700 dark:text-red-300 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{bannerError}</span>
          </div>
        )}
        {bannerSuccess && (
          <div
            role="status"
            className="rounded-[12px] border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{bannerSuccess}</span>
          </div>
        )}

        {hasSession && overview && (
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Quick PIN</span>
              <StatusPill
                label={overview.quick_pin.is_locked ? 'Locked' : overview.quick_pin.enabled ? 'Active' : 'Off'}
                tone={overview.quick_pin.is_locked ? 'red' : overview.quick_pin.enabled ? 'green' : 'neutral'}
              />
            </div>
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Authenticator 2FA</span>
              <StatusPill
                label={overview.totp.enabled ? 'Enforced' : 'Off'}
                tone={overview.totp.enabled ? 'green' : 'neutral'}
              />
            </div>
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Passkeys</span>
              <StatusPill
                label={overview.passkeys.count > 0 ? `${overview.passkeys.count} device(s)` : 'None'}
                tone={overview.passkeys.count > 0 ? 'green' : 'neutral'}
              />
            </div>
            <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 flex items-center justify-between gap-2">
              <span className="text-xs font-medium">Mobile SMS</span>
              <StatusPill
                label={
                  overview.phone_sms.verified
                    ? 'Verified'
                    : overview.phone_sms.provider_configured
                      ? 'Unlinked'
                      : 'Provider Unconfigured'
                }
                tone={
                  overview.phone_sms.verified
                    ? 'green'
                    : overview.phone_sms.provider_configured
                      ? 'neutral'
                      : 'amber'
                }
              />
            </div>
          </div>
        )}
      </Card>

      {/* 1. Quick PIN (Works for Registered AND Guest accounts) */}
      <QuickPinManager onStatusChange={() => void refreshAll()} />

      {!hasSession ? (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold">Sign in to manage 2FA, Passkeys, Mobile SMS &amp; Sessions</h3>
            <p className="text-xs text-[rgb(var(--text-secondary))]">
              Authenticate to enroll Authenticator QR codes, manage passkeys, generate recovery codes, and inspect active devices.
            </p>
          </div>
          <Link href="/auth?next=settings-pin">
            <Button type="button" leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}>
              Go to Sign In
            </Button>
          </Link>
        </Card>
      ) : (
        <>
          {/* 2. Guest Account Upgrade OR Password Management */}
          {isGuest ? (
            <Card className="space-y-4">
              <div>
                <h3 className="text-headline flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                  Upgrade Guest Session to Permanent Account
                </h3>
                <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
                  Keep your cards and calculations while unlocking Authenticator 2FA, Passkeys, Mobile SMS, and Backup Recovery Codes.
                </p>
              </div>
              <form onSubmit={handleUpgradeGuest} className="space-y-3.5">
                <div className="grid sm:grid-cols-2 gap-3">
                  <Input
                    label="Full Name"
                    required
                    value={upgradeName}
                    onChange={(e) => setUpgradeName(e.target.value)}
                    placeholder="Akshith Indla"
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    required
                    value={upgradeEmail}
                    onChange={(e) => setUpgradeEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <Input
                  label="Create Account Password"
                  type="password"
                  required
                  minLength={8}
                  value={upgradePassword}
                  onChange={(e) => setUpgradePassword(e.target.value)}
                  hint="Minimum 8 characters."
                />
                <PinCodeInput
                  idPrefix="guest-upgrade-pin"
                  label="Optional 6-Digit Quick PIN"
                  value={upgradePin}
                  onChange={setUpgradePin}
                  disabled={upgradeBusy}
                  hint="Leave blank to keep your current PIN or set a fresh 6-digit PIN now."
                />
                <Button type="submit" isLoading={upgradeBusy}>
                  Upgrade Account &amp; Unlock Full Security
                </Button>
              </form>
            </Card>
          ) : (
            <>
              {/* 3. Authenticator App (TOTP 2FA) */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-headline flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                      Authenticator App (TOTP 2FA)
                    </h3>
                    <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
                      Scan a private QR code with Google Authenticator, Microsoft Authenticator, or Apple Passwords. Enforced on password, Quick PIN, email, and SMS logins.
                    </p>
                  </div>
                  <StatusPill
                    label={overview?.totp.enabled ? 'Enabled & Enforced' : 'Not Configured'}
                    tone={overview?.totp.enabled ? 'green' : 'neutral'}
                  />
                </div>

                {isStrongLocked && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    Sign in with your password or passkey to enroll or disable Authenticator 2FA.
                  </p>
                )}

                {!overview?.totp.enabled && !totpSetup && (
                  <Button
                    type="button"
                    isLoading={totpBusy}
                    disabled={isStrongLocked}
                    leftIcon={<QrCode className="w-4 h-4" aria-hidden="true" />}
                    onClick={() => void handleStartTotp()}
                  >
                    Set Up Authenticator QR Code
                  </Button>
                )}

                {totpSetup && (
                  <form onSubmit={handleEnableTotp} className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-4 items-start">
                      <QrCodeSvg value={totpSetup.otpauth_uri} size={176} />
                      <div className="space-y-2.5 min-w-0 flex-1">
                        <p className="text-sm font-semibold">1. Scan QR Code in Your Authenticator App</p>
                        <p className="text-xs text-[rgb(var(--text-secondary))]">
                          Generated 100% locally in your browser — your secret is encrypted at rest on the server and never sent to any third-party QR service.
                        </p>
                        <div className="rounded-lg hairline-border bg-[rgb(var(--bg-surface))] px-3 py-2 flex items-center justify-between gap-2">
                          <code className="text-xs font-mono break-all">{totpSetup.secret}</code>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            leftIcon={<Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                            onClick={() => {
                              void navigator.clipboard?.writeText(totpSetup.secret)
                              showSuccess('Manual TOTP key copied to clipboard.')
                            }}
                          >
                            Copy
                          </Button>
                        </div>
                        <Input
                          label="2. Enter 6-Digit Code to Activate 2FA"
                          inputMode="numeric"
                          required
                          minLength={6}
                          maxLength={6}
                          value={totpVerifyCode}
                          onChange={(e) => setTotpVerifyCode(e.target.value)}
                          placeholder="123456"
                        />
                        <div className="flex flex-wrap gap-2">
                          <Button type="submit" isLoading={totpBusy} disabled={totpVerifyCode.trim().length < 6}>
                            Verify &amp; Enable 2FA
                          </Button>
                          <Button type="button" variant="outline" onClick={() => setTotpSetup(null)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </div>
                  </form>
                )}

                {overview?.totp.enabled && (
                  <form onSubmit={handleDisableTotp} className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 space-y-3">
                    <p className="text-xs text-[rgb(var(--text-secondary))]">
                      To disable two-factor authentication, enter a live 6-digit code from your authenticator app.
                    </p>
                    <div className="flex flex-wrap items-end gap-2.5">
                      <div className="flex-1 min-w-[200px]">
                        <Input
                          label="Current 6-Digit Authenticator Code"
                          inputMode="numeric"
                          required
                          minLength={6}
                          maxLength={6}
                          value={totpDisableCode}
                          onChange={(e) => setTotpDisableCode(e.target.value)}
                          placeholder="000000"
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="outline"
                        isLoading={totpBusy}
                        disabled={isStrongLocked || totpDisableCode.trim().length < 6}
                      >
                        Disable 2FA
                      </Button>
                    </div>
                  </form>
                )}
              </Card>

              {/* 4. Mobile Number & SMS OTP */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-headline flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                      Mobile Number &amp; SMS OTP
                    </h3>
                    <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
                      Link and verify a mobile number for SMS one-time sign-in codes.
                    </p>
                  </div>
                  <StatusPill
                    label={
                      overview?.phone_sms.verified
                        ? 'Verified'
                        : overview?.phone_sms.provider_configured
                          ? `Ready (${overview.phone_sms.provider_name})`
                          : 'SMS Provider Unconfigured'
                    }
                    tone={
                      overview?.phone_sms.verified
                        ? 'green'
                        : overview?.phone_sms.provider_configured
                          ? 'neutral'
                          : 'amber'
                    }
                  />
                </div>

                {!overview?.phone_sms.provider_configured && (
                  <div className="rounded-[12px] border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                    Live SMS delivery requires <code className="font-mono">TWILIO_ACCOUNT_SID</code>,{' '}
                    <code className="font-mono">TWILIO_AUTH_TOKEN</code>, and{' '}
                    <code className="font-mono">TWILIO_FROM_NUMBER</code> in Railway. SmartCard AI never simulates SMS delivery in production.
                  </div>
                )}

                {overview?.phone_sms.verified ? (
                  <div className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">{overview.phone_sms.phone}</p>
                      <p className="text-xs text-[rgb(var(--text-secondary))]">Verified mobile number linked to this account.</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      isLoading={phoneBusy}
                      disabled={isStrongLocked}
                      leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      onClick={() => void handleUnlinkPhone()}
                    >
                      Unlink Number
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <form onSubmit={handleRequestPhoneLink} className="flex flex-wrap items-end gap-2.5">
                      <div className="flex-1 min-w-[220px]">
                        <Input
                          label="Mobile Number (International Format)"
                          placeholder="+919876543210"
                          required
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          disabled={!overview?.phone_sms.sms_login_available || isStrongLocked}
                        />
                      </div>
                      <Button
                        type="submit"
                        isLoading={phoneBusy}
                        disabled={!overview?.phone_sms.sms_login_available || isStrongLocked || phoneInput.trim().length < 10}
                      >
                        Send Verification SMS
                      </Button>
                    </form>

                    {phoneChallengeId && (
                      <form onSubmit={handleVerifyPhoneLink} className="rounded-[14px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-4 space-y-3">
                        {phoneDevCode && (
                          <p className="text-xs text-primary-700 dark:text-primary-300">
                            Non-production dev preview code: <strong className="font-mono">{phoneDevCode}</strong>
                          </p>
                        )}
                        <div className="flex flex-wrap items-end gap-2.5">
                          <div className="flex-1 min-w-[180px]">
                            <Input
                              label="6-Digit SMS Verification Code"
                              inputMode="numeric"
                              required
                              minLength={6}
                              maxLength={6}
                              value={phoneOtpCode}
                              onChange={(e) => setPhoneOtpCode(e.target.value)}
                            />
                          </div>
                          <Button type="submit" isLoading={phoneBusy} disabled={phoneOtpCode.trim().length !== 6}>
                            Verify Number
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </Card>

              {/* 5. Password Management */}
              <Card className="space-y-4">
                <div>
                  <h3 className="text-headline flex items-center gap-2">
                    <Lock className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                    Change Account Password
                  </h3>
                  <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
                    Updating your password automatically revokes all other active device sessions.
                  </p>
                </div>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <Input
                      label="Current Password"
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      disabled={isStrongLocked}
                    />
                    <Input
                      label="New Password"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={isStrongLocked}
                    />
                    <Input
                      label="Confirm New Password"
                      type="password"
                      required
                      minLength={8}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      disabled={isStrongLocked}
                    />
                  </div>
                  <Button
                    type="submit"
                    isLoading={pwBusy}
                    disabled={isStrongLocked || !currentPassword || newPassword.length < 8}
                  >
                    Update Password
                  </Button>
                </form>
              </Card>

              {/* 6. Passkeys (WebAuthn) */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-headline flex items-center gap-2">
                      <Fingerprint className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                      Passkeys (Face ID, Touch ID &amp; Hardware Keys)
                    </h3>
                    <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
                      Phishing-resistant FIDO2/WebAuthn sign-in bound to your device authenticator.
                    </p>
                  </div>
                  <StatusPill
                    label={passkeys.length > 0 ? `${passkeys.length} Registered` : 'None Registered'}
                    tone={passkeys.length > 0 ? 'green' : 'neutral'}
                  />
                </div>

                {passkeys.length > 0 && (
                  <div className="space-y-2">
                    {passkeys.map((pk) => (
                      <div
                        key={pk.id}
                        className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{pk.rp_id}</p>
                          <p className="text-[11px] text-[rgb(var(--text-tertiary))] font-mono truncate">
                            ID: {pk.id.slice(0, 18)}… · Sign count: {pk.sign_count}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={passkeyBusy || isStrongLocked}
                          onClick={() => void handleDeletePasskey(pk.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddPasskey} className="flex flex-wrap items-end gap-2.5">
                  <div className="flex-1 min-w-[220px]">
                    <Input
                      label="Confirm Password to Register This Device"
                      type="password"
                      required
                      minLength={8}
                      value={passkeyPassword}
                      onChange={(e) => setPasskeyPassword(e.target.value)}
                      disabled={isStrongLocked}
                    />
                  </div>
                  <Button
                    type="submit"
                    isLoading={passkeyBusy}
                    disabled={isStrongLocked || passkeyPassword.length < 8}
                    leftIcon={<Fingerprint className="w-4 h-4" aria-hidden="true" />}
                  >
                    Register Passkey
                  </Button>
                </form>
              </Card>

              {/* 7. Backup Recovery Codes */}
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-headline flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                      2FA Backup Recovery Codes
                    </h3>
                    <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
                      Single-use emergency codes stored as SHA-256 hashes if you lose access to your authenticator device.
                    </p>
                  </div>
                  <StatusPill
                    label={`${overview?.recovery_codes.remaining ?? 0} Remaining`}
                    tone={(overview?.recovery_codes.remaining ?? 0) > 0 ? 'green' : 'neutral'}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    isLoading={recoveryBusy}
                    disabled={isStrongLocked}
                    leftIcon={<KeyRound className="w-4 h-4" aria-hidden="true" />}
                    onClick={() => void handleGenerateRecovery()}
                  >
                    {(overview?.recovery_codes.remaining ?? 0) > 0 ? 'Regenerate 10 New Codes' : 'Generate 10 Recovery Codes'}
                  </Button>
                </div>

                {generatedCodes && (
                  <div className="rounded-[14px] border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                        Save these codes offline now — they will not be shown again:
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        leftIcon={<Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                        onClick={() => {
                          void navigator.clipboard?.writeText(generatedCodes.join('\n'))
                          showSuccess('Recovery codes copied to clipboard.')
                        }}
                      >
                        Copy All
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {generatedCodes.map((c) => (
                        <code
                          key={c}
                          className="rounded-lg bg-[rgb(var(--bg-surface))] px-2.5 py-1.5 text-center text-xs font-mono font-semibold hairline-border"
                        >
                          {c}
                        </code>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              {/* 8. Email Auth & Social OAuth Provider Status */}
              <Card className="space-y-3">
                <h3 className="text-headline flex items-center gap-2">
                  <Mail className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                  Email Authentication &amp; Social OAuth Providers
                </h3>
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Email OTP &amp; Magic Links</span>
                      <StatusPill
                        label={overview?.email_auth.provider_configured ? 'Resend Live' : 'Unconfigured'}
                        tone={overview?.email_auth.provider_configured ? 'green' : 'amber'}
                      />
                    </div>
                    <p className="text-[11px] text-[rgb(var(--text-tertiary))]">
                      {overview?.email_auth.provider_configured
                        ? 'Transactional email delivery is active.'
                        : 'Requires RESEND_API_KEY in Railway.'}
                    </p>
                  </div>
                  <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Google OAuth</span>
                      <StatusPill
                        label={overview?.oauth.google_configured ? 'Configured' : 'Unconfigured'}
                        tone={overview?.oauth.google_configured ? 'green' : 'amber'}
                      />
                    </div>
                    <p className="text-[11px] text-[rgb(var(--text-tertiary))]">
                      {overview?.oauth.google_configured
                        ? 'PKCE S256 Google OIDC enabled.'
                        : 'Requires GOOGLE_CLIENT_ID & SECRET.'}
                    </p>
                  </div>
                  <div className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">GitHub OAuth</span>
                      <StatusPill
                        label={overview?.oauth.github_configured ? 'Configured' : 'Unconfigured'}
                        tone={overview?.oauth.github_configured ? 'green' : 'amber'}
                      />
                    </div>
                    <p className="text-[11px] text-[rgb(var(--text-tertiary))]">
                      {overview?.oauth.github_configured
                        ? 'GitHub OAuth enabled.'
                        : 'Requires GITHUB_CLIENT_ID & SECRET.'}
                    </p>
                  </div>
                </div>
              </Card>
            </>
          )}

          {/* 9. Active Sessions & Devices */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-headline flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                  Active Sessions &amp; Devices
                </h3>
                <p className="text-footnote text-[rgb(var(--text-secondary))] mt-0.5">
                  Revoking a session immediately invalidates both its access and refresh tokens on the server.
                </p>
              </div>
              {!isGuest && sessions.length > 1 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={sessionBusy}
                  disabled={isStrongLocked}
                  onClick={() => void handleRevokeOthers()}
                >
                  Sign Out Other Devices
                </Button>
              )}
            </div>

            {sessions.length === 0 ? (
              <p className="text-xs text-[rgb(var(--text-secondary))]">No active server-tracked sessions found.</p>
            ) : (
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-[12px] hairline-border bg-[rgb(var(--bg-surface-sub))] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold capitalize">{s.auth_method.replace(/_/g, ' ')}</span>
                        {s.is_current && <StatusPill label="Current Device" tone="green" />}
                      </div>
                      <p className="text-[11px] text-[rgb(var(--text-tertiary))] truncate max-w-md">
                        {s.ip_address || 'IP unavailable'} · Started {formatUnix(s.created_at)}
                        {s.user_agent ? ` · ${s.user_agent}` : ''}
                      </p>
                    </div>
                    {!s.is_current && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={sessionBusy || isStrongLocked}
                        onClick={() => void handleRevokeSession(s.id)}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
