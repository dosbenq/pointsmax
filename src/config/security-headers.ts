/**
 * Security headers for every response, set once in next.config.ts.
 * This is the only place the Content-Security-Policy is defined.
 *
 * What the browser loads:
 * - the site's own pages, scripts, styles, fonts and images ('self');
 * - PostHog analytics, sent to /ingest on our own domain and proxied to
 *   PostHog by next.config.ts rewrites, so it needs nothing beyond 'self';
 * - Sentry error reports, sent straight to Sentry's ingest hosts
 *   (o<id>.ingest.sentry.io or o<id>.ingest.<region>.sentry.io).
 */
export const SENTRY_INGEST = 'https://*.sentry.io'

export function contentSecurityPolicy({ dev }: { dev: boolean }): string {
  return [
    "default-src 'self'",
    // Next.js inlines its bootstrap scripts; dev mode also needs eval for fast refresh.
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self' ${SENTRY_INGEST}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

export function securityHeaders({ dev }: { dev: boolean }): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy({ dev }) },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
    ...(dev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]),
  ]
}
