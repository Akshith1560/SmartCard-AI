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
  email_provider_configured?: boolean
  sms_otp_enabled?: boolean
  sms_provider_configured?: boolean
  password_reset_enabled?: boolean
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

export interface SecurityOverview {
  email: string
  is_guest: boolean
  requires_strong_auth: boolean
  is_pin_session: boolean
  password: {
    configured: boolean
  }
  quick_pin: {
    enabled: boolean
    updated_at: number | null
    failed_attempts: number
    max_attempts: number
    is_locked: boolean
    lockout_remaining_seconds: number
  }
  totp: {
    enabled: boolean
    pending_setup: boolean
    enforced_on_login: boolean
    encrypted_at_rest: boolean
  }
  passkeys: {
    count: number
  }
  phone_sms: {
    phone: string | null
    verified: boolean
    provider_configured: boolean
    sms_login_available: boolean
    provider_name: string | null
  }
  email_auth: {
    provider_configured: boolean
    available: boolean
    provider_name: string | null
  }
  oauth: {
    google_configured: boolean
    github_configured: boolean
  }
  recovery_codes: {
    remaining: number
  }
  sessions: {
    active_count: number
    current_session_id: string | null
  }
  api_keys: {
    active_count: number
  }
}

export interface ActiveSessionItem {
  id: string
  auth_method: string
  ip_address: string | null
  user_agent: string | null
  created_at: number
  last_seen_at: number
  expires_at: number
  is_current: boolean
}

export interface PasskeyItem {
  id: string
  rp_id: string
  sign_count: number
}

export function getAuthCapabilities() {
  return apiRequest<AuthCapabilities>('/auth/capabilities')
}

export function getSecurityOverview() {
  return apiRequest<SecurityOverview>('/auth/security/overview')
}

export function loginWithPassword(email: string, password: string, totpCode?: string) {
  return apiRequest<TokenPair>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      ...(totpCode ? { totp_code: totpCode } : {}),
    }),
  })
}

export function requestEmailOtp(email: string) {
  return apiRequest<{ challenge_id: string; expires_in: number; dev_code?: string }>('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function verifyEmailOtp(challengeId: string, code: string, totpCode?: string) {
  return apiRequest<TokenPair>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({
      challenge_id: challengeId,
      code,
      ...(totpCode ? { totp_code: totpCode } : {}),
    }),
  })
}

