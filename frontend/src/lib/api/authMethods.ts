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
