import { createRequire } from 'node:module'
import { afterEach, describe, expect, it } from 'vitest'
import { GET } from './route'

const requireFromHere = createRequire(import.meta.url)

afterEach(() => {
  delete process.env.HSTS_INCLUDE_SUBDOMAINS
  delete process.env.HSTS_PRELOAD
})

describe('GET /api/health', () => {
  it('returns 200 healthy JSON with no-store cache headers', async () => {
    const res = GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toContain('no-store')

    const body = await res.json()
    expect(body.status).toBe('healthy')
    expect(body.service).toBe('SmartCard AI Frontend')
    expect(typeof body.version).toBe('string')
    expect(typeof body.git_sha).toBe('string')
  })
})

describe('next.config.js security headers', () => {
  const loadHeaders = async () => {
    const configPath = requireFromHere.resolve('../../../../next.config.js')
    delete requireFromHere.cache[configPath]
    const nextConfig = requireFromHere('../../../../next.config.js') as {
      headers: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>>
    }
    return nextConfig.headers()
  }

  it('configures domain-safe Strict-Transport-Security HSTS header by default', async () => {
    const rules = await loadHeaders()
    const hstsRule = rules.find((rule) =>
      rule.headers.some((h) => h.key === 'Strict-Transport-Security')
    )
    expect(hstsRule).toBeDefined()
    const headers = Object.fromEntries(hstsRule!.headers.map((h) => [h.key, h.value]))
    expect(headers['Strict-Transport-Security']).toBe('max-age=63072000')
    expect(headers['X-Frame-Options']).toBe('DENY')
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=(), payment=()')
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin')
    expect(headers['Cross-Origin-Resource-Policy']).toBe('same-site')
    expect(headers['X-Permitted-Cross-Domain-Policies']).toBe('none')
  })

  it('supports opt-in includeSubDomains and preload for custom domains', async () => {
    process.env.HSTS_INCLUDE_SUBDOMAINS = 'true'
    process.env.HSTS_PRELOAD = 'true'
    const rules = await loadHeaders()
    const hstsRule = rules.find((rule) =>
      rule.headers.some((h) => h.key === 'Strict-Transport-Security')
    )
    const hsts = hstsRule?.headers.find((h) => h.key === 'Strict-Transport-Security')
    expect(hsts?.value).toBe('max-age=63072000; includeSubDomains; preload')
  })

  it('disables runtime image optimization for sharp-free standalone builds', async () => {
    const configPath = requireFromHere.resolve('../../../../next.config.js')
    delete requireFromHere.cache[configPath]
    const nextConfig = requireFromHere('../../../../next.config.js') as {
      images?: { unoptimized?: boolean; remotePatterns?: unknown[] }
    }
    expect(nextConfig.images?.unoptimized).toBe(true)
    expect(nextConfig.images?.remotePatterns).toEqual([])
  })

  it('preserves private, no-store caching on authenticated and sensitive routes', async () => {
    const rules = await loadHeaders()
    const sensitiveRule = rules.find((rule) => rule.source.includes('dashboard') && rule.source.includes('auth'))
    expect(sensitiveRule).toBeDefined()
    const cacheHeader = sensitiveRule?.headers.find((h) => h.key === 'Cache-Control')
    expect(cacheHeader?.value).toContain('private')
    expect(cacheHeader?.value).toContain('no-store')
  })
})