export function requestMagicLink(email: string) {
  return apiRequest<{ status: string; expires_in: number; dev_token?: string }>('/auth/magic-link/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function verifyMagicLink(token: string, totpCode?: string) {
  return apiRequest<TokenPair>('/auth/magic-link/verify', {
    method: 'POST',
    body: JSON.stringify({
      token,
      ...(totpCode ? { totp_code: totpCode } : {}),
    }),
  })
}

// --- TOTP Authenticator ---

export function getTotpStatus() {
  return apiRequest<{
    enabled: boolean
    pending_setup: boolean
    enforced_on_login: boolean
    encrypted_at_rest: boolean
  }>('/auth/totp/status')
}

export function setupTotp() {
  return apiRequest<{ secret: string; otpauth_uri: string }>('/auth/totp/setup', {
    method: 'POST',
  })
}

export function enableTotp(code: string) {
  return apiRequest<{ enabled: boolean }>('/auth/totp/enable', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
}

export function disableTotp(code: string) {
  return apiRequest<{ enabled: boolean }>('/auth/totp/disable', {
    method: 'POST',
    body: JSON.stringify({ code }),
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

// --- Quick PIN (Registered, Unregistered & Guest) ---

export function loginWithQuickPin(email: string, pin: string, totpCode?: string) {
  return apiRequest<TokenPair>('/auth/pin/login', {
    method: 'POST',
    body: JSON.stringify({
      email,
      pin,
      ...(totpCode ? { totp_code: totpCode } : {}),
    }),
  })
}

export function activateQuickPin(payload: {
  email: string
  password: string
  pin: string
  full_name?: string
  totp_code?: string
  consent_data_processing?: boolean
}) {
  return apiRequest<TokenPair>('/auth/pin/activate', {
    method: 'POST',
    body: JSON.stringify(payload),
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

// --- Mobile Number Verification & SMS OTP ---

export function requestPhoneLink(phone: string) {
  return apiRequest<{ challenge_id: string; phone: string; expires_in: number; dev_code?: string }>(
    '/auth/phone/link/request',
    {
      method: 'POST',
      body: JSON.stringify({ phone }),
    },
  )
}

export function verifyPhoneLink(challengeId: string, code: string) {
  return apiRequest<{ phone: string; verified: boolean }>('/auth/phone/link/verify', {
    method: 'POST',
    body: JSON.stringify({ challenge_id: challengeId, code }),
  })
}

export function unlinkPhone() {
  return apiRequest<{ phone: string | null; verified: boolean }>('/auth/phone', {
    method: 'DELETE',
  })
}

export function requestSmsOtp(phone: string) {
  return apiRequest<{ challenge_id: string; expires_in: number; dev_code?: string }>('/auth/sms/request', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  })
}

export function verifySmsOtp(challengeId: string, code: string, totpCode?: string) {
  return apiRequest<TokenPair>('/auth/sms/verify', {
    method: 'POST',
    body: JSON.stringify({
      challenge_id: challengeId,
      code,
      ...(totpCode ? { totp_code: totpCode } : {}),
    }),
  })
}

// --- Password Management & Recovery ---

export function changePassword(currentPassword: string, newPassword: string) {
  return apiRequest<{ changed: boolean }>('/auth/password/change', {
    method: 'POST',
    body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
  })
}

export function requestPasswordReset(email: string) {
  return apiRequest<{ message: string }>('/auth/password-reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function confirmPasswordReset(token: string, password: string) {
  return apiRequest<{ message: string }>('/auth/password-reset/confirm', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  })
}

export function requestPasswordResetOtp(email: string) {
  return apiRequest<{ challenge_id: string; expires_in: number; dev_code?: string }>('/auth/password/reset/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function confirmPasswordResetOtp(challengeId: string, code: string, newPassword: string) {
  return apiRequest<{ reset: boolean }>('/auth/password/reset/confirm', {
    method: 'POST',
    body: JSON.stringify({ challenge_id: challengeId, code, new_password: newPassword }),
  })
}

// --- Sessions & Passkeys ---

export function listSessions() {
  return apiRequest<{ items: ActiveSessionItem[] }>('/auth/sessions')
}

export function revokeSession(sessionId: string) {
  return apiRequest<{ revoked: boolean; id: string }>(`/auth/sessions/${sessionId}`, {
    method: 'DELETE',
  })
}

export function revokeOtherSessions() {
  return apiRequest<{ revoked_count: number }>('/auth/sessions/revoke-others', {
    method: 'POST',
  })
}

export function listPasskeys() {
  return apiRequest<{ items: PasskeyItem[] }>('/auth/passkeys')
}

export function deletePasskey(credentialId: string) {
  return apiRequest<{ deleted: boolean; id: string }>(`/auth/passkeys/${encodeURIComponent(credentialId)}`, {
    method: 'DELETE',
  })
}

// --- OAuth, Guest & Recovery Codes ---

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

export function upgradeGuestAccount(payload: {
  email: string
  password: string
  full_name: string
  quick_pin?: string
  consent_data_processing?: boolean
}) {
  return apiRequest<TokenPair>('/auth/guest/upgrade', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function generateRecoveryCodes() {
  return apiRequest<{ codes: string[]; remaining: number }>('/auth/recovery-codes/generate', {
    method: 'POST',
  })
}

export function getRecoveryCodesStatus() {
  return apiRequest<{ remaining: number }>('/auth/recovery-codes/status')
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
