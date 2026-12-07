'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Lock, Mail, ShieldCheck, Sparkles, User as UserIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { isDemoModeEnabled, useAuthStore } from '@/lib/stores/authStore'
import { addPasskey, signInWithPasskey } from '@/lib/api/passkeys'
import { setStoredTokens } from '@/lib/api/client'

export default function AuthPage() {
  const router = useRouter()
  const { login, register, enterDemoMode, isLoading, error } = useAuthStore()
  const [tab, setTab] = useState<'login' | 'register'>('login')

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [dob, setDob] = useState('')
  const [consentData, setConsentData] = useState(true)
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const passwordStrength =
    password.length >= 12 ? 'Strong' : password.length >= 8 ? 'Moderate' : 'Weak'

  const finishSignIn = () => router.push(new URLSearchParams(window.location.search).get('next') === 'wallet' ? '/wallet/add' : '/dashboard')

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
        if (!await login(email, password)) return
        await addPasskey(password)
      } else {
        const tokens = await signInWithPasskey()
        setStoredTokens(tokens.access_token, tokens.refresh_token)
        await useAuthStore.getState().initialize()
        if (!useAuthStore.getState().isAuthenticated) throw new Error('Unable to verify your session.')
      }
      finishSignIn()
    } catch (error) {
      setLocalError(error instanceof Error && error.name !== 'NotAllowedError'
        ? error.message : 'No passkey was selected. Use one created for this website, or sign in with your password and choose Add a passkey.')
    } finally {
      setPasskeyBusy(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    if (tab === 'login') {
      const ok = await login(email, password)
      if (ok) finishSignIn()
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
      if (ok) router.push(new URLSearchParams(window.location.search).get('next') === 'wallet' ? '/wallet/add' : '/onboarding')
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden smart-color-canvas flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md min-w-0 space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2.5 focus-ring rounded-xl py-1">
            <div className="w-10 h-10 rounded-[12px] gradient-primary flex items-center justify-center text-white shadow-primary">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">SmartCard AI</h1>
          </Link>
          <p className="text-footnote text-[rgb(var(--text-secondary))]">
            Transparent payment optimisation — zero CVV or bank passwords
          </p>
        </div>

        <Card variant="elevated" className="space-y-5">
          <SegmentedControl
            layoutId="auth-mode"
            className="w-full grid grid-cols-2"
            value={tab}
            onChange={setTab}
            ariaLabel="Authentication mode"
            options={[
              { value: 'login', label: 'Sign In' },
              { value: 'register', label: 'Create Account' },
            ]}
          />

          {(error || localError) && (
            <div role="alert" className="rounded-[12px] border border-danger-500/30 bg-danger-500/10 p-3 text-xs text-danger-700 dark:text-red-300">
              {localError || error}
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
                  : isDemoModeEnabled
                    ? 'Use the separate demo button to try the app without a personal account.'
                    : undefined
              }
            />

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

            <Button type="submit" isLoading={isLoading || passkeyBusy} className="w-full" size="lg">
              {tab === 'login' ? 'Sign In' : 'Create Free Account'}
            </Button>
          </form>

          <div className="space-y-2.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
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

            {tab === 'login' && (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" disabled={passkeyBusy || isLoading} onClick={() => void handlePasskey()}>
                  Sign in with passkey
                </Button>
                <Button variant="outline" disabled={passkeyBusy || isLoading} onClick={() => void handlePasskey(true)}>
                  Add a passkey
                </Button>
              </div>
            )}
          </div>
        </Card>

        <p className="text-center text-xs text-[rgb(var(--text-secondary))] flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-accent-600 dark:text-accent-400 shrink-0" aria-hidden="true" />
          Never enter CVV, PIN, OTP, or net-banking passwords anywhere on SmartCard.
        </p>
      </div>
    </div>
  )
}
