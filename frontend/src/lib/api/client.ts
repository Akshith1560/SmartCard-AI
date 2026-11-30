export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.status = status
    this.detail = detail
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('smartcard_access_token')
}

export function setStoredTokens(access: string, refresh: string) {
  if (typeof window === 'undefined') return
  localStorage.setItem('smartcard_access_token', access)
  localStorage.setItem('smartcard_refresh_token', refresh)
}

export function clearStoredTokens() {
  if (typeof window === 'undefined') return
  localStorage.removeItem('smartcard_access_token')
  localStorage.removeItem('smartcard_refresh_token')
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    ...options,
    headers,
  })

  if (response.status === 401 && typeof window !== 'undefined') {
    const refresh = localStorage.getItem('smartcard_refresh_token')
    if (refresh && !path.includes('/auth/refresh')) {
      try {
        const refreshRes = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refresh }),
        })
        if (refreshRes.ok) {
          const tokens = await refreshRes.json()
          setStoredTokens(tokens.access_token, tokens.refresh_token)
          headers['Authorization'] = `Bearer ${tokens.access_token}`
          const retry = await fetch(`${API_BASE_URL}/api/v1${path}`, {
            ...options,
            headers,
          })
          if (retry.ok) {
            return retry.status === 204 ? (undefined as T) : retry.json()
          }
        }
      } catch {
        clearStoredTokens()
      }
    }
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const err = await response.json()
      detail = typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail || err)
    } catch {
      // keep default detail
    }
    throw new ApiError(response.status, detail)
  }

  if (response.status === 204) return undefined as T
  return response.json()
}
