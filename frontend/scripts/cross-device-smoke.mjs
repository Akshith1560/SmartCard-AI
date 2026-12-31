import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, firefox, webkit, devices } from 'playwright'
const engine = process.env.TEST_ENGINE || 'chromium'
const browserType = { chromium, firefox, webkit }[engine]
assert(browserType, 'Unknown engine')
const profiles = {
  chromium: [
    ['compact-phone', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
    ['android-phone', { ...devices['Pixel 7'] }],
    ['android-landscape', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
    ['desktop', { viewport: { width: 1440, height: 900 } }],
  ],
  firefox: [
    ['small-desktop', { viewport: { width: 1024, height: 768 } }],
    ['wide-desktop', { viewport: { width: 1920, height: 1080 } }],
  ],
  webkit: [
    ['ios-phone', { ...devices['iPhone 13'] }],
    ['tablet-portrait', { ...devices['iPad Mini'] }],
    ['tablet-landscape', { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }],
    ['safari-desktop', { viewport: { width: 1440, height: 900 } }],
  ],
}[engine]
const routes = ['/', '/auth', '/auth/recover', '/dashboard', '/wallet', '/card-catalog',
  '/analyse', '/offers', '/analytics', '/ai-agents', '/ecosystem', '/price-intel',
  '/financial-lab', '/records-safety', '/rewards', '/settings']
const results = []
const dir = 'cross-device-evidence'
await mkdir(dir, { recursive: true })
const browser = await browserType.launch({ headless: true })
const headers = {
  'access-control-allow-origin': 'http://127.0.0.1:3000',
  'access-control-allow-credentials': 'true',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'access-control-allow-headers': 'Authorization, Content-Type, Accept, Cache-Control, Pragma',
  'vary': 'Origin',
}
try {
  for (const [name, options] of profiles) {
    const { defaultBrowserType, ...contextOptions } = options
    const theme = name.includes('desktop') ? 'light' : 'dark'
    const context = await browser.newContext({ ...contextOptions, reducedMotion: 'reduce',
      colorScheme: theme, serviceWorkers: 'block' })
    await context.addInitScript(() => {
      try { localStorage.setItem('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') } catch {}
      window.__audit = { lcp: null, cls: null }
      try {
        new PerformanceObserver(list => {
          for (const e of list.getEntries()) window.__audit.lcp = Math.round(e.startTime)
        }).observe({ type: 'largest-contentful-paint', buffered: true })
      } catch {}
      try {
        if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
          window.__audit.cls = 0
          new PerformanceObserver(list => {
            for (const e of list.getEntries()) if (!e.hadRecentInput) window.__audit.cls += e.value
          }).observe({ type: 'layout-shift', buffered: true })
        }
      } catch {}
    })
    await context.route(
      u => !(u.hostname === '127.0.0.1' && u.port === '3000') && u.protocol !== 'data:' && u.protocol !== 'blob:',
      async route => {
        const req = route.request(), u = new URL(req.url())
        if (u.hostname === '127.0.0.1' && u.port === '8000') {
          const corsHeaders = {
            ...headers,
            'access-control-allow-origin': req.headers()['origin'] || 'http://127.0.0.1:3000',
            ...(req.headers()['access-control-request-headers']
              ? { 'access-control-allow-headers': req.headers()['access-control-request-headers'] }
              : {}),
          }
          if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: corsHeaders })
          if (u.pathname.endsWith('/assistant/chat')) return route.fulfill({ status: 200, headers: corsHeaders,
            json: { reply: '**Fixture response**\n' + 'Synthetic layout test sentence. '.repeat(90),
              intent: 'test', recommendations: null, knowledge: { mode: 'test_fixture', retrieved_at: '2026-12-08T00:00:00Z', sources: [] } } })
          if (u.pathname.endsWith('/assistant/capabilities')) return route.fulfill({ status: 200, headers: corsHeaders, json: { connected_ai_configured: false, shopping_search_configured: false, public_reference_available: true } })
          if (u.pathname.endsWith('/auth/me')) return route.fulfill({ status: 401, headers: corsHeaders, json: { detail: 'Fixture guest' } })
          return route.fulfill({ status: 503, headers: corsHeaders, json: { detail: 'Intentional isolated test outage' } })
        }
        return route.abort()
      }
    )
    for (const path of routes) {
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      const errors = []
      page.on('pageerror', error => errors.push(error.message.slice(0, 160)))
      const result = { engine, profile: name, path, theme }
      try {
        const response = await page.goto('http://127.0.0.1:3000' + path, { waitUntil: 'load', timeout: 25000 })
        result.status = response?.status()
        await page.locator('body').waitFor({ state: 'visible' })
        await page.waitForTimeout(350)
        result.metrics = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0]
          return { width: innerWidth, documentWidth: document.documentElement.scrollWidth,
            overflowPx: Math.max(0, document.documentElement.scrollWidth - innerWidth),
            loadMs: Math.round(nav?.loadEventEnd || 0),
            domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd || 0),
            lcpMs: window.__audit?.lcp ?? null, clsApprox: window.__audit?.cls ?? null,
            transferredBytes: performance.getEntriesByType('resource').reduce((a, r) => a + (r.transferSize || 0), 0) }
        })
        assert(result.status && result.status < 400, 'Document HTTP failure')
        assert.equal(errors.length, 0, 'Uncaught page error: ' + errors.join('; '))
        assert(result.metrics.overflowPx <= 2, 'Document horizontal overflow: ' + result.metrics.overflowPx + 'px')
        if (path === '/') {
          const shelf = await page.locator('#shelf-cards').evaluate(title => {
            const section = title.closest('section')
            const card = section.querySelector('.data-card').getBoundingClientRect()
            return {
              title: title.getBoundingClientRect().left,
              caption: title.nextElementSibling.getBoundingClientRect().left,
              left: card.left,
              right: document.documentElement.clientWidth - card.right,
              mobile: matchMedia('(max-width: 639px)').matches,
            }
          })
          assert(shelf.left >= 15, 'Featured card needs a page gutter')
          assert(Math.abs(shelf.left - shelf.title) < 1, 'Featured heading is misaligned')
          assert(Math.abs(shelf.left - shelf.caption) < 1, 'Featured caption is misaligned')
          if (shelf.mobile) assert(Math.abs(shelf.left - shelf.right) < 1, 'Uneven mobile gutters')
        }
        if (path === '/analyse') {
          const tab = page.getByRole('tab', { name: 'Assistant', exact: true })
          await tab.click()
          const log = page.getByRole('log', { name: 'Assistant conversation' })
          await log.waitFor()
          const input = page.getByRole('textbox', { name: 'Ask the payment assistant' })
          await input.fill('Synthetic responsive layout test')
          await input.press('Enter')
          await log.getByText('Fixture response').waitFor()
          await page.waitForFunction(() => {
            const el = document.querySelector('[role="log"]')
            return el && el.scrollHeight - el.scrollTop - el.clientHeight < 10
          }, null, { timeout: 8000 })
          await tab.focus()
          await tab.press('ArrowLeft')
          assert.equal(await page.getByRole('tab', { name: 'Form', exact: true }).getAttribute('aria-selected'), 'true')
        }
        if (path === '/ecosystem') {
          const tabs = page.getByRole('tablist', { name: 'Ecosystem innovations' })
          await tabs.waitFor()
          const selected = tabs.getByRole('tab', { selected: true })
          await selected.focus()
          await selected.press('End')
          const last = tabs.getByRole('tab').last()
          assert.equal(await last.getAttribute('aria-selected'), 'true')
          await page.waitForTimeout(300)
          const visible = await last.evaluate(el => {
            const outer = el.closest('[data-segment-viewport]')
            const a = el.getBoundingClientRect(), b = outer?.getBoundingClientRect()
            return !!b && a.left >= b.left - 3 && a.right <= b.right + 3
          })
          assert(visible, 'Selected tab not visible in scroll viewport')
        }
        assert.equal(errors.length, 0, 'Uncaught interaction error: ' + errors.join('; '))
        result.pass = true
        if (['/analyse', '/ecosystem', '/wallet'].includes(path)) await page.screenshot({ path: dir + '/' + name + path.replaceAll('/', '-') + '.png' })
      } catch (error) {
        result.pass = false
        result.error = String(error.message || error).slice(0, 300)
        await page.screenshot({ path: dir + '/' + name + (path === '/' ? '-home' : path.replaceAll('/', '-')) + '-failure.png' }).catch(() => {})
      } finally {
        await page.close().catch(() => {})
      }
      results.push(result)
      console.log('DEVICE_RESULT ' + JSON.stringify(result))
    }
    await context.close()
  }
} finally {
  await browser.close()
  await writeFile(dir + '/results.json', JSON.stringify(results, null, 2))
}
const passed = results.filter(r => r.pass).length
console.log('DEVICE_SUMMARY ' + JSON.stringify({ engine, cases: results.length, passed, failed: results.length - passed }))
assert.equal(passed, results.length, 'Cross-device release checks failed')
