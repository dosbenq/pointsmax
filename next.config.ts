import type { NextConfig } from 'next'
import { withSentryConfig } from '@sentry/nextjs/config'
import { POSTHOG_ASSETS_HOST, POSTHOG_HOST, POSTHOG_PROXY_PATH } from './src/config/analytics'
import { LEGACY_REDIRECTS, TRAILING_SLASH_REDIRECT } from './src/config/redirects'
import { securityHeaders } from './src/config/security-headers'

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  images: {
    // No remote images: card art and photos are self-hosted.
    minimumCacheTTL: 86400,
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 78],
  },
  // PostHog's API paths end in a slash, so Next's own /path/ -> /path redirect
  // is off; TRAILING_SLASH_REDIRECT does it for everything except /ingest.
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [TRAILING_SLASH_REDIRECT, ...LEGACY_REDIRECTS]
  },
  async rewrites() {
    // Serve PostHog from our own domain so ad blockers don't drop analytics.
    return [
      { source: `${POSTHOG_PROXY_PATH}/static/:path*`, destination: `${POSTHOG_ASSETS_HOST}/static/:path*` },
      { source: `${POSTHOG_PROXY_PATH}/:path*`, destination: `${POSTHOG_HOST}/:path*` },
    ]
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders({ dev: process.env.NODE_ENV !== 'production' }) }]
  },
}

export default withSentryConfig(nextConfig, {
  // Source maps upload only when SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are set (Vercel).
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
})
