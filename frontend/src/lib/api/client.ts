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

interface RequestScope {
  signal: AbortSignal
  isTimedOut: () => boolean
  isUpstreamAborted: () => boolean
  abortError: () => unknown
  cleanup: () => void
}

function makeAbortError(reason: unknown): unknown {
  if (reason !== undefined) return reason
  if (typeof DOMException !== 'undefined') {
    return new DOMException('The operation was aborted.', 'AbortError')
  }
  const err = new Error('The operation was aborted.')
  err.name = 'AbortError'
  return err
}

function createRequestScope(upstream?: AbortSignal | null): RequestScope {
  const controller = new AbortController()
  const forwardAbort = () => controller.abort(upstream?.reason)
  if (upstream?.aborted) forwardAbort()
  else upstream?.addEventListener('abort', forwardAbort, { once: true })
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    clearTimeout(timer)
    upstream?.removeEventListener('abort', forwardAbort)
  }
  return {
    signal: controller.signal,
    isTimedOut: () => timedOut,
    isUpstreamAborted: () => Boolean(upstream?.aborted),
    abortError: () => makeAbortError(upstream?.reason),
    cleanup,
  }
}

async function readJsonBounded(response: Response, scope: RequestScope): Promise<unknown> {
  if (scope.isTimedOut()) {
    throw new ApiError(408, 'The service took too long to respond. Please retry.')
  }
  if (scope.isUpstreamAborted()) {
    throw scope.abortError()
  }
  let onAbort: (() => void) | undefined
  const abortPromise = new Promise<never>((_, reject) => {
    onAbort = () => {
      if (scope.isTimedOut()) {
        reject(new ApiError(408, 'The service took too long to respond. Please retry.'))
      } else {
        reject(scope.abortError())
      }
    }
    scope.signal.addEventListener('abort', onAbort, { once: true })
  })
  try {
    return await Promise.race([response.json(), abortPromise])
  } catch (error) {
    if (scope.isTimedOut()) {
      throw new ApiError(408, 'The service took too long to respond. Please retry.')
    }
    if (scope.isUpstreamAborted()) {
      throw scope.abortError()
    }
    throw error
  } finally {
    if (onAbort) scope.signal.removeEventListener('abort', onAbort)
  }
}

interface BoundedFetchResult {
  response: Response
  scope: RequestScope
}

async function boundedFetch(url: string, options: RequestInit): Promise<BoundedFetchResult> {
  const scope = createRequestScope(options.signal)
  try {
    const response = await fetch(url, { ...options, signal: scope.signal })
    return { response, scope }
  } catch (error) {
    const timedOut = scope.isTimedOut()
    const upstreamAborted = scope.isUpstreamAborted()
    const abortErr = upstreamAborted ? scope.abortError() : error
    scope.cleanup()
    if (timedOut) {
      throw new ApiError(408, 'The service took too long to respond. Please retry.')
    }
    if (upstreamAborted) throw abortErr
    throw new ApiError(0, 'Unable to reach the SmartCard service. Check your connection and retry.')
  }
}

/**
 * Executes `boundedFetch` with bounded cold-start retries for idempotent GET/HEAD requests
 * or explicitly opted-in read-only calculation POST requests receiving transient Railway
 * wake-up gateway responses (502/503/504).
 */
async function resilientFetch(url: string, options: ApiRequestOptions): Promise<BoundedFetchResult> {
  const { retryOnColdStart, ...fetchOptions } = options
  const allowRetry = isIdempotentMethod(fetchOptions.method) || retryOnColdStart === true
  let current = await boundedFetch(url, fetchOptions)

  if (allowRetry && COLD_START_RETRY_STATUSES.has(current.response.status)) {
    setConnectionState('waking')
    try {
      for (let attempt = 0; attempt < COLD_START_BACKOFF_MS.length; attempt += 1) {
        if (fetchOptions.signal?.aborted) break
        current.scope.cleanup()
        await waitWithAbort(COLD_START_BACKOFF_MS[attempt], fetchOptions.signal)
        current = await boundedFetch(url, fetchOptions)
        if (!COLD_START_RETRY_STATUSES.has(current.response.status)) break
      }
    } catch (error) {
      current.scope.cleanup()
      throw error
    } finally {
      setConnectionState('online')
    }
  } else if (current.response.ok || current.response.status < 500) {
    setConnectionState('online')
  }
  return current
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
    const { response, scope } = await boundedFetch(buildApiUrl('/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: key }),
    })
    try {
      // Never replace a newer login or resurrect a signed-out session.
      if (localStorage.getItem('smartcard_refresh_token') !== key) return null
      if (response.status === 401 || response.status === 403) {
        clearStoredTokens()
        return null
      }
      if (!response.ok) throw new ApiError(response.status, 'Session renewal is temporarily unavailable.')
      const tokens = (await readJsonBounded(response, scope)) as Record<string, unknown>
      if (typeof tokens?.access_token !== 'string' || typeof tokens?.refresh_token !== 'string') {
        throw new ApiError(502, 'Invalid session renewal response.')
      }
      setStoredTokens(tokens.access_token, tokens.refresh_token)
      return tokens.access_token
    } finally {
      scope.cleanup()
    }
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
  let current = await resilientFetch(url, { ...options, headers })
  try {
    if (current.response.status === 401 && initialRefresh && typeof window !== 'undefined' &&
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
        current.scope.cleanup()
        headers.set('Authorization', 'Bearer ' + renewed)
        current = await resilientFetch(url, { ...options, headers })
      }
    }
    if (current.scope.isUpstreamAborted()) {
      throw current.scope.abortError()
    }
    if (!current.response.ok) {
      let detail = 'Request failed (' + current.response.status + ')'
      try {
        const error = (await readJsonBounded(current.response, current.scope)) as Record<string, unknown>
        detail = describeErrorDetail(error?.detail) ?? detail
      } catch (bodyErr) {
        if (current.scope.isTimedOut() || current.scope.isUpstreamAborted()) {
          throw bodyErr
        }
        /* use safe status description */
      }
      throw new ApiError(current.response.status, detail)
    }
    if (current.response.status === 204) return undefined as T
    return (await readJsonBounded(current.response, current.scope)) as T
  } finally {
    current.scope.cleanup()
  }
}
