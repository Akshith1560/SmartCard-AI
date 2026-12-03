import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('visual-evidence', { recursive: true })
import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const paths = []
  let matrixAttempts = 0
  await page.route('**/api/v1/**', async route => {
    const req = route.request()
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS', 'access-control-allow-headers': '*' }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const path = new URL(req.url()).pathname
    paths.push(path)
    if (path.endsWith('/compatibility-matrix') && ++matrixAttempts > 1) {
      // Deliberately isolated browser fixture, never part of production data.
      return route.fulfill({ status: 200, headers, json: { benefit_types: ['Test benefit'], matrix: [{ benefit: 'Test benefit', cells: [{ status: 'SELF', note: 'Fixture only' }] }] } })
    }
    return route.fulfill({ status: 503, headers, json: { detail: 'Intentional test outage' } })
  })
  await page.goto('http://127.0.0.1:3000/financial-lab')
  const matrix = page.getByRole('tab', { name: 'Compatibility & Fees' })
  await matrix.click()
  await page.getByText('Information unavailable', { exact: true }).first().waitFor()
  assert(!paths.some(path => path.endsWith('/efficiency-report')), 'Unvisited tab must not load')
  const card = page.getByRole('heading', { name: 'Benefits Compatibility Matrix' }).locator('..')
  await card.getByRole('button', { name: 'Try again' }).click()
  await card.getByText('Test benefit', { exact: true }).first().waitFor()
  console.log('PASS: independent error state, retry, and lazy tab loading')

  await page.goto('http://127.0.0.1:3000/price-intel')
  const slider = page.getByRole('slider', { name: 'Pack A price' })
  await slider.waitFor()
  await slider.focus()
  await slider.press('Home')
  assert.equal(await slider.inputValue(), '1', 'Native keyboard minimum must remain usable')
  await slider.scrollIntoViewIfNeeded()
  const box = await slider.boundingBox()
  assert(box)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForFunction(() => document.querySelector('.smart-range[data-dragging] .lg-range-thumb')?.getBoundingClientRect().width >= 50)
  await page.screenshot({path: 'visual-evidence/slider-expanded.png'})
  await page.mouse.move(box.x + box.width * .7, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await page.waitForFunction(() => !document.querySelector('.smart-range[data-dragging]'))
  await page.screenshot({path: 'visual-evidence/slider-resting.png'})
  console.log('PASS: slider expands on press and resets on release')

  const first = page.getByRole('tab', { name: 'Unit & Promo Truth' })
  const second = page.getByRole('tab', { name: 'Bundle & GST/Fee' })
  await first.scrollIntoViewIfNeeded()
  const from = await first.boundingBox(), to = await second.boundingBox()
  assert(from && to)
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 })
  assert.equal(await first.getAttribute('aria-selected'), 'true', 'Drag preview must not switch content before release')
  await page.screenshot({path: 'visual-evidence/segment-dragging.png'})
  await page.mouse.up()
  await page.waitForFunction(() => document.querySelector('[data-segment-value="bundle_tax"]')?.getAttribute('aria-selected') === 'true')
  assert.equal(await second.getAttribute('aria-selected'), 'true')
  await second.focus()
  await second.press('ArrowLeft')
  assert.equal(await first.getAttribute('aria-selected'), 'true')
  await page.screenshot({path: 'visual-evidence/desktop-light.png', fullPage: true})
  await page.evaluate(() => localStorage.setItem('theme', 'dark'))
  await page.reload()
  await page.locator('html.dark').waitFor({state:'attached'})
  await page.screenshot({path: 'visual-evidence/desktop-dark.png', fullPage: true})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path: 'visual-evidence/mobile-dark.png', fullPage:true})
  console.log('PASS: segment drag commit and keyboard selection')
} finally {
  await browser.close()
}
