'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuthStore } from '@/lib/stores/authStore'
import { useWalletStore } from '@/lib/stores/walletStore'

export default function AddPaymentMethodPage() {
  const router = useRouter()
  const { user } = useAuthStore()
  const { banks, cardProducts, fetchCatalog, addMethod } = useWalletStore()

  const [type, setType] = useState<'CREDIT_CARD' | 'DEBIT_CARD' | 'UPI' | 'NET_BANKING' | 'WALLET'>(
    user?.is_minor ? 'UPI' : 'CREDIT_CARD'
  )
  const [bankId, setBankId] = useState('')
  const [cardProductId, setCardProductId] = useState('')
  const [nickname, setNickname] = useState('')
  const [last4, setLast4] = useState('')
  const [network, setNetwork] = useState('VISA')
  const [pointsBalance, setPointsBalance] = useState('0')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetchCatalog()
  }, [fetchCatalog])

  const filteredCards = bankId
    ? cardProducts.filter((c) => c.bank_id === bankId)
    : cardProducts

  const selectedProduct = cardProducts.find((c) => c.id === cardProductId)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSaveError('')
    try {
      await addMethod({
        type,
        bank_id: bankId || undefined,
        card_product_id: cardProductId || undefined,
        nickname: nickname || selectedProduct?.name || `${type.replace('_', ' ')} Account`,
        last4: (type === 'CREDIT_CARD' || type === 'DEBIT_CARD') && last4.length === 4 ? last4 : undefined,
        network: selectedProduct?.network || (type === 'UPI' ? 'RUPAY' : network),
        reward_points_balance: Number(pointsBalance) || 0,
      })
      router.push('/wallet')
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save your method. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell
      title="Add Payment Method"
      subtitle="Store only bank & card variant metadata for personalised offer matching"
      actions={
        <Link href="/wallet" className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Back to Wallet
        </Link>
      }
    >
      <Card className="max-w-2xl mx-auto space-y-5">
        <div className="rounded-[14px] bg-accent-500/10 border border-accent-500/25 p-3.5 text-xs text-accent-800 dark:text-accent-300 flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Security Guarantee: We never collect CVV, PIN, OTP, expiry date, or full card numbers.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs sm:text-sm font-medium">Payment Method Type</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'CREDIT_CARD', label: 'Credit Card', disabled: user?.is_minor },
                { id: 'DEBIT_CARD', label: 'Debit Card' },
                { id: 'UPI', label: 'UPI' },
                { id: 'NET_BANKING', label: 'Net Banking' },
                { id: 'WALLET', label: 'Digital Wallet' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setType(opt.id as typeof type)}
                  className={`min-h-[44px] px-3 rounded-[12px] text-xs font-semibold transition-all focus-ring ${
                    opt.disabled
                      ? 'opacity-40 cursor-not-allowed hairline-border'
                      : type === opt.id
                      ? 'bg-primary-600/12 text-primary-700 dark:text-primary-300 border border-primary-500'
                      : 'bg-[rgb(var(--bg-surface-sub))] hairline-border text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <Select
            label="Issuing Bank / Provider"
            value={bankId}
            onChange={(e) => {
              setBankId(e.target.value)
              setCardProductId('')
            }}
          >
            <option value="">Select Bank (Optional for generic UPI/Wallets)</option>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>

          {(type === 'CREDIT_CARD' || type === 'DEBIT_CARD') && (
            <>
              <Select
                label="Card Variant (Auto-loads reward rules)"
                value={cardProductId}
                onChange={(e) => {
                  setCardProductId(e.target.value)
                  const prod = cardProducts.find((c) => c.id === e.target.value)
                  if (prod && !nickname) setNickname(prod.name)
                }}
              >
                <option value="">Select Card Product</option>
                {filteredCards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.network})
                  </option>
                ))}
              </Select>

              <div className="grid sm:grid-cols-2 gap-4">
                <Input
                  label="Last 4 Digits (Optional)"
                  maxLength={4}
                  placeholder="4821"
                  value={last4}
                  onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                />
                <Select
                  label="Network"
                  value={selectedProduct?.network || network}
                  onChange={(e) => setNetwork(e.target.value)}
                >
                  {['VISA', 'MASTERCARD', 'RUPAY', 'AMEX', 'DINERS', 'OTHER'].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          )}

          <Input
            label="Nickname"
            placeholder="e.g. HDFC Millennia Primary"
            required
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
          />

          {(type === 'CREDIT_CARD' || type === 'DEBIT_CARD') && (
            <Input
              label="Current Reward Points Balance (Optional)"
              type="number"
              min="0"
              value={pointsBalance}
              onChange={(e) => setPointsBalance(e.target.value)}
            />
          )}

          {saveError && <p role="alert" className="text-sm text-danger-600">{saveError}</p>}
          <Button type="submit" size="lg" isLoading={saving} className="w-full">
            Save to Smart Wallet
          </Button>
        </form>
      </Card>
    </AppShell>
  )
}
