/**
 * Security headers for every response, set once in next.config.ts.
 * This is the only place the Content-Security-Policy is defined.
 *
 * What the browser loads:
 * - the site's own pages, scripts, styles, fonts and images ('self');
 * - PostHog analytics, sent to /ingest on our own domain and proxied to
 *   PostHog by next.config.ts rewrites, so it needs nothing beyond 'self';
 * - Sentry error reports, sent straight to Sentry's ingest hosts
 *   (o<id>.ingest.sentry.io or o<id>.ingest.<region>.sentry.io). The SDK
 *   itself is a chunk of our own, loaded after the page is interactive;
 * - Gmail's API and Microsoft Graph, from the money page, once a visitor has
 *   connected one: the browser reads their statement emails itself. Each
 *   sign-in is a page of its own, so no script of theirs is ever loaded here;
 *   Microsoft's sign-in host is asked once, to swap its code for the access.
 *
 * Inline scripts: script-src keeps 'unsafe-inline', deliberately. Next.js
 * streams each page's React Server Components payload as inline
 * <script>self.__next_f.push(...)</script> elements whose content differs on
 * every page, and the site is served as prerendered static HTML. Hashes would
 * need a different header per page (Next's headers() cannot read the build
 * output), and nonces need every request rendered on the server, which would
 * end static serving. Our own inline scripts (the wallet pre-paint scripts)
 * are fixed strings with no user input. What keeps the risk low instead:
 * no third-party script origin is allowed (script-src is 'self' only), no
 * eval, no plugins, no framing, no <base> or form hijacking, and the HTML has
 * no user-generated content (shared wallets are read from the URL by our own
 * code and rendered as text by React).
 */
import { GMAIL_API_ORIGIN } from './google'
import { GRAPH_API_ORIGIN, MICROSOFT_LOGIN_ORIGIN } from './microsoft'

export const SENTRY_INGEST = 'https://*.sentry.io'

export function contentSecurityPolicy({ dev }: { dev: boolean }): string {
  return [
    "default-src 'self'",
    // Next.js inlines its RSC payload scripts (see above); dev mode also needs eval for fast refresh.
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${SENTRY_INGEST} ${GMAIL_API_ORIGIN} ${GRAPH_API_ORIGIN} ${MICROSOFT_LOGIN_ORIGIN}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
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

/**
 * Cache rules for files under public/ (Next already serves /_next/static as
 * immutable). The art and card illustrations are not content-hashed, so they
 * get a day fresh and a week of stale-while-revalidate: repeat visits and
 * page-to-page navigation reuse them, and a regenerated file shows within a day.
 */
export const PUBLIC_ASSET_CACHE = 'public, max-age=86400, stale-while-revalidate=604800'
export const PUBLIC_ASSET_PATHS = ['/art/:path*', '/card-art/:path*', '/geo/:path*'] as const
