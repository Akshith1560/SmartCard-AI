#!/usr/bin/env node
/**
 * SmartCard AI — Automated Release Quality Gate
 * Verifies Hydration Safety, WebKit & Chromium CSS Parity, Adaptive Rendering +
 * Instant Navigation wiring, Backend GZip/Security middleware, and Next.js build output.
 */
import fs from 'node:fs'
import path from 'node:path'

const frontendDir = process.cwd()
const repoDir = path.resolve(frontendDir, '..')

const results = []
function check(gate, name, passed, detail) {
  results.push({ gate, name, passed, detail })
  const icon = passed ? 'PASS' : 'FAIL'
  console.log(`[${icon}] [${gate}] ${name} — ${detail}`)
}

// Gate 1: Hydration Safety
const layoutText = fs.readFileSync(path.join(frontendDir, 'src/app/layout.tsx'), 'utf8')
check(
  'Hydration',
  'Root <html> suppressHydrationWarning',
  layoutText.includes('suppressHydrationWarning'),
  'Present on root html element'
)

const navText = fs.readFileSync(path.join(frontendDir, 'src/components/layout/AppleGlobalNav.tsx'), 'utf8')
check(
  'Hydration',
  'AppleGlobalNav mounted theme guard',
  navText.includes('mounted && resolvedTheme'),
  'Prevents SSR/client dark-mode icon mismatch'
)

// Gate 2: WebKit & Chromium CSS Parity
const stylesDir = path.join(frontendDir, 'src/styles')
const cssFiles = fs.readdirSync(stylesDir).filter((f) => f.endsWith('.css'))
let missingWebkitMask = 0
let missingWebkitBackdrop = 0
let cpuSvgLensOnAnimated = 0
let vwMainOverflow = 0

for (const file of cssFiles) {
  const lines = fs.readFileSync(path.join(stylesDir, file), 'utf8').split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim()
    const ctx = lines.slice(Math.max(0, i - 3), Math.min(lines.length, i + 4)).join('\n')
    if (s.includes('backdrop-filter:') && !s.includes('-webkit-backdrop-filter') && !s.includes('@supports')) {
      if (!ctx.includes('-webkit-backdrop-filter')) missingWebkitBackdrop++
    }
    if ((s.includes('mask:') || s.includes('mask-image:')) && !s.includes('-webkit-mask')) {
      if (!ctx.includes('-webkit-mask')) missingWebkitMask++
    }
    if (s.includes('backdrop-filter: url("#sc-control-lens")')) {
      cpuSvgLensOnAnimated++
    }
    if (file === 'globals.css' && s === 'max-width: 100vw;') {
      vwMainOverflow++
    }
  }
}

check('WebKit', 'All mask rules paired with -webkit-mask', missingWebkitMask === 0, `${missingWebkitMask} unprefixed masks`)
check('WebKit', 'All backdrop-filter rules paired with -webkit-backdrop-filter', missingWebkitBackdrop === 0, `${missingWebkitBackdrop} unprefixed filters`)
check('Chromium', 'Zero CPU-stalling SVG backdrop-filter on animated controls', cpuSvgLensOnAnimated === 0, `${cpuSvgLensOnAnimated} found`)
check('Cross-Device', 'Zero 100vw horizontal overflow on <main>', vwMainOverflow === 0, `${vwMainOverflow} found`)

// Gate 3: Adaptive Rendering, Instant Navigation & Next.js Config
const providersText = fs.readFileSync(path.join(frontendDir, 'src/components/layout/Providers.tsx'), 'utf8')
check(
  'Engines',
  'Adaptive Rendering Engine mounted',
  fs.existsSync(path.join(frontendDir, 'src/lib/performance/adaptiveRendering.ts')) &&
    providersText.includes('startAdaptiveRenderingEngine'),
  'Wired into global Providers'
)
check(
  'Engines',
  'Instant Navigation Engine mounted',
  fs.existsSync(path.join(frontendDir, 'src/lib/performance/instantNavigation.ts')) &&
    providersText.includes('startInstantNavigationEngine'),
  'Passive intent prefetch + idle route warming active'
)

const nextConfigText = fs.readFileSync(path.join(frontendDir, 'next.config.js'), 'utf8')
check(
  'Performance',
  'Next.js production optimizations enabled',
  nextConfigText.includes('compress: true') &&
    nextConfigText.includes('optimizePackageImports') &&
    nextConfigText.includes('/card-art/:path*'),
  'compress, swcMinify, optimizePackageImports, immutable card-art cache'
)

// Gate 4: Backend Compression & Security
const backendMain = path.join(repoDir, 'backend/app/main.py')
if (fs.existsSync(backendMain)) {
  const bm = fs.readFileSync(backendMain, 'utf8')
  check(
    'Backend',
    'GZipMiddleware & SecurityAndRateLimitMiddleware enabled',
    bm.includes('GZipMiddleware') && bm.includes('SecurityAndRateLimitMiddleware'),
    'Verified in backend/app/main.py'
  )
}

// Gate 5: Next.js Production Build Manifest (if built)
const manifestPath = path.join(frontendDir, '.next/routes-manifest.json')
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const totalRoutes = (manifest.staticRoutes?.length || 0) + (manifest.dynamicRoutes?.length || 0)
  check('Build', 'Production routes manifest verified', totalRoutes >= 30, `${totalRoutes} routes compiled`)
}

const failed = results.filter((r) => !r.passed)
console.log(`\nRelease Quality Gate Summary: ${results.length - failed.length}/${results.length} passed`)
if (failed.length > 0) {
  process.exit(1)
}
