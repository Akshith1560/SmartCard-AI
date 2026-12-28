#!/usr/bin/env node
/**
 * SmartCard AI — Genuine 168-Case Cross-Device Browser Release Gate
 * 4 Viewports (Desktop 1440x900, Tablet 768x1024, Mobile 390x844, Compact Mobile 375x667)
 * x 2 Themes (light, dark) x 21 Core Routes = 168 cases.
 *
 * Includes Automatic Overlap Detection via getBoundingClientRect(), computed visibility,
 * and document.elementsFromPoint() hit-testing to catch obscured interactive controls.
 */
import fs from 'node:fs'
import path from 'node:path'

const BASE_URL = (process.env.GATE_BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '')
const API_URL = (process.env.GATE_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')
const BROWSER_ENGINE = process.env.GATE_BROWSER || 'chromium' // 'chromium' | 'webkit'

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900, hasTouch: false },
  { name: 'tablet-768', width: 768, height: 1024, hasTouch: true },
  { name: 'mobile-390', width: 390, height: 844, hasTouch: true },
  { name: 'mobile-375', width: 375, height: 667, hasTouch: true },
]

const THEMES = ['light', 'dark']

const ROUTES = [
  '/',
  '/dashboard',
  '/analyse',
  '/wallet',
  '/wallet/add',
  '/card-catalog',
  '/offers',
  '/rewards',
  '/emi',
  '/analytics',
  '/analytics/missed',
  '/checkout-lab',
  '/financial-lab',
  '/price-intel',
  '/records-safety',
  '/trust',
  '/ecosystem',
  '/learn',
  '/ai-agents',
  '/settings',
  '/auth',
]

function buildCorsHeaders(requestHeaders, allowedOrigin) {
  const requestOrigin = requestHeaders?.['origin']
  const origin = requestOrigin === allowedOrigin ? requestOrigin : allowedOrigin
  const requestedHeaders = requestHeaders?.['access-control-request-headers']
  const allowHeaders = requestedHeaders
    ? `Authorization, Content-Type, Accept, Cache-Control, Pragma, ${requestedHeaders}`
    : 'Authorization, Content-Type, Accept, Cache-Control, Pragma'

  return {
    'access-control-allow-origin': origin,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'access-control-allow-headers': allowHeaders,
    'access-control-max-age': '600',
    vary: 'Origin, Access-Control-Request-Headers',
    'cache-control': 'private, no-store, max-age=0, must-revalidate',
  }
}

