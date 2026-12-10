import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { GET } from './route'

const requireFromHere = createRequire(import.meta.url)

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
  it('configures Strict-Transport-Security HSTS header on app routes', async () => {
    const nextConfig = requireFromHere('../../../../next.config.js') as {
      headers: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>>
    }
    const rules = await nextConfig.headers()
    const hstsRule = rules.find((rule) =>
      rule.headers.some((h) => h.key === 'Strict-Transport-Security')
    )
    expect(hstsRule).toBeDefined()
    const hsts = hstsRule?.headers.find((h) => h.key === 'Strict-Transport-Security')
    expect(hsts?.value).toBe('max-age=63072000; includeSubDomains; preload')
  })
})
