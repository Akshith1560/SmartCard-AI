'use client'

import React, { useEffect, useState } from 'react'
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
  completeOAuthCallback,
  createGuestSession,
  getAuthCapabilities,
  getQuickPinStatus,
  loginWithQuickPin,
  setupQuickPin,
  loginWithRecoveryCode,
  loginWithTotp,
  requestEmailOtp,
  requestMagicLink,
  startOAuth,
  verifyEmailOtp,
  verifyMagicLink,
} from '@/lib/api/authMethods'
import { setStoredTokens } from '@/lib/api/client'

type LoginMethod = 'password' | 'pin' | 'totp' | 'recovery' | 'otp' | 'magic'

export default function AuthPage() {
  const router = useRouter()
  const { login, register, enterDemoMode, isLoading, error } = useAuthStore()
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [loginMethod, setLoginMethod] = useState<LoginMethod>('password')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpChallengeId, setOtpChallengeId] = useState<string | null>(null)
  const [totpCode, setTotpCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [fullName, setFullName] = useState('')
  const [dob, setDob] = useState('')
  const [consentData, setConsentData] = useState(true)
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [methodBusy, setMethodBusy] = useState(false)
  const [caps, setCaps] = useState<AuthCapabilities>({
    passkeys_enabled: true,
    totp_enabled: true,
    email_auth_enabled: false,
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

  const finishSignIn = () => {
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
  }

  const completeTokenSignIn = async (tokens: { access_token: string; refresh_token: string }) => {
    setStoredTokens(tokens.access_token, tokens.refresh_token)
    await useAuthStore.getState().initialize()
    if (!useAuthStore.getState().isAuthenticated) throw new Error('Unable to verify your session.')
    finishSignIn()
  }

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
  }, [router])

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
        if (!(await login(email, password))) return
        await addPasskey(password)
      } else {
        const tokens = await signInWithPasskey()
        await completeTokenSignIn(tokens)
      }
      if (enroll) finishSignIn()
    } catch (err) {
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    setInfoMessage(null)
    if (tab === 'login') {
      if (loginMethod === 'password') {
        const ok = await login(email, password)
        if (ok) {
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
        }
        return
      }
      setMethodBusy(true)
      try {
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
            const tokens = await verifyEmailOtp(otpChallengeId, otpCode)
            await completeTokenSignIn(tokens)
          }
        } else if (loginMethod === 'magic') {
          const res = await requestMagicLink(email)
          setInfoMessage(
            res.dev_token
              ? `Magic link generated (dev token: ${res.dev_token}).`
              : 'Magic sign-in link sent to your email.',
          )
        } else if (loginMethod === 'totp') {
          const tokens = await loginWithTotp(email, password, totpCode)
          await completeTokenSignIn(tokens)
        } else if (loginMethod === 'recovery') {
          const tokens = await loginWithRecoveryCode(email, password, recoveryCode)
          await completeTokenSignIn(tokens)
        } else if (loginMethod === 'pin') {
          const tokens = await loginWithQuickPin(email, pinCode)
          await completeTokenSignIn(tokens)
        }
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to complete sign-in.')
      } finally {
        setMethodBusy(false)
      }
    } else {
      if (!consentData) {
        setLocalError('Data processing consent is required under DPDP guidelines.')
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
    { value: 'totp', label: 'TOTP' },
    { value: 'recovery', label: 'Recovery' },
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
            Cryptographically protected sign-in — Passkeys, 2FA, PIN &amp; zero CVV storage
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
                  Unlock SmartCard AI faster next time with a personal 6-digit PIN. You can skip now and enable it anytime under Settings → Security.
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
          ) : (
            <>
          <SegmentedControl
            layoutId="auth-mode"
            className="w-full justify-center"
            value={tab}
            onChange={setTab}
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

            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />}
            />

            {(tab === 'register' ||
              loginMethod === 'password' ||
              loginMethod === 'totp' ||
              loginMethod === 'recovery') && (
              <Input
                label="Password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />}
                hint={
                  tab === 'register'
                    ? `Password strength: ${passwordStrength} (minimum 8 characters)`
                    : undefined
                }
              />
            )}

            {tab === 'login' && loginMethod === 'pin' && (
              <div className="space-y-2">
                <PinCodeInput
                  idPrefix="auth-quick-pin"
                  label="6-Digit Quick PIN"
                  value={pinCode}
                  onChange={(next) => {
                    setPinCode(next)
                    if (localError) setLocalError(null)
                  }}
                  disabled={methodBusy || isLoading}
                  hint="Protected with bcrypt hashing and automatic 15-minute lockout after 5 failed attempts."
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('password')
                      setPinCode('')
                      setLocalError(null)
                      setInfoMessage(
                        'Sign in with your password, then open Settings → Security → Quick PIN to create or reset your 6-digit PIN.',
                      )
                    }}
                    className="font-medium text-primary-600 dark:text-primary-400 hover:underline focus-ring rounded"
                  >
                    Forgot PIN or haven&apos;t set one yet? Sign in with password
                  </button>
                </div>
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

            {tab === 'register' && (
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
                          ? 'Unlock with Quick PIN'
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
