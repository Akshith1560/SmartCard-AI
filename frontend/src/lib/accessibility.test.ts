import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  MIN_TOUCH_TARGET_PX,
  RESPONSIVE_VIEWPORTS,
  computeContrastRatio,
  meetsWcagAA,
  meetsWcagAAA,
  parseRgbTriplet,
} from './accessibility'

function extractCssBlock(css: string, selectorRegex: RegExp): string {
  const match = css.match(selectorRegex)
  return match ? match[1] : ''
}

function readToken(block: string, varName: string) {
  const regex = new RegExp(`${varName}\\s*:\\s*([0-9]+\\s+[0-9]+\\s+[0-9]+)`)
  const match = block.match(regex)
  if (!match) return null
  return parseRgbTriplet(match[1])
}

describe('Bundle #62: WCAG 2.1 contrast, keyboard navigation & 320px–1440px responsive audits', () => {
  const globalsCss = fs.readFileSync(path.resolve(__dirname, '../styles/globals.css'), 'utf-8')
  const appShellSrc = fs.readFileSync(
    path.resolve(__dirname, '../components/layout/AppShell.tsx'),
    'utf-8'
  )
  const mobileDockSrc = fs.readFileSync(
    path.resolve(__dirname, '../components/layout/MobileDock.tsx'),
    'utf-8'
  )
  const sheetSrc = fs.readFileSync(
    path.resolve(__dirname, '../components/ui/Sheet.tsx'),
    'utf-8'
  )

  it('computes accurate WCAG 2.1 contrast ratios and rejects malformed RGB triplets', () => {
    expect(computeContrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 2)
    expect(computeContrastRatio([255, 255, 255], [255, 255, 255])).toBeCloseTo(1, 2)
    expect(parseRgbTriplet('29 29 31')).toEqual([29, 29, 31])
    expect(parseRgbTriplet('999 0 0')).toBeNull()
    expect(parseRgbTriplet('not-rgb')).toBeNull()
  })

  it('passes WCAG 2.1 AA contrast across Light Mode semantic text and accent tokens', () => {
    const lightBlock = extractCssBlock(globalsCss, /:root\s*\{([\s\S]*?)\n\}/)
    const bgCanvas = readToken(lightBlock, '--bg-canvas')!
    const bgSurface = readToken(lightBlock, '--bg-surface')!
    const textPrimary = readToken(lightBlock, '--text-primary')!
    const textSecondary = readToken(lightBlock, '--text-secondary')!
    const accentPrimary = readToken(lightBlock, '--accent-primary')!
    const accentOrange = readToken(lightBlock, '--accent-orange')!
    const accentRed = readToken(lightBlock, '--accent-red')!

    expect(meetsWcagAAA(textPrimary, bgSurface)).toBe(true)
    expect(meetsWcagAAA(textPrimary, bgCanvas)).toBe(true)
    expect(meetsWcagAA(textSecondary, bgSurface)).toBe(true)
    expect(meetsWcagAA(textSecondary, bgCanvas)).toBe(true)
    expect(meetsWcagAA(accentPrimary, bgSurface)).toBe(true)
    expect(meetsWcagAA(accentOrange, bgSurface)).toBe(true)
    expect(meetsWcagAA(accentRed, bgSurface)).toBe(true)
  })

  it('passes WCAG 2.1 AA contrast across Dark Mode semantic text and accent tokens', () => {
    const darkBlock = extractCssBlock(globalsCss, /\.dark\s*\{([\s\S]*?)\n\}/)
    const bgCanvas = readToken(darkBlock, '--bg-canvas')!
    const bgSurface = readToken(darkBlock, '--bg-surface')!
    const textPrimary = readToken(darkBlock, '--text-primary')!
    const textSecondary = readToken(darkBlock, '--text-secondary')!
    const accentPrimary = readToken(darkBlock, '--accent-primary')!
    const accentGreen = readToken(darkBlock, '--accent-green')!
    const accentOrange = readToken(darkBlock, '--accent-orange')!
    const accentRed = readToken(darkBlock, '--accent-red')!

    expect(meetsWcagAAA(textPrimary, bgSurface)).toBe(true)
    expect(meetsWcagAAA(textPrimary, bgCanvas)).toBe(true)
    expect(meetsWcagAA(textSecondary, bgSurface)).toBe(true)
    expect(meetsWcagAA(textSecondary, bgCanvas)).toBe(true)
    expect(meetsWcagAA(accentPrimary, bgSurface)).toBe(true)
    expect(meetsWcagAA(accentGreen, bgSurface)).toBe(true)
    expect(meetsWcagAA(accentOrange, bgSurface)).toBe(true)
    expect(meetsWcagAA(accentRed, bgSurface)).toBe(true)
  })

  it('elevates secondary text contrast further in Light and Dark High Contrast modes', () => {
    const lightBlock = extractCssBlock(globalsCss, /:root\s*\{([\s\S]*?)\n\}/)
    const darkBlock = extractCssBlock(globalsCss, /\.dark\s*\{([\s\S]*?)\n\}/)
    const lightHCBlock = extractCssBlock(globalsCss, /:root\.high-contrast\s*\{([\s\S]*?)\n\}/)
    const darkHCBlock = extractCssBlock(globalsCss, /\.dark\.high-contrast\s*\{([\s\S]*?)\n\}/)

    const lightBg = readToken(lightBlock, '--bg-surface')!
    const lightSec = readToken(lightBlock, '--text-secondary')!
    const lightHCSec = readToken(lightHCBlock, '--text-secondary')!
    expect(computeContrastRatio(lightHCSec, lightBg)).toBeGreaterThan(
      computeContrastRatio(lightSec, lightBg)
    )

    const darkBg = readToken(darkBlock, '--bg-surface')!
    const darkSec = readToken(darkBlock, '--text-secondary')!
    const darkHCSec = readToken(darkHCBlock, '--text-secondary')!
    expect(computeContrastRatio(darkHCSec, darkBg)).toBeGreaterThan(
      computeContrastRatio(darkSec, darkBg)
    )
  })

  it('enforces WCAG 2.4.1 skip link, accessible Quick Search input, and 44px mobile touch targets', () => {
    expect(appShellSrc).toContain('href="#main-content"')
    expect(appShellSrc).toContain('Skip to main content')
    expect(appShellSrc).toContain('id="main-content"')
    expect(appShellSrc).toContain('aria-label="Search SmartCard screens and workspaces"')
    expect(appShellSrc).toContain('type="search"')

    // 44px mobile touch target on Sheet close control + decorative icon hidden from AT
    expect(sheetSrc).toContain('min-w-[44px] min-h-[44px]')
    expect(sheetSrc).toContain('<X className="w-4 h-4" aria-hidden="true" />')
  })

  it('preserves 320px–1440px responsive overflow guards and touch target tokens', () => {
    expect(RESPONSIVE_VIEWPORTS[0].width).toBe(320)
    expect(RESPONSIVE_VIEWPORTS[RESPONSIVE_VIEWPORTS.length - 1].width).toBe(1440)
    expect(MIN_TOUCH_TARGET_PX).toBe(44)
    expect(globalsCss).toContain('--apple-touch-target: 44px;')
    expect(globalsCss).toContain('overflow-x: clip;')
    expect(globalsCss).toContain('.focus-ring:focus-visible')
    expect(mobileDockSrc).toContain('inset-x-2 min-[380px]:inset-x-3')
    expect(mobileDockSrc).toContain('aria-current=')
    expect(mobileDockSrc).toContain('prev === entry ? null : prev')
  })
})
