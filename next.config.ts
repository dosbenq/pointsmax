import type { NextConfig } from 'next'
import { withSentryConfig } from '@sentry/nextjs/config'
import { POSTHOG_ASSETS_HOST, POSTHOG_HOST, POSTHOG_PROXY_PATH } from './src/config/analytics'
import { LEGACY_REDIRECTS, SHARE_REDIRECTS, TRAILING_SLASH_REDIRECT } from './src/config/redirects'
import { PUBLIC_ASSET_CACHE, PUBLIC_ASSET_PATHS, securityHeaders } from './src/config/security-headers'

const nextConfig: NextConfig = {
  // CSS inlined into each page instead of about twenty render-blocking files:
  // first paint on a throttled phone 0.4 to 1.2 s sooner (home 1.98 s -> 1.08 s).
  // Cost: about 35 KB gzipped more per client-side navigation (the payload
  // carries the CSS too) and no cross-page CSS cache. See scripts/perf/measure.mjs.
  experimental: { inlineCss: true },
  turbopack: {
    root: __dirname,
    // In the browser, @sentry/nextjs is a one-function shim over the lazy,
    // errors-only client (src/lib/monitoring/errors.ts); the server keeps the real SDK.
    resolveAlias: {
      '@sentry/nextjs': { browser: './src/lib/monitoring/sentry-nextjs-browser.ts' },
    },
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
    return [TRAILING_SLASH_REDIRECT, ...SHARE_REDIRECTS, ...LEGACY_REDIRECTS]
  },
  async rewrites() {
    // Serve PostHog from our own domain so ad blockers don't drop analytics.
    return [
      { source: `${POSTHOG_PROXY_PATH}/static/:path*`, destination: `${POSTHOG_ASSETS_HOST}/static/:path*` },
      { source: `${POSTHOG_PROXY_PATH}/:path*`, destination: `${POSTHOG_HOST}/:path*` },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders({ dev: process.env.NODE_ENV !== 'production' }) },
      ...PUBLIC_ASSET_PATHS.map((source) => ({ source, headers: [{ key: 'Cache-Control', value: PUBLIC_ASSET_CACHE }] })),
    ]
  },
}

export default withSentryConfig(nextConfig, {
  // Source maps upload only when SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT are set (Vercel).
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  // The browser client is errors only (no tracing), so it needs no route manifest.
  routeManifestInjection: false,
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
})
