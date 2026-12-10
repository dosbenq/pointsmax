import { captureError } from './errors'

/**
 * What `@sentry/nextjs` resolves to in the browser build (see
 * `turbopack.resolveAlias` in next.config.ts). The full SDK would add about
 * 170 KB of parsed JavaScript to every page; the site needs only error
 * reports, which `./errors` loads after the page is interactive. Client code
 * should import `captureError` from `@/lib/monitoring/errors` directly; this
 * keeps any `import * as Sentry from '@sentry/nextjs'` in a client file
 * working (and light) instead of pulling the SDK back in.
 */
export function captureException(error: unknown): string {
  captureError(error)
  return ''
}
