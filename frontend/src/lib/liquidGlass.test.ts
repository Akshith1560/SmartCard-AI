import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  HIGH_CONTRAST_STORAGE_KEY,
  LIQUID_SURFACE_RESAMPLE_EVENT,
  REDUCED_TRANSPARENCY_STORAGE_KEY,
  computeLensBevelGeometry,
  hydrateAccessibilitySurfacePreferences,
  resolveOpticalMode,
  setAccessibilitySurfacePreference,
} from './liquidGlass'

const ORIGINAL_WINDOW = globalThis.window
const ORIGINAL_DOCUMENT = globalThis.document

afterEach(() => {
  globalThis.window = ORIGINAL_WINDOW
  globalThis.document = ORIGINAL_DOCUMENT
})

describe('Bundle #60: Liquid Glass optical policy', () => {
  it('selects refraction on unconstrained Chromium-class browsers supporting backdrop-filter url()', () => {
    expect(
      resolveOpticalMode({
        supportsBackdropUrlFilter: true,
        constrainedDevice: false,
        reducedTransparency: false,
        highContrast: false,
        forcedColors: false,
      })
    ).toBe('refraction')
  })

  it('falls back to frosted glass on WebKit or constrained devices', () => {
    expect(
      resolveOpticalMode({
        supportsBackdropUrlFilter: false,
        constrainedDevice: false,
        reducedTransparency: false,
        highContrast: false,
      })
    ).toBe('frosted')

    expect(
      resolveOpticalMode({
        supportsBackdropUrlFilter: true,
        constrainedDevice: true,
        reducedTransparency: false,
        highContrast: false,
      })
    ).toBe('frosted')
  })

  it('forces solid opaque surfaces when reduced-transparency, high-contrast, or forced-colors is active', () => {
    expect(
      resolveOpticalMode({
        supportsBackdropUrlFilter: true,
        constrainedDevice: false,
        reducedTransparency: true,
        highContrast: false,
      })
    ).toBe('solid')

    expect(
      resolveOpticalMode({
        supportsBackdropUrlFilter: true,
        constrainedDevice: false,
        reducedTransparency: false,
        highContrast: true,
      })
    ).toBe('solid')

    expect(
      resolveOpticalMode({
        supportsBackdropUrlFilter: true,
        constrainedDevice: false,
        reducedTransparency: false,
        highContrast: false,
        forcedColors: true,
      })
    ).toBe('solid')
  })

  it('computes clamped lens bevel geometry and caps large surfaces to 384px normal maps', () => {
    const pill = computeLensBevelGeometry(200, 44, '9999px')
    expect(pill).not.toBeNull()
    expect(pill!.radius).toBe(22)
    expect(pill!.bevel).toBe(11)
    expect(pill!.resolution).toBe(1)

    const percentRadius = computeLensBevelGeometry(120, 60, '50%')
    expect(percentRadius!.radius).toBe(30)

    const largeHeader = computeLensBevelGeometry(1280, 64, '20px')
    expect(largeHeader!.resolution).toBeCloseTo(384 / 1280, 5)
    expect(largeHeader!.canvasWidth).toBe(384)
    expect(largeHeader!.canvasHeight).toBe(19)

    expect(computeLensBevelGeometry(0, 40, '12px')).toBeNull()
    expect(computeLensBevelGeometry(100, -5, '12px')).toBeNull()
  })

  it('hydrates and persists both reduced-transparency and high-contrast preferences and dispatches resample', () => {
    const store = new Map<string, string>([
      [REDUCED_TRANSPARENCY_STORAGE_KEY, 'true'],
      [HIGH_CONTRAST_STORAGE_KEY, 'true'],
    ])
    const classes = new Set<string>()
    const dispatched: string[] = []

    const mockWindow = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v)
        },
      },
      dispatchEvent: vi.fn((evt: Event) => {
        dispatched.push(evt.type)
        return true
      }),
    }
    const mockDocument = {
      documentElement: {
        classList: {
          toggle: (cls: string, force?: boolean) => {
            if (force) classes.add(cls)
            else classes.delete(cls)
            return Boolean(force)
          },
          contains: (cls: string) => classes.has(cls),
        },
      },
    }

    globalThis.window = mockWindow as unknown as Window & typeof globalThis
    globalThis.document = mockDocument as unknown as Document

    const hydrated = hydrateAccessibilitySurfacePreferences()
    expect(hydrated).toEqual({ reducedTransparency: true, highContrast: true })
    expect(classes.has('reduced-transparency')).toBe(true)
    expect(classes.has('high-contrast')).toBe(true)
    expect(dispatched).toContain(LIQUID_SURFACE_RESAMPLE_EVENT)

    setAccessibilitySurfacePreference('high-contrast', false)
    expect(classes.has('high-contrast')).toBe(false)
    expect(store.get(HIGH_CONTRAST_STORAGE_KEY)).toBe('false')
    expect(dispatched.filter((e) => e === LIQUID_SURFACE_RESAMPLE_EVENT).length).toBeGreaterThanOrEqual(2)
  })

  it('enforces light/dark rims and solid reduced-transparency/high-contrast overrides in CSS', () => {
    const globalsCss = fs.readFileSync(path.resolve(__dirname, '../styles/globals.css'), 'utf-8')
    const workspaceCss = fs.readFileSync(path.resolve(__dirname, '../styles/workspace.css'), 'utf-8')

    // Adaptive scroll glass elevation handled via CSS tokens, not conflicting inline Tailwind classes
    expect(globalsCss).toContain('.liquid-surface[data-scrolled="true"]')
    expect(globalsCss).toContain('.dark .liquid-surface[data-scrolled="true"]')

    // Solid mode, reduced-transparency, high-contrast, and forced-colors guarantees
    expect(globalsCss).toContain('.liquid-surface[data-optical-mode="solid"]')
    expect(globalsCss).toContain('html.reduced-transparency')
    expect(globalsCss).toContain('html.high-contrast')
    expect(globalsCss).toContain('(forced-colors: active)')

    // Light & dark optical header rims + accessibility overrides
    expect(workspaceCss).toContain('.apple-glass-header-rim')
    expect(workspaceCss).toContain('.dark .apple-glass-header-rim')
    expect(workspaceCss).toContain('html:is(.high-contrast,.reduced-transparency) .apple-glass-header-rim')
    expect(workspaceCss).toContain('html.dark:is(.high-contrast,.reduced-transparency) .apple-glass-header-rim')
  })
})