function buildCiApiResponse(pathname) {
  if (pathname === '/health' || pathname === '/health/ready' || pathname === '/api/v1/health') {
    return {
      status: 200,
      body: {
        status: pathname === '/health/ready' ? 'ready' : 'healthy',
        service: 'SmartCard AI',
        database: 'connected',
        version: '2.0.0',
      },
    }
  }
  if (pathname === '/api/v1/nextgen/platform/integration-health') {
    return {
      status: 200,
      body: {
        overall_platform_health: 'OPERATIONAL',
        unresolved_offer_conflicts: 0,
        services: [{ name: 'core-api', status: 'OPERATIONAL' }],
      },
    }
  }
  if (pathname === '/api/v1/ecosystem-ai/parse-query') {
    return {
      status: 200,
      body: {
        intent: 'optimize',
        parsed: { merchant: 'Amazon', amount: 5000, category: 'shopping' },
      },
    }
  }
  if (pathname === '/api/v1/banks' || pathname === '/api/v1/card-products') {
    return { status: 200, body: [] }
  }
  if (pathname === '/api/v1/offers') {
    return { status: 200, body: { items: [], total: 0, page: 1, page_size: 20 } }
  }
  if (pathname === '/api/v1/auth/capabilities') {
    return {
      status: 200,
      body: {
        passkeys_enabled: true,
        totp_enabled: true,
        email_auth_enabled: false,
        google_oauth_enabled: false,
        github_oauth_enabled: false,
        recovery_codes_enabled: true,
        quick_pin_enabled: true,
        api_keys_enabled: true,
        guest_mode_enabled: true,
      },
    }
  }
  if (pathname === '/api/v1/auth/security/overview') {
    return json({
      email: 'demo@smartcard.ai',
      is_guest: false,
      requires_strong_auth: false,
      is_pin_session: false,
      password: { configured: true },
      quick_pin: { enabled: false, updated_at: null, failed_attempts: 0, max_attempts: 5, is_locked: false, lockout_remaining_seconds: 0 },
      totp: { enabled: false, pending_setup: false, enforced_on_login: true, encrypted_at_rest: true },
      passkeys: { count: 0 },
      phone_sms: { phone: null, verified: false, provider_configured: false, sms_login_available: false, provider_name: null },
      email_auth: { provider_configured: false, available: false, provider_name: null },
      oauth: { google_configured: false, github_configured: false },
      recovery_codes: { remaining: 0 },
      sessions: { active_count: 1, current_session_id: 'stub-session' },
      api_keys: { active_count: 0 },
    })
  }
  if (pathname === '/api/v1/auth/sessions') {
    return json({ items: [] })
  }
  if (pathname === '/api/v1/auth/passkeys') {
    return json({ items: [] })
  }
  if (pathname === '/api/v1/auth/totp/status') {
    return json({ enabled: false, pending_setup: false, enforced_on_login: true, encrypted_at_rest: true })
  }
  if (pathname === '/api/v1/auth/pin/status') {
    return {
      status: 200,
      body: {
        enabled: false,
        updated_at: null,
        failed_attempts: 0,
        max_attempts: 5,
        is_locked: false,
        locked_until: null,
        lockout_remaining_seconds: 0,
        requires_strong_auth: false,
        is_guest: false,
      },
    }
  }
  return {
    status: 503,
    body: { detail: 'CI release-gate offline API stub' },
  }
}

