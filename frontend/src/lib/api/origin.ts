// Local development and isolated CI can use loopback. A hosted browser must
// never interpret its own localhost as the production payment service.
export function resolveApiBase(raw: string | undefined, hosted: boolean): string {
  const value = raw?.trim().replace(/\/+$/, '')
  if (!hosted) return value || 'http://localhost:8000'
  if (!value) throw new Error('Set NEXT_PUBLIC_API_URL for cloud builds')
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      /^(localhost\.?|127\.|0\.0\.0\.0$|\[::1\]$)/i.test(url.hostname)) {
    throw new Error('The cloud API requires a public HTTPS base URL')
  }
  return value
}

export const API_BASE_URL = resolveApiBase(
  process.env.NEXT_PUBLIC_API_URL,
  process.env.NEXT_PUBLIC_HOSTED_BUILD === '1'
)
