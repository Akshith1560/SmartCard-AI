'use client'

import Link from 'next/link'
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronRight, CreditCard, ShieldCheck, Smartphone, Sparkles, Wallet } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useWalletStore } from '@/lib/stores/walletStore'

const PROFILES = ['Student / First-Time Earner', 'Salaried Employee', 'Self-Employed / Freelancer', 'Family / Household', 'Small Business Owner']
const CATEGORIES = ['ELECTRONICS', 'FOOD', 'GROCERIES', 'TRAVEL', 'FASHION', 'UTILITIES', 'FUEL']

export default function OnboardingPage() {
  const router = useRouter()
  const { addMethod } = useWalletStore()
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [step, setStep] = useState(1)
  const [employment, setEmployment] = useState(PROFILES[1])
  const [ageGroup, setAgeGroup] = useState<'18+' | 'under18'>('18+')
  const [selectedRails, setSelectedRails] = useState<string[]>(['UPI'])
  const [nickname, setNickname] = useState('My Primary UPI')
  const [last4, setLast4] = useState('')
  const [prefs, setPrefs] = useState<string[]>(['ELECTRONICS', 'FOOD'])

  const toggleRail = (rail: string) => {
    setSelectedRails((prev) =>
      prev.includes(rail) ? prev.filter((r) => r !== rail) : [...prev, rail]
    )
  }

  const handleFinish = async () => {
    const primaryRail = ageGroup === 'under18' ? 'UPI' : selectedRails[0] || 'UPI'
    setSaveError('')
    setSaving(true)
    try {
      await addMethod({
        type: primaryRail,
        nickname: nickname || primaryRail.replace('_', ' '),
        last4: last4.length === 4 ? last4 : undefined,
        network: primaryRail === 'UPI' ? 'RUPAY' : 'VISA',
      })
      setStep(5)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save your method. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell title="Welcome to SmartCard AI" subtitle="Personalise your payment intelligence in under 60 seconds">
      <div className="max-w-2xl mx-auto space-y-6">
        {saveError && <p role="alert" className="text-sm text-danger-600">{saveError} <Link href="/auth?next=wallet" className="underline">Sign in</Link></p>}
        {/* Progress bar */}
        <div className="flex items-center gap-2" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={5}>
          {[1, 2, 3, 4, 5].map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                s <= step ? 'bg-primary-600 dark:bg-primary-500' : 'bg-[rgb(var(--bg-control))]'
              }`}
            />
          ))}
        </div>

        <Card variant="elevated" className="space-y-6">
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-title-2">1. Tell us about yourself</h2>
              <div className="space-y-2">
                <p className="text-sm font-medium">Age eligibility</p>
                <SegmentedControl
                  layoutId="onboarding-age"
                  ariaLabel="Age eligibility"
                  value={ageGroup}
                  onChange={setAgeGroup}
                  options={[
                    { value: '18+', label: '18 years or older' },
                    { value: 'under18', label: 'Under 18 (Safe Educational Mode)' },
                  ]}
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Profile</p>
                <div className="flex flex-wrap gap-2">
                  {PROFILES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={employment === p}
                      onClick={() => setEmployment(p)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-[12px] text-xs font-medium hairline-border transition-colors focus-ring ${
                        employment === p
                          ? 'border-primary-500/60 bg-primary-50/70 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300 font-semibold'
                          : 'bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <Button onClick={() => setStep(2)} rightIcon={<ChevronRight className="w-4 h-4" />}>
                Continue
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-title-2">2. Which payment methods do you use?</h2>
              <p className="text-footnote text-[rgb(var(--text-secondary))]">
                SmartCard never assumes you own a credit card. Select everything you legitimately use.
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { id: 'UPI', label: 'UPI (GPay / PhonePe / BHIM)', icon: Smartphone, disabled: false },
                  { id: 'DEBIT_CARD', label: 'Debit Card', icon: CreditCard, disabled: false },
                  { id: 'CREDIT_CARD', label: 'Credit Card', icon: CreditCard, disabled: ageGroup === 'under18' },
                  { id: 'WALLET', label: 'Digital Wallets / Gift Cards', icon: Wallet, disabled: false },
                ].map((opt) => {
                  const Icon = opt.icon
                  const active = selectedRails.includes(opt.id) && !opt.disabled
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={opt.disabled}
                      aria-pressed={active}
                      onClick={() => toggleRail(opt.id)}
                      className={`min-h-[60px] p-4 rounded-[14px] hairline-border text-left flex items-center gap-3 transition-colors focus-ring ${
                        opt.disabled
                          ? 'opacity-45 cursor-not-allowed'
                          : active
                          ? 'border-primary-500/60 bg-primary-50/70 dark:bg-primary-500/15'
                          : 'bg-[rgb(var(--bg-surface-sub))] hover:border-primary-400/50'
                      }`}
                    >
                      <Icon className="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0" />
                      <div>
                        <p className="text-sm font-medium">{opt.label}</p>
                        {opt.disabled && <p className="text-[11px] text-warning-600 dark:text-amber-400">Restricted under age 18</p>}
                      </div>
                    </button>
                  )
                })}
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                <Button onClick={() => setStep(3)} rightIcon={<ChevronRight className="w-4 h-4" />}>Continue</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-title-2">3. Add your primary payment method</h2>
              <div className="rounded-[14px] bg-accent-50/60 dark:bg-accent-500/10 border border-accent-500/25 p-3.5 text-xs text-accent-700 dark:text-accent-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                We never store CVV, PIN, OTP, or full card numbers.
              </div>
              <Input label="Nickname" value={nickname} onChange={(e) => setNickname(e.target.value)} />
              {(selectedRails.includes('CREDIT_CARD') || selectedRails.includes('DEBIT_CARD')) && ageGroup !== 'under18' && (
                <Input
                  label="Last 4 Digits (Optional)"
                  maxLength={4}
                  placeholder="4821"
                  value={last4}
                  onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
              )}
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                <Button onClick={() => setStep(4)} rightIcon={<ChevronRight className="w-4 h-4" />}>Continue</Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-title-2">4. Set spending & alert preferences</h2>
              <p className="text-footnote text-[rgb(var(--text-secondary))]">Pick categories you care about most:</p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => {
                  const on = prefs.includes(c)
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setPrefs((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]))
                      }
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-[12px] text-xs font-medium hairline-border transition-colors focus-ring ${
                        on
                          ? 'border-primary-500/60 bg-primary-50/70 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300 font-semibold'
                          : 'bg-[rgb(var(--bg-surface-sub))] text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                      }`}
                    >
                      {c}
                    </button>
                  )
                })}
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
                <Button isLoading={saving} onClick={handleFinish} rightIcon={<Check className="w-4 h-4" />}>
                  Complete Setup
                </Button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-[20px] gradient-accent text-white flex items-center justify-center shadow-card">
                <Sparkles className="w-7 h-7" />
              </div>
              <h2 className="text-title-1">You are all set!</h2>
              <p className="text-sm text-[rgb(var(--text-secondary))] max-w-md mx-auto">
                Your Smart Wallet and preferences are configured. Run your first purchase analysis
                anytime before paying.
              </p>
              <div className="flex justify-center gap-3 pt-2 flex-wrap">
                <Button onClick={() => router.push('/analyse')}>Analyse First Purchase</Button>
                <Button variant="outline" onClick={() => router.push('/dashboard')}>
                  Go to Dashboard
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  )
}
