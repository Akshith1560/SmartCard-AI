export const API_BASE_URL =
  (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').trim().replace(/\/+$/, '')

/** Joins the normalized API base URL and `/api/v1` path cleanly without double or missing slashes. */
export function buildApiUrl(path: string, baseUrl: string = API_BASE_URL): string {
  const normalizedBase = baseUrl.trim().replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${normalizedBase}/api/v1${normalizedPath}`
}

/** Turns FastAPI error bodies (a string, or a list of validation errors) into a sentence a person can read. */
export function describeErrorDetail(detail: unknown): string | null {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => (item && typeof item === 'object' && typeof (item as { msg?: unknown }).msg === 'string'
        ? (item as { msg: string }).msg.replace(/^Value error, /, '')
        : null))
      .filter((msg): msg is string => Boolean(msg))
    if (messages.length) return messages.join(' ')
  }
  return null
}

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.status = status
    this.detail = detail
  }
}

export type ApiRequestOptions = RequestInit & {
  /** Opt-in cold-start retry for read-only idempotent POST calculation endpoints (502/503/504). */
  retryOnColdStart?: boolean
}

export type ConnectionState = 'online' | 'waking' | 'offline'

let connectionState: ConnectionState = 'online'
const connectionListeners = new Set<(state: ConnectionState) => void>()

export function getConnectionState(): ConnectionState {
  return connectionState
}

export function setConnectionState(next: ConnectionState) {
  if (connectionState === next) return
  connectionState = next
  connectionListeners.forEach((listener) => listener(next))
}

export function subscribeConnectionState(listener: (state: ConnectionState) => void): () => void {
  connectionListeners.add(listener)
  return () => {
    connectionListeners.delete(listener)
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

// Bound connection waits without discarding a valid session on transient network failures.
const REQUEST_TIMEOUT_MS = 15000
const COLD_START_RETRY_STATUSES = new Set([502, 503, 504])
const COLD_START_BACKOFF_MS = [600, 1200]

function isIdempotentMethod(method?: string): boolean {
  const normalized = (method || 'GET').toUpperCase()
  return normalized === 'GET' || normalized === 'HEAD'
}

function waitWithAbort(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

async function boundedFetch(url: string, options: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const upstream = options.signal
  const forwardAbort = () => controller.abort(upstream?.reason)
  if (upstream?.aborted) forwardAbort()
  else upstream?.addEventListener('abort', forwardAbort, { once: true })
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, REQUEST_TIMEOUT_MS)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } catch (error) {
    if (timedOut) {
      throw new ApiError(408, 'The service took too long to respond. Please retry.')
    }
    if (upstream?.aborted) throw error
    throw new ApiError(0, 'Unable to reach the SmartCard service. Check your connection and retry.')
  } finally {
    clearTimeout(timer)
    upstream?.removeEventListener('abort', forwardAbort)
  }
}

/**
 * Executes `boundedFetch` with bounded cold-start retries for idempotent GET/HEAD requests
 * or explicitly opted-in read-only calculation POST requests receiving transient Railway
 * wake-up gateway responses (502/503/504).
 */
async function resilientFetch(url: string, options: ApiRequestOptions): Promise<Response> {
  const { retryOnColdStart, ...fetchOptions } = options
  const allowRetry = isIdempotentMethod(fetchOptions.method) || retryOnColdStart === true
  let response = await boundedFetch(url, fetchOptions)

  if (allowRetry && COLD_START_RETRY_STATUSES.has(response.status)) {
    setConnectionState('waking')
    try {
      for (let attempt = 0; attempt < COLD_START_BACKOFF_MS.length; attempt += 1) {
        if (fetchOptions.signal?.aborted) break
        await waitWithAbort(COLD_START_BACKOFF_MS[attempt], fetchOptions.signal)
        response = await boundedFetch(url, fetchOptions)
        if (!COLD_START_RETRY_STATUSES.has(response.status)) break
      }
    } finally {
      setConnectionState('online')
    }
  } else if (response.ok || response.status < 500) {
    setConnectionState('online')
  }
  return response
}

/** Reads the account id (`sub`) from a JWT without verifying it; used only to compare two of our own tokens. */
export function tokenSubject(jwt: string | null): string | null {
  const payload = jwt?.split('.')[1]
  if (!payload) return null
  try {
    const sub = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))?.sub
    return typeof sub === 'string' && sub ? sub : null
  } catch {
    return null
  }
}

export function isSameAccount(a: string | null, b: string | null): boolean {
  const subject = tokenSubject(a)
  return subject !== null && subject === tokenSubject(b)
}

let refreshFlight: { key: string; promise: Promise<string | null> } | null = null
function refreshAccess(key: string): Promise<string | null> {
  if (refreshFlight?.key === key) return refreshFlight.promise
  const promise = (async () => {
    const response = await boundedFetch(buildApiUrl('/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: key }),
    })
    // Never replace a newer login or resurrect a signed-out session.
    if (localStorage.getItem('smartcard_refresh_token') !== key) return null
    if (response.status === 401 || response.status === 403) {
      clearStoredTokens()
      return null
    }
    if (!response.ok) throw new ApiError(response.status, 'Session renewal is temporarily unavailable.')
    const tokens = await response.json()
    if (typeof tokens.access_token !== 'string' || typeof tokens.refresh_token !== 'string') {
      throw new ApiError(502, 'Invalid session renewal response.')
    }
    setStoredTokens(tokens.access_token, tokens.refresh_token)
    return tokens.access_token as string
  })()
  refreshFlight = { key, promise }
  const clearFlight = () => { if (refreshFlight?.promise === promise) refreshFlight = null }
  void promise.then(clearFlight, clearFlight)
  return promise
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const token = getStoredToken()
  const initialRefresh = typeof window !== 'undefined' ? localStorage.getItem('smartcard_refresh_token') : null
  const headers = new Headers(options.headers)
  const hasBody = options.body !== undefined && options.body !== null
  if (hasBody && !headers.has('Content-Type') && !(typeof FormData !== 'undefined' && options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) headers.set('Authorization', 'Bearer ' + token)
  const url = buildApiUrl(path)
  let response = await resilientFetch(url, { ...options, headers })
  if (response.status === 401 && initialRefresh && typeof window !== 'undefined' &&
      !/^\/auth\/(login|register|refresh|passkeys\/login)(?:$|[/?])/.test(path)) {
    const currentRefresh = localStorage.getItem('smartcard_refresh_token')
    const latest = getStoredToken()
    const rotated = Boolean(latest && latest !== token)
    // Same refresh token: reuse a newer access token or renew once. Different refresh token: another
    // request already renewed, so retry only if the new token is for the same account, never for
    // a different account that signed in meanwhile.
    const renewed = currentRefresh === initialRefresh
      ? (rotated ? latest : await refreshAccess(initialRefresh))
      : (rotated && isSameAccount(token, latest) ? latest : null)
    if (renewed && !options.signal?.aborted) {
      headers.set('Authorization', 'Bearer ' + renewed)
      response = await resilientFetch(url, { ...options, headers })
    }
  }
  if (!response.ok) {
    let detail = 'Request failed (' + response.status + ')'
    try {
      const error = await response.json()
      detail = describeErrorDetail(error.detail) ?? detail
    } catch { /* use safe status description */ }
    throw new ApiError(response.status, detail)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}
