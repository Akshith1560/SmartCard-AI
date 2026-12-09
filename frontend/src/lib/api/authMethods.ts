import { apiRequest } from './client'

export interface TokenPair {
  access_token: string
  refresh_token: string
  expires_in: number
}

export interface AuthCapabilities {
  passkeys_enabled: boolean
  totp_enabled: boolean
  email_auth_enabled: boolean
  google_oauth_enabled?: boolean
  github_oauth_enabled?: boolean
  recovery_codes_enabled?: boolean
  quick_pin_enabled?: boolean
  api_keys_enabled?: boolean
  guest_mode_enabled?: boolean
}

export interface QuickPinStatus {
  enabled: boolean
  updated_at: number | null
  failed_attempts: number
  max_attempts: number
  is_locked: boolean
  locked_until: number | null
  lockout_remaining_seconds: number
  requires_strong_auth: boolean
  is_guest: boolean
}

export function getAuthCapabilities() {
  return apiRequest<AuthCapabilities>('/auth/capabilities')
}

export function requestEmailOtp(email: string) {
  return apiRequest<{ challenge_id: string; expires_in: number; dev_code?: string }>('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function verifyEmailOtp(challengeId: string, code: string) {
  return apiRequest<TokenPair>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ challenge_id: challengeId, code }),
  })
}

export function requestMagicLink(email: string) {
  return apiRequest<{ status: string; expires_in: number; dev_token?: string }>('/auth/magic-link/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function verifyMagicLink(token: string) {
  return apiRequest<TokenPair>('/auth/magic-link/verify', {
    method: 'POST',
    body: JSON.stringify({ token }),
  })
}

export function loginWithTotp(email: string, password: string, code: string) {
  return apiRequest<TokenPair>('/auth/totp/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, code }),
  })
}

export function loginWithRecoveryCode(email: string, password: string, recoveryCode: string) {
  return apiRequest<TokenPair>('/auth/recovery-codes/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, recovery_code: recoveryCode }),
  })
}

export function loginWithQuickPin(email: string, pin: string) {
  return apiRequest<TokenPair>('/auth/pin/login', {
    method: 'POST',
    body: JSON.stringify({ email, pin }),
  })
}

export function getQuickPinStatus() {
  return apiRequest<QuickPinStatus>('/auth/pin/status')
}

export function setupQuickPin(pin: string) {
  return apiRequest<{
    enabled: boolean
    updated_at?: number | null
    failed_attempts?: number
    max_attempts?: number
    is_locked?: boolean
    locked_until?: number | null
    lockout_remaining_seconds?: number
  }>('/auth/pin/setup', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  })
}

export function disableQuickPin() {
  return apiRequest<{ enabled: boolean }>('/auth/pin', {
    method: 'DELETE',
  })
}

export function startOAuth(provider: 'google' | 'github') {
  return apiRequest<{ authorize_url: string; state: string }>(`/auth/oauth/${provider}/start`)
}

export function completeOAuthCallback(provider: 'google' | 'github', code: string, state: string) {
  return apiRequest<TokenPair>(`/auth/oauth/${provider}/callback`, {
    method: 'POST',
    body: JSON.stringify({ code, state }),
  })
}

export function createGuestSession() {
  return apiRequest<TokenPair>('/auth/guest', {
    method: 'POST',
  })
}

export function generateRecoveryCodes() {
  return apiRequest<{ codes: string[]; remaining: number }>('/auth/recovery-codes/generate', {
    method: 'POST',
  })
}

export function createApiKey(name: string) {
  return apiRequest<{ id: string; name: string; key_prefix: string; api_key: string; created_at: number }>('/auth/api-keys', {
    method: 'POST',
    body: JSON.stringify({ name }),
  })
}

export function listApiKeys() {
  return apiRequest<{ items: Array<{ id: string; name: string; key_prefix: string; created_at: number; last_used_at: number | null }> }>('/auth/api-keys')
}

export function revokeApiKey(keyId: string) {
  return apiRequest<{ revoked: boolean; id: string }>(`/auth/api-keys/${keyId}`, {
    method: 'DELETE',
  })
}
