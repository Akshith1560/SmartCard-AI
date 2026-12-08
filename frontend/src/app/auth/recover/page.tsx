'use client'

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import Link from 'next/link'
import { Lock, Mail, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { confirmPasswordReset, requestPasswordReset } from '@/lib/api/authMethods'
import { clearStoredTokens } from '@/lib/api/client'

export default function RecoverPage() {
  const [token, setToken] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    const incoming = new URLSearchParams(window.location.hash.slice(1)).get('reset_token')
    if (incoming) {
      setToken(incoming)
      // Keep the token in memory, not in browser history, storage, query strings or analytics.
      window.history.replaceState(window.history.state, '', window.location.pathname)
    }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setMessage('')
    setError('')
    if (token && (password !== confirm || password.length < 12 || new TextEncoder().encode(password).length > 72)) {
      setError('Use matching passwords with at least 12 characters and no more than 72 UTF-8 bytes.')
      return
    }
    setBusy(true)
    try {
      if (token) {
        const response = await confirmPasswordReset(token, password)
        clearStoredTokens()
        setPassword('')
        setConfirm('')
        setToken(null)
        setDone(true)
        setMessage(response.message)
      } else {
        const response = await requestPasswordReset(email.trim())
        setMessage(response.message)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete recovery. Please retry.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="relative min-h-screen smart-color-canvas flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <ShieldCheck aria-hidden="true" className="mx-auto w-10 h-10 text-primary-600 dark:text-primary-300" />
          <h1 className="text-2xl font-bold tracking-tight">{done ? 'Password updated' : token ? 'Reset your password' : 'Recover your account'}</h1>
          <p className="text-sm text-[rgb(var(--text-secondary))]">{done ? 'Your previous sign-in sessions have been revoked.' : token ? 'Choose a new, unique password for SmartCard AI.' : 'Enter the email associated with your account. We will send a secure link if recovery is available.'}</p>
        </div>
        <Card variant="elevated" className="space-y-4">
          {message && <p role="status" className="rounded-xl p-3 bg-primary-500/10 text-sm text-[rgb(var(--text-primary))]">{message}</p>}
          {error && <p role="alert" className="rounded-xl p-3 bg-danger-500/10 text-sm text-danger-700 dark:text-red-300">{error}</p>}
          {!done && (
            <form onSubmit={submit} className="space-y-4">
              {token ? <>
                <Input label="New password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={password} onChange={e => setPassword(e.target.value)} leftIcon={<Lock className="w-4 h-4" aria-hidden="true" />} />
                <Input label="Confirm new password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={confirm} onChange={e => setConfirm(e.target.value)} />
              </> : <Input label="Account email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} leftIcon={<Mail className="w-4 h-4" aria-hidden="true" />} />}
              <Button type="submit" disabled={busy} className="w-full">{busy ? 'Please wait…' : token ? 'Reset password' : 'Send reset link'}</Button>
              {token && <button type="button" className="w-full text-sm text-primary-600 dark:text-primary-300" onClick={() => { setToken(null); setPassword(''); setConfirm(''); setError('') }}>Request a new link</button>}
            </form>
          )}
          <Link href="/auth" className="block text-center text-sm font-semibold text-primary-600 dark:text-primary-300 focus-ring rounded-lg py-2">Back to sign in</Link>
          {!done && <p className="text-xs text-center text-[rgb(var(--text-secondary))]">Reset links expire after 15 minutes. Never share your reset link or password.</p>}
        </Card>
      </div>
    </main>
  )
}