async function main() {
  const { chromium, webkit } = await import('playwright')
  const launcher = BROWSER_ENGINE === 'webkit' ? webkit : chromium
  const browser = await launcher.launch({ headless: true })
  const allowedOrigin = new URL(BASE_URL).origin

  const report = {
    engine: BROWSER_ENGINE,
    baseUrl: BASE_URL,
    totalCases: VIEWPORTS.length * THEMES.length * ROUTES.length,
    passed: 0,
    failed: 0,
    failures: [],
  }

  try {
    for (const vp of VIEWPORTS) {
      for (const theme of THEMES) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          hasTouch: vp.hasTouch,
          colorScheme: theme,
        })
        await context.addInitScript((t) => {
          try {
            if (window.location.origin && window.location.origin !== 'null') {
              window.localStorage.setItem('theme', t)
            }
          } catch {
            // WebKit blocks localStorage on opaque/about:blank origins during init scripts
          }
        }, theme)

        // Fulfill local CI backend requests with strict CORS + privacy headers so WebKit
        // evaluates real cross-origin responses (including cache: 'no-store' preflights) cleanly.
        await context.route(`${API_URL}/**`, async (route) => {
          const req = route.request()
          const headers = buildCorsHeaders(req.headers(), allowedOrigin)
          if (req.method() === 'OPTIONS') {
            await route.fulfill({ status: 204, headers })
            return
          }
          const { pathname } = new URL(req.url())
          const mock = buildCiApiResponse(pathname)
          await route.fulfill({
            status: mock.status,
            contentType: 'application/json',
            headers,
            body: JSON.stringify(mock.body),
          })
        })

        for (const route of ROUTES) {
          // Use a fresh isolated Page per route so background RSC prefetches and API calls
          // from route N-1 are never aborted mid-flight into route N's WebKit pageerror channel.
          const page = await context.newPage()
          const errors = []
          const onPageError = (err) => errors.push(`pageerror: ${err.message}`)
          const onConsole = (msg) => {
            if (msg.type() === 'error') {
              const txt = msg.text()
              if (txt.includes('Hydration') || txt.includes('hydration') || txt.includes('did not match')) {
                errors.push(`hydration: ${txt}`)
              }
            }
          }
          page.on('pageerror', onPageError)
          page.on('console', onConsole)

          try {
            await page.goto(`${BASE_URL}${route}`, { waitUntil: 'load', timeout: 20_000 })
            await page.waitForLoadState('networkidle', { timeout: 1_500 }).catch(() => {})
            await page.waitForTimeout(200)

            const audit = await page.evaluate(() => {
              const docOverflow = document.documentElement.scrollWidth - window.innerWidth
              const obscured = []
              const controls = Array.from(
                document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, [role="tab"]')
              )

              for (const el of controls) {
                if (el.getAttribute('aria-hidden') === 'true' || el.classList.contains('sr-only')) {
                  continue
                }
                const style = window.getComputedStyle(el)
                if (
                  style.display === 'none' ||
                  style.visibility === 'hidden' ||
                  parseFloat(style.opacity) < 0.1 ||
                  style.pointerEvents === 'none'
                ) {
                  continue
                }
                const rect = el.getBoundingClientRect()
                if (rect.width < 12 || rect.height < 12) continue
                if (
                  rect.bottom <= 4 ||
                  rect.top >= window.innerHeight - 4 ||
                  rect.right <= 4 ||
                  rect.left >= window.innerWidth - 4
                ) {
                  continue
                }
                const cx = Math.min(window.innerWidth - 2, Math.max(2, rect.left + rect.width / 2))
                const cy = Math.min(window.innerHeight - 2, Math.max(2, rect.top + rect.height / 2))
                const stack = document.elementsFromPoint(cx, cy)
                if (!stack.length) continue
                const topEl = stack[0]
                const isSelfOrChild = el === topEl || el.contains(topEl) || topEl.contains(el)
                if (!isSelfOrChild) {
                  // Allow sticky header/bottom dock intentionally floating over scrolled page content
                  const topNav = topEl.closest('header, nav, [role="dialog"], .apple-glass-header-rim')
                  const selfInNav = Boolean(el.closest('header, nav, [role="dialog"], .apple-glass-header-rim'))
                  if (topNav && !selfInNav) continue
                  obscured.push({
                    label: (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 40),
                    blocker: `${topEl.tagName.toLowerCase()}.${String(topEl.className || '').slice(0, 40)}`,
                  })
                }
              }

              return {
                docOverflow,
                obscured: obscured.slice(0, 5),
              }
            })

            const caseIssues = [...errors]
            if (audit.docOverflow > 2) {
              caseIssues.push(`horizontal-overflow: +${audit.docOverflow}px`)
            }
            if (audit.obscured.length > 0) {
              caseIssues.push(`obscured-controls: ${JSON.stringify(audit.obscured)}`)
            }

            if (caseIssues.length === 0) {
              report.passed += 1
            } else {
              report.failed += 1
              report.failures.push({ viewport: vp.name, theme, route, issues: caseIssues })
            }
          } catch (err) {
            report.failed += 1
            report.failures.push({ viewport: vp.name, theme, route, issues: [String(err)] })
          } finally {
            page.off('pageerror', onPageError)
            page.off('console', onConsole)
            await page.close()
          }
        }
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }

  const outDir = path.join(process.cwd(), 'release-reports')
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, `browser-gate-${BROWSER_ENGINE}.json`), JSON.stringify(report, null, 2))
  console.log(`[${BROWSER_ENGINE}] Cross-Device Release Gate: ${report.passed}/${report.totalCases} passed, ${report.failed} failed`)
  if (report.failed > 0) {
    console.error(JSON.stringify(report.failures.slice(0, 10), null, 2))
    process.exit(1)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
