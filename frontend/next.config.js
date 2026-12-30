const { execSync } = require('child_process')
const pkg = require('./package.json')

function resolveGitSha() {
  if (process.env.NEXT_PUBLIC_GIT_SHA) return process.env.NEXT_PUBLIC_GIT_SHA.slice(0, 7)
  if (process.env.RAILWAY_GIT_COMMIT_SHA) return process.env.RAILWAY_GIT_COMMIT_SHA.slice(0, 7)
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)
  try {
    return (
      execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
        .toString()
        .trim() || 'dev'
    )
  } catch {
    return 'dev'
  }
}

/**
 * Builds a domain-compatible Strict-Transport-Security header.
 * Defaults to exact-host `max-age=63072000` (safe on shared platform domains like `*.up.railway.app`).
 * Enable `HSTS_INCLUDE_SUBDOMAINS=true` / `HSTS_PRELOAD=true` only after attaching a dedicated custom domain.
 */
function resolveHstsHeader() {
  const parts = ['max-age=63072000']
  if (process.env.HSTS_INCLUDE_SUBDOMAINS === 'true') parts.push('includeSubDomains')
  if (process.env.HSTS_PRELOAD === 'true' && process.env.HSTS_INCLUDE_SUBDOMAINS === 'true') {
    parts.push('preload')
  }
  return parts.join('; ')
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  compress: true,
  swcMinify: true,
  poweredByHeader: false,
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_HOSTED_BUILD: process.env.VERCEL_ENV === 'production' ? '1' : '0',
    NEXT_PUBLIC_GIT_SHA: resolveGitSha(),
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION || pkg.version || 'dev',
  },
  experimental: {
    typedRoutes: false,
    optimizePackageImports: ['lucide-react', 'framer-motion', 'recharts'],
  },
  images: {
    // All SmartCard AI artwork is served locally from /card-art/. No remote
    // image origins are trusted; do not allow images from arbitrary domains.
    // Disable runtime image optimization so standalone containers without native
    // sharp/libvips binaries never fail on /_next/image (CardViewer already sets unoptimized).
    unoptimized: true,
    remotePatterns: [],
  },
  async headers() {
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/card-art/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/((?!_next/static|_next/image|card-art|favicon.ico).*)',
        headers: [
          { key: 'Cache-Control', value: 'private, no-cache, must-revalidate' },
          { key: 'Strict-Transport-Security', value: resolveHstsHeader() },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
        ],
      },
      {
        source: '/(dashboard|wallet|analytics|analyse|rewards|profile|settings|records-safety|notifications|admin|auth)',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' },
          { key: 'Vary', value: 'Cookie, Authorization' },
        ],
      },
      {
        source: '/(wallet|analytics|analyse|settings)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store, max-age=0, must-revalidate' },
          { key: 'Vary', value: 'Cookie, Authorization' },
        ],
      },
    ]
  },
}

module.exports = nextConfig
