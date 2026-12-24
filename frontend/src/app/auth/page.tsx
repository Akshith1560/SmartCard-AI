'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Compass,
  Fingerprint,
  Hash,
  KeyRound,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User as UserIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PinCodeInput } from '@/components/security/PinCodeInput'
import { isDemoModeEnabled, useAuthStore } from '@/lib/stores/authStore'
import { addPasskey, signInWithPasskey } from '@/lib/api/passkeys'
import {
  type AuthCapabilities,
  activateQuickPin,
  completeOAuthCallback,
  confirmPasswordResetOtp,
  createGuestSession,
  getAuthCapabilities,
  getQuickPinStatus,
  loginWithPassword,
  loginWithQuickPin,
  loginWithRecoveryCode,
  loginWithTotp,
  requestEmailOtp,
  requestMagicLink,
  requestPasswordResetOtp,
  requestSmsOtp,
  setupQuickPin,
  startOAuth,
  verifyEmailOtp,
  verifyMagicLink,
  verifySmsOtp,
} from '@/lib/api/authMethods'
import { setStoredTokens } from '@/lib/api/client'

type LoginMethod = 'password' | 'pin' | 'totp' | 'recovery' | 'sms' | 'otp' | 'magic'

export default function AuthPage() {
  const router = useRouter()
  const { register, enterDemoMode, isLoading, error } = useAuthStore()
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('password')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [pinMode, setPinMode] = useState<'unlock' | 'activate'>('unlock')
  const [activatePinConfirm, setActivatePinConfirm] = useState('')
  const [activateFullName, setActivateFullName] = useState('')
  const [registerQuickPin, setRegisterQuickPin] = useState('')

  // Inline 2FA challenge when backend enforces TOTP on Password / PIN / OTP / SMS login
  const [mfaRequired, setMfaRequired] = useState(false)
  const [mfaTotpCode, setMfaTotpCode] = useState('')

  // SMS OTP login state
  const [phone, setPhone] = useState('')
  const [smsChallengeId, setSmsChallengeId] = useState<string | null>(null)
  const [smsCode, setSmsCode] = useState('')

  // Email OTP state
  const [otpCode, setOtpCode] = useState('')
  const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null)

  // TOTP & Recovery state
  const [totpCode, setTotpCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')

  // Forgot password recovery state
  const [showPasswordReset, setShowPasswordReset] = useState(false)
  const [resetChallengeId, setResetChallengeId] = useState<string | null>(null)
  const [resetCode, setResetCode] = useState('')
  const [resetNewPassword, setResetNewPassword] = useState('')

  const [fullName, setFullName] = useState('')
  const [dob, setDob] = useState('')
  const [consentData, setConsentData] = useState(true)
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [methodBusy, setMethodBusy] = useState(false)
  const [caps, setCaps] = useState<AuthCapabilities>({
    passkeys_enabled: true,
    totp_enabled: true,
    email_auth_enabled: false,
    sms_otp_enabled: false,
    password_reset_enabled: false,
    google_oauth_enabled: false,
    github_oauth_enabled: false,
    recovery_codes_enabled: true,
    quick_pin_enabled: true,
    api_keys_enabled: true,
    guest_mode_enabled: true,
  })
  const [infoMessage, setInfoMessage] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [showPostLoginPinPrompt, setShowPostLoginPinPrompt] = useState(false)
  const [setupPin, setSetupPin] = useState('')
  const [setupPinConfirm, setSetupPinConfirm] = useState('')
  const [pinSetupBusy, setPinSetupBusy] = useState(false)

  const passwordStrength =
    password.length >= 12 ? 'Strong' : password.length >= 8 ? 'Moderate' : 'Weak'

  const finishSignIn = useCallback(() => {
    const nextParam = new URLSearchParams(window.location.search).get('next')
    if (nextParam === 'wallet') {
      router.push('/wallet/add')
      return
    }
    if (nextParam === 'settings-pin') {
      router.push('/settings#security-quick-pin')
      return
    }
    router.push('/dashboard')
  }, [router])

  const completeTokenSignIn = useCallback(async (tokens: { access_token: string; refresh_token: string }) => {
    setStoredTokens(tokens.access_token, tokens.refresh_token)
    await useAuthStore.getState().initialize()
    if (!useAuthStore.getState().isAuthenticated) throw new Error('Unable to verify your session.')
    finishSignIn()
  }, [finishSignIn])

  const isMfaError = (err: unknown): boolean =>
    err instanceof Error && /two-factor authentication code required/i.test(err.message)

  useEffect(() => {
    let active = true
    getAuthCapabilities()
      .then((res) => {
        if (active) setCaps(res)
      })
      .catch(() => {
        // Keep safe defaults
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const magicToken = params.get('magic_token')
    const oauthProvider = params.get('oauth_provider')
    const oauthCode = params.get('code')
    const oauthState = params.get('state')

    let active = true
    if (magicToken) {
      setMethodBusy(true)
      verifyMagicLink(magicToken)
        .then(async (tokens) => {
          if (!active) return
          await completeTokenSignIn(tokens)
        })
        .catch((err) => {
          if (active) setLocalError(err instanceof Error ? err.message : 'Magic link is invalid or expired.')
        })
        .finally(() => {
          if (active) setMethodBusy(false)
        })
    } else if ((oauthProvider === 'google' || oauthProvider === 'github') && oauthCode && oauthState) {
      setMethodBusy(true)
      completeOAuthCallback(oauthProvider, oauthCode, oauthState)
        .then(async (tokens) => {
          if (!active) return
          await completeTokenSignIn(tokens)
        })
        .catch((err) => {
          if (active) setLocalError(err instanceof Error ? err.message : 'Social sign-in could not be verified.')
        })
        .finally(() => {
          if (active) setMethodBusy(false)
        })
    }
    return () => {
      active = false
    }
  }, [completeTokenSignIn])

  const handlePasskey = async (enroll = false) => {
    setLocalError(null)
    if (!window.isSecureContext || !window.PublicKeyCredential) {
      setLocalError('Passkeys require a supported browser on the secure website. You can sign in with email and password.')
      return
    }
    setPasskeyBusy(true)
    try {
      if (enroll) {
        if (!email || !password || email.trim().toLowerCase() === 'demo@smartcard.ai') {
          setLocalError('Enter your personal account email and password to add a passkey.')
          return
        }
        const tokens = await loginWithPassword(email, password, mfaTotpCode || undefined)
        setStoredTokens(tokens.access_token, tokens.refresh_token)
        await useAuthStore.getState().initialize()
        await addPasskey(password)
        finishSignIn()
      } else {
        const tokens = await signInWithPasskey()
        await completeTokenSignIn(tokens)
      }
    } catch (err) {
      if (isMfaError(err)) {
        setMfaRequired(true)
        setInfoMessage('Two-factor authentication is enabled on this account. Enter your 6-digit authenticator code to continue.')
        return
      }
      setLocalError(
        err instanceof Error && err.name !== 'NotAllowedError'
          ? err.message
          : 'No passkey was selected. Use one created for this website, or sign in with your password and choose Add a passkey.',
      )
    } finally {
      setPasskeyBusy(false)
    }
  }

  const handleOAuth = async (provider: 'google' | 'github') => {
    setLocalError(null)
    setInfoMessage(null)
    setMethodBusy(true)
    try {
      const { authorize_url } = await startOAuth(provider)
      window.location.href = authorize_url
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : `${provider} sign-in is not configured yet.`)
      setMethodBusy(false)
    }
  }

  const handleGuestExplore = async () => {
    setLocalError(null)
    setInfoMessage(null)
    setMethodBusy(true)
    try {
      const tokens = await createGuestSession()
      await completeTokenSignIn(tokens)
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to start a guest session.')
    } finally {
      setMethodBusy(false)
    }
  }

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    setInfoMessage(null)
    setMethodBusy(true)
    try {
      if (!resetChallengeId) {
        const res = await requestPasswordResetOtp(email)
        setResetChallengeId(res.challenge_id)
        setInfoMessage(
          res.dev_code
            ? `Password reset code generated (dev preview: ${res.dev_code}).`
            : 'If an account matches this email, a 6-digit password reset code has been sent.',
        )
      } else {
        await confirmPasswordResetOtp(resetChallengeId, resetCode.trim(), resetNewPassword)
        setShowPasswordReset(false)
        setResetChallengeId(null)
        setResetCode('')
        setResetNewPassword('')
        setInfoMessage('Password updated successfully. Sign in with your new password.')
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to complete password recovery.')
    } finally {
      setMethodBusy(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    setInfoMessage(null)

    if (tab === 'login') {
      setMethodBusy(true)
      try {
        if (loginMethod === 'password') {
          const tokens = await loginWithPassword(email, password, mfaTotpCode.trim() || undefined)
          setStoredTokens(tokens.access_token, tokens.refresh_token)
          await useAuthStore.getState().initialize()
          if (!useAuthStore.getState().isAuthenticated) throw new Error('Unable to verify your session.')

          const nextParam = new URLSearchParams(window.location.search).get('next')
          const currentUser = useAuthStore.getState().user
          const skipped =
            typeof window !== 'undefined' &&
            window.sessionStorage.getItem('smartcard_skip_pin_prompt') === '1'
          if (
            !skipped &&
            nextParam !== 'wallet' &&
            nextParam !== 'settings-pin' &&
            currentUser &&
            !currentUser.email.endsWith('@guest.smartcard.ai') &&
            currentUser.email !== 'demo@smartcard.ai'
          ) {
            try {
              const pinStatus = await getQuickPinStatus()
              if (!pinStatus.enabled && !pinStatus.requires_strong_auth) {
                setSetupPin('')
                setSetupPinConfirm('')
                setShowPostLoginPinPrompt(true)
                return
              }
            } catch {
              // Proceed straight to dashboard if status check is unavailable
            }
          }
          finishSignIn()
          return
        }

        if (loginMethod === 'pin') {
          if (pinMode === 'activate') {
            if (!/^\d{6}$/.test(pinCode)) {
              setLocalError('Enter a complete 6-digit numeric PIN.')
              return
            }
            if (pinCode !== activatePinConfirm) {
              setLocalError('The two PIN entries do not match. Please confirm your 6-digit PIN.')
              return
            }
            if (!consentData) {
              setLocalError('Data processing consent is required under DPDP guidelines.')
              return
            }
            const tokens = await activateQuickPin({
              email: email.trim(),
              password,
              pin: pinCode,
              ...(activateFullName.trim() ? { full_name: activateFullName.trim() } : {}),
              ...(mfaTotpCode.trim() ? { totp_code: mfaTotpCode.trim() } : {}),
              consent_data_processing: consentData,
            })
            await completeTokenSignIn(tokens)
            return
          }

          const tokens = await loginWithQuickPin(email, pinCode, mfaTotpCode.trim() || undefined)
          await completeTokenSignIn(tokens)
          return
        }

        if (loginMethod === 'sms') {
          if (!smsChallengeId) {
            const res = await requestSmsOtp(phone)
            setSmsChallengeId(res.challenge_id)
            setInfoMessage(
              res.dev_code
                ? `SMS code sent (dev preview: ${res.dev_code}).`
                : 'If this mobile number is verified, a 6-digit SMS code has been sent.',
            )
          } else {
            const tokens = await verifySmsOtp(smsChallengeId, smsCode, mfaTotpCode.trim() || undefined)
            await completeTokenSignIn(tokens)
          }
          return
        }

        if (loginMethod === 'otp') {
          if (!otpChallengeId) {
            const res = await requestEmailOtp(email)
            setOtpChallengeId(res.challenge_id)
            setInfoMessage(
              res.dev_code
                ? `One-time code sent (dev preview: ${res.dev_code}).`
                : 'Check your email for the 6-digit sign-in code.',
            )
          } else {
            const tokens = await verifyEmailOtp(otpChallengeId, otpCode, mfaTotpCode.trim() || undefined)
            await completeTokenSignIn(tokens)
          }
          return
        }

        if (loginMethod === 'magic') {
          const res = await requestMagicLink(email)
          setInfoMessage(
            res.dev_token
              ? `Magic link generated (dev token: ${res.dev_token}).`
              : 'Magic sign-in link sent to your email.',
          )
          return
        }

        if (loginMethod === 'totp') {
          const tokens = await loginWithTotp(email, password, totpCode)
          await completeTokenSignIn(tokens)
          return
        }

        if (loginMethod === 'recovery') {
          const tokens = await loginWithRecoveryCode(email, password, recoveryCode)
          await completeTokenSignIn(tokens)
          return
        }
      } catch (err) {
        if (isMfaError(err)) {
          setMfaRequired(true)
          setInfoMessage('Two-factor authentication is enabled on this account. Enter your 6-digit authenticator code below to continue.')
        } else {
          setLocalError(err instanceof Error ? err.message : 'Unable to complete sign-in.')
        }
      } finally {
        setMethodBusy(false)
      }
    } else {
      if (!consentData) {
        setLocalError('Data processing consent is required under DPDP guidelines.')
        return
      }
      if (registerQuickPin && !/^\d{6}$/.test(registerQuickPin)) {
        setLocalError('Optional Quick PIN must be exactly 6 digits (or leave it blank).')
        return
      }
      const ok = await register({
        email,
        password,
        full_name: fullName,
        date_of_birth: dob || undefined,
        consent_data_processing: consentData,
      })
      if (ok) {
        if (registerQuickPin.length === 6) {
          try {
            await setupQuickPin(registerQuickPin)
          } catch {
            // Account created; user can retry PIN in Settings
          }
        }
        router.push(new URLSearchParams(window.location.search).get('next') === 'wallet' ? '/wallet/add' : '/onboarding')
      }
    }
  }

  const handlePostLoginPinSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    if (!/^\d{6}$/.test(setupPin)) {
      setLocalError('Enter a complete 6-digit numeric PIN.')
      return
    }
    if (setupPin !== setupPinConfirm) {
      setLocalError('PIN entries do not match. Please re-enter to confirm.')
      return
    }
    setPinSetupBusy(true)
    try {
      await setupQuickPin(setupPin)
      setSetupPin('')
      setSetupPinConfirm('')
      setShowPostLoginPinPrompt(false)
      finishSignIn()
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to save Quick PIN right now.')
    } finally {
      setPinSetupBusy(false)
    }
  }

  const handleSkipPinPrompt = () => {
    try {
      window.sessionStorage.setItem('smartcard_skip_pin_prompt', '1')
    } catch {
      // Ignore storage errors
    }
    setSetupPin('')
    setSetupPinConfirm('')
    setShowPostLoginPinPrompt(false)
    finishSignIn()
  }

  const methodOptions: Array<{ value: LoginMethod; label: string }> = [
    { value: 'password', label: 'Password' },
    { value: 'pin', label: 'Quick PIN' },
    { value: 'totp', label: 'TOTP 2FA' },
    { value: 'recovery', label: 'Recovery' },
    ...(caps.sms_otp_enabled ? ([{ value: 'sms', label: 'Mobile SMS' }] as const) : []),
    ...(caps.email_auth_enabled
      ? ([
          { value: 'otp', label: 'Email OTP' },
          { value: 'magic', label: 'Magic Link' },
        ] as const)
      : []),
  ]

  return (
    <div className="relative min-h-screen overflow-x-hidden smart-color-canvas flex flex-col items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(56,189,248,0.16),transparent_50%),radial-gradient(ellipse_at_bottom_right,rgba(99,102,241,0.18),transparent_50%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md min-w-0 space-y-5"
      >
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2.5 focus-ring rounded-xl py-1">
            <div className="w-10 h-10 rounded-[12px] gradient-primary flex items-center justify-center text-white shadow-primary">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">SmartCard AI</h1>
          </Link>
          <p className="text-footnote text-[rgb(var(--text-secondary))]">
            Cryptographically protected sign-in — Passkeys, Enforced 2FA, Quick PIN &amp; zero CVV storage
          </p>
        </div>

        <Card variant="elevated" className="space-y-5 backdrop-blur-xl">
          {showPostLoginPinPrompt ? (
            <form onSubmit={handlePostLoginPinSetup} className="space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                  Optional Fast Unlock
                </p>
                <h2 className="text-lg font-bold text-[rgb(var(--text-primary))] flex items-center gap-2">
                  <Hash className="w-4 h-4 text-primary-600 dark:text-primary-400" aria-hidden="true" />
                  Set up your 6-Digit Quick PIN?
                </h2>
                <p className="text-xs text-[rgb(var(--text-secondary))]">
                  Unlock SmartCard AI faster next time with a personal 6-digit PIN. You can skip now and enable it anytime under Settings → Account &amp; Security.
                </p>
              </div>

              {localError && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-danger-500/30 bg-danger-500/10 p-3 text-xs text-danger-700 dark:text-red-300"
                >
                  {localError}
                </div>
              )}

              <PinCodeInput
                idPrefix="post-login-pin"
                label="Create 6-Digit PIN"
                value={setupPin}
                onChange={setSetupPin}
                disabled={pinSetupBusy}
                autoFocus
              />

              <PinCodeInput
                idPrefix="post-login-pin-confirm"
                label="Confirm 6-Digit PIN"
                value={setupPinConfirm}
                onChange={setSetupPinConfirm}
                disabled={pinSetupBusy}
                error={
                  setupPinConfirm.length === 6 && setupPin.length === 6 && setupPinConfirm !== setupPin
                    ? 'PIN entries do not match.'
                    : null
                }
              />

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Button
                  type="submit"
                  className="w-full"
                  isLoading={pinSetupBusy}
                  disabled={setupPin.length !== 6 || setupPinConfirm.length !== 6}
                >
                  Enable Quick PIN &amp; Continue
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={pinSetupBusy}
                  onClick={handleSkipPinPrompt}
                >
                  Skip for Now
                </Button>
              </div>
            </form>
          ) : showPasswordReset ? (
            <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
                  Account Recovery
                </p>
                <h2 className="text-lg font-bold text-[rgb(var(--text-primary))]">Reset Your Password</h2>
                <p className="text-xs text-[rgb(var(--text-secondary))]">
                  Resetting your password revokes all existing active device sessions.
                </p>
              </div>
              {localError && (
                <div role="alert" className="rounded-[12px] border border-danger-500/30 bg-danger-500/10 p-3 text-xs text-danger-700 dark:text-red-300">
                  {localError}
                </div>
              )}
              {infoMessage && (
                <div role="status" className="rounded-[12px] border border-primary-500/30 bg-primary-500/10 p-3 text-xs text-primary-700 dark:text-primary-200">
                  {infoMessage}
                </div>
              )}
              <Input
                label="Account Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />}
              />
              {resetChallengeId && (
                <>
                  <Input
                    label="6-Digit Reset Code"
                    inputMode="numeric"
                    required
                    minLength={6}
                    maxLength={6}
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                  />
                  <Input
                    label="New Password"
                    type="password"
                    required
                    minLength={8}
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                  />
                </>
              )}
              <div className="flex gap-2">
                <Button type="submit" isLoading={methodBusy} className="w-full">
                  {resetChallengeId ? 'Confirm New Password' : 'Send Reset Code'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowPasswordReset(false)
                    setResetChallengeId(null)
                    setLocalError(null)
                  }}
                >
                  Back
                </Button>
              </div>
            </form>
          ) : (
            <>
              <SegmentedControl
                layoutId="auth-mode"
                className="w-full justify-center"
                value={tab}
                onChange={(next) => {
                  setTab(next)
                  setMfaRequired(false)
                  setLocalError(null)
                  setInfoMessage(null)
                }}
                ariaLabel="Authentication mode"
                options={[
                  { value: 'login', label: 'Sign In' },
                  { value: 'register', label: 'Create Account' },
                ]}
              />

              <AnimatePresence mode="wait">
                {(error || localError) && (
                  <motion.div
                    key="auth-error"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    role="alert"
                    className="rounded-[12px] border border-danger-500/30 bg-danger-500/10 p-3 text-xs text-danger-700 dark:text-red-300"
                  >
                    {localError || error}
                  </motion.div>
                )}
              </AnimatePresence>

              {infoMessage && (
                <div
                  role="status"
                  className="rounded-[12px] border border-primary-500/30 bg-primary-500/10 p-3 text-xs text-primary-700 dark:text-primary-200"
                >
                  {infoMessage}
                </div>
              )}

              {tab === 'login' && (
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Sign-in method">
                  {methodOptions.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => {
                        setLoginMethod(value)
                        setMfaRequired(false)
                        setMfaTotpCode('')
                        setLocalError(null)
                        setInfoMessage(null)
                      }}
                      className={`rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
                        loginMethod === value
                          ? 'bg-primary-600 text-white shadow-sm scale-[1.01]'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] hover:bg-black/[0.07] dark:hover:bg-white/[0.1]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {tab === 'register' && (
                  <>
                    <Input
                      label="Full Name"
                      placeholder="Priya Sharma"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      leftIcon={<UserIcon className="w-4 h-4" aria-hidden="true" />}
                    />
                    <Input
                      label="Date of Birth (Age Eligibility)"
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      hint="Under-18 accounts automatically use safe educational UPI/debit mode."
                    />
                  </>
                )}

                {tab === 'login' && loginMethod === 'pin' && (
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPinMode('unlock')
                        setLocalError(null)
                        setInfoMessage(null)
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        pinMode === 'unlock'
                          ? 'bg-white dark:bg-zinc-900 text-[rgb(var(--text-primary))] shadow-sm'
                          : 'text-[rgb(var(--text-secondary))]'
                      }`}
                    >
                      Unlock with PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPinMode('activate')
                        setLocalError(null)
                        setInfoMessage('Works for BOTH existing registered accounts and brand-new unregistered emails.')
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                        pinMode === 'activate'
                          ? 'bg-white dark:bg-zinc-900 text-primary-600 dark:text-primary-400 shadow-sm'
                          : 'text-[rgb(var(--text-secondary))]'
                      }`}
                    >
                      Activate Quick PIN
                    </button>
                  </div>
                )}

                {!(tab === 'login' && loginMethod === 'sms') && (
                  <Input
                    label="Email Address"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />}
                  />
                )}

                {tab === 'login' && loginMethod === 'sms' && (
                  <>
                    <Input
                      label="Verified Mobile Number"
                      type="tel"
                      placeholder="+919876543210"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      leftIcon={<Smartphone className="w-4 h-4" aria-hidden="true" />}
                    />
                    {smsChallengeId && (
                      <Input
                        label="6-Digit SMS Code"
                        type="text"
                        inputMode="numeric"
                        required
                        minLength={6}
                        maxLength={6}
                        value={smsCode}
                        onChange={(e) => setSmsCode(e.target.value)}
                        leftIcon={<KeyRound className="w-4 h-4" aria-hidden="true" />}
                      />
                    )}
                  </>
                )}

                {(tab === 'register' ||
                  loginMethod === 'password' ||
                  loginMethod === 'totp' ||
                  loginMethod === 'recovery' ||
                  (loginMethod === 'pin' && pinMode === 'activate')) && (
                  <Input
                    label={loginMethod === 'pin' && pinMode === 'activate' ? 'Account Password (existing or new)' : 'Password'}
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
                    hint={
                      tab === 'register' || (loginMethod === 'pin' && pinMode === 'activate')
                        ? `Password strength: ${passwordStrength} (minimum 8 characters)`
                        : undefined
                    }
                  />
                )}

                {tab === 'login' && loginMethod === 'password' && caps.password_reset_enabled && (
                  <div className="flex justify-end -mt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowPasswordReset(true)
                        setLocalError(null)
                        setInfoMessage(null)
                      }}
                      className="text-[11px] font-medium text-primary-600 dark:text-primary-400 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                {tab === 'login' && loginMethod === 'pin' && (
                  <div className="space-y-3">
                    {pinMode === 'activate' && (
                      <Input
                        label="Full Name (only needed if creating a new account)"
                        placeholder="Akshith Indla"
                        value={activateFullName}
                        onChange={(e) => setActivateFullName(e.target.value)}
                        leftIcon={<UserIcon className="w-4 h-4" aria-hidden="true" />}
                      />
                    )}
                    <PinCodeInput
                      idPrefix="auth-quick-pin"
                      label={pinMode === 'activate' ? 'Choose 6-Digit Quick PIN' : '6-Digit Quick PIN'}
                      value={pinCode}
                      onChange={(next) => {
                        setPinCode(next)
                        if (localError) setLocalError(null)
                      }}
                      disabled={methodBusy || isLoading}
                      hint="Protected with bcrypt hashing and automatic 15-minute lockout after 5 failed attempts."
                    />
                    {pinMode === 'activate' && (
                      <PinCodeInput
                        idPrefix="auth-quick-pin-confirm"
                        label="Confirm 6-Digit Quick PIN"
                        value={activatePinConfirm}
                        onChange={setActivatePinConfirm}
                        disabled={methodBusy || isLoading}
                        error={
                          activatePinConfirm.length === 6 && pinCode.length === 6 && activatePinConfirm !== pinCode
                            ? 'PIN entries do not match.'
                            : null
                        }
                      />
                    )}
                    {pinMode === 'unlock' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setPinMode('activate')
                            setPinCode('')
                            setActivatePinConfirm('')
                            setLocalError(null)
                            setInfoMessage(
                              'Activate Quick PIN in one step below — works for both registered and unregistered accounts.',
                            )
                          }}
                          className="font-medium text-primary-600 dark:text-primary-400 hover:underline focus-ring rounded"
                        >
                          Haven&apos;t set a Quick PIN yet? Activate it now
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'login' && loginMethod === 'otp' && otpChallengeId && (
                  <Input
                    label="6-Digit Email Code"
                    type="text"
                    inputMode="numeric"
                    required
                    minLength={6}
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    leftIcon={<KeyRound className="w-4 h-4" aria-hidden="true" />}
                  />
                )}

                {tab === 'login' && loginMethod === 'totp' && (
                  <Input
                    label="Authenticator Code (TOTP)"
                    type="text"
                    inputMode="numeric"
                    required
                    minLength={6}
                    maxLength={8}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    leftIcon={<KeyRound className="w-4 h-4" aria-hidden="true" />}
                  />
                )}

                {tab === 'login' && loginMethod === 'recovery' && (
                  <Input
                    label="2FA Backup Recovery Code"
                    type="text"
                    placeholder="ABCD-1234"
                    required
                    minLength={6}
                    maxLength={24}
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    leftIcon={<ShieldAlert className="w-4 h-4" aria-hidden="true" />}
                    hint="Each backup recovery code can only be used once."
                  />
                )}

                {tab === 'login' && mfaRequired && loginMethod !== 'totp' && loginMethod !== 'recovery' && (
                  <div className="rounded-[12px] border border-primary-500/30 bg-primary-500/10 p-3 space-y-2">
                    <Input
                      label="6-Digit Authenticator Code (2FA Required)"
                      type="text"
                      inputMode="numeric"
                      required
                      minLength={6}
                      maxLength={8}
                      value={mfaTotpCode}
                      onChange={(e) => setMfaTotpCode(e.target.value)}
                      leftIcon={<KeyRound className="w-4 h-4" aria-hidden="true" />}
                      hint="Or switch to Recovery above if you lost your authenticator device."
                    />
                  </div>
                )}

                {tab === 'register' && (
                  <PinCodeInput
                    idPrefix="register-optional-pin"
                    label="Optional 6-Digit Quick PIN (Set up now or skip)"
                    value={registerQuickPin}
                    onChange={setRegisterQuickPin}
                    disabled={isLoading || methodBusy}
                    hint="Leave blank to skip, or enter 6 digits to unlock Quick PIN immediately."
                  />
                )}

                {(tab === 'register' || (loginMethod === 'pin' && pinMode === 'activate')) && (
                  <label className="flex items-start gap-2.5 text-xs text-[rgb(var(--text-secondary))] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentData}
                      onChange={(e) => setConsentData(e.target.checked)}
                      className="mt-0.5 rounded"
                    />
                    <span>
                      I consent to SmartCard AI processing my payment method metadata (no CVV/PIN/PAN)
                      to calculate offers under the DPDP Act privacy notice.
                    </span>
                  </label>
                )}

                <Button type="submit" isLoading={isLoading || passkeyBusy || methodBusy} className="w-full" size="lg">
                  {tab === 'register'
                    ? 'Create Free Account'
                    : loginMethod === 'sms'
                      ? smsChallengeId
                        ? 'Verify SMS Code & Sign In'
                        : 'Send SMS Code'
                      : loginMethod === 'otp'
                        ? otpChallengeId
                          ? 'Verify Code & Sign In'
                          : 'Send One-Time Code'
                        : loginMethod === 'magic'
                          ? 'Send Magic Sign-In Link'
                          : loginMethod === 'totp'
                            ? 'Verify Authenticator & Sign In'
                            : loginMethod === 'recovery'
                              ? 'Verify Recovery Code & Sign In'
                              : loginMethod === 'pin'
                                ? pinMode === 'activate'
                                  ? 'Activate Quick PIN & Sign In'
                                  : 'Unlock with Quick PIN'
                                : mfaRequired
                                  ? 'Verify 2FA & Sign In'
                                  : 'Sign In'}
                </Button>
              </form>

              <div className="space-y-2.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
                {(caps.google_oauth_enabled || caps.github_oauth_enabled) && (
                  <div className="grid grid-cols-2 gap-2">
                    {caps.google_oauth_enabled && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={methodBusy || isLoading}
                        onClick={() => void handleOAuth('google')}
                      >
                        Continue with Google
                      </Button>
                    )}
                    {caps.github_oauth_enabled && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={methodBusy || isLoading}
                        onClick={() => void handleOAuth('github')}
                      >
                        Continue with GitHub
                      </Button>
                    )}
                  </div>
                )}

                {tab === 'login' && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={passkeyBusy || isLoading}
                      leftIcon={<Fingerprint className="w-4 h-4" aria-hidden="true" />}
                      onClick={() => void handlePasskey()}
                    >
                      Passkey sign-in
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={passkeyBusy || isLoading}
                      onClick={() => void handlePasskey(true)}
                    >
                      Add a passkey
                    </Button>
                  </div>
                )}

                {caps.guest_mode_enabled && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    disabled={methodBusy || isLoading}
                    leftIcon={<Compass className="w-4 h-4" aria-hidden="true" />}
                    onClick={() => void handleGuestExplore()}
                  >
                    Explore Instantly as Guest
                  </Button>
                )}

                {isDemoModeEnabled && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full"
                    onClick={async () => {
                      await enterDemoMode()
                      if (useAuthStore.getState().isAuthenticated) finishSignIn()
                    }}
                  >
                    Continue Instantly in Demo Mode
                  </Button>
                )}
              </div>
            </>
          )}
        </Card>

        <p className="text-center text-xs text-[rgb(var(--text-secondary))] flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-accent-600 dark:text-accent-400 shrink-0" aria-hidden="true" />
          Never enter CVV, bank PIN, OTP, or net-banking passwords anywhere on SmartCard.
        </p>
      </motion.div>
    </div>
  )
}
