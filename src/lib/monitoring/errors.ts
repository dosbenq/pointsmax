import { afterInteractive } from './after-interactive'

/**
 * Error reporting in the browser, without Sentry on the critical path.
 *
 * Nothing of Sentry ships with the page: until the page is interactive, a
 * few lines here keep uncaught errors and unhandled rejections in a short
 * queue; then the SDK (`./sentry-sdk`, errors only: no tracing, no replay)
 * is loaded as its own chunk, takes over the global handlers and receives
 * the queue. `captureError` works at any time (it queues until the SDK is
 * there). Without NEXT_PUBLIC_SENTRY_DSN nothing is loaded at all.
 */

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? ''
const MAX_QUEUED = 20

type Queued = { error: unknown; handled: boolean }
type Sdk = typeof import('./sentry-sdk')

let queue: Queued[] = []
let sdk: Sdk | null = null
let started = false

function enqueue(item: Queued) {
  if (sdk) sdk.report(item.error, item.handled)
  else if (queue.length < MAX_QUEUED) queue.push(item)
}

function onError(event: ErrorEvent) {
  enqueue({ error: event.error ?? event.message, handled: false })
}

function onRejection(event: PromiseRejectionEvent) {
  enqueue({ error: event.reason, handled: false })
}

/** Report an error caught by the app (error boundaries, global-error). */
export function captureError(error: unknown): void {
  if (!started) return
  enqueue({ error, handled: true })
}

/** Start error reporting: queue now, load the SDK after the page is interactive. */
export function initErrorReporting({ dsn = DSN, load = () => import('./sentry-sdk') }: { dsn?: string; load?: () => Promise<Sdk> } = {}): void {
  if (typeof window === 'undefined' || started || !dsn) return
  started = true
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)
  afterInteractive(() => {
    load()
      .then((mod) => {
        mod.start({ dsn, environment: process.env.NODE_ENV, release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA })
        // Sentry's own global handlers take over from here.
        window.removeEventListener('error', onError)
        window.removeEventListener('unhandledrejection', onRejection)
        sdk = mod
        const pending = queue
        queue = []
        for (const item of pending) mod.report(item.error, item.handled)
      })
      .catch(() => {
        // Blocked by an extension or offline: the site works without it.
      })
  })
}

/** For tests. */
export function _resetErrorReporting() {
  queue = []
  sdk = null
  started = false
  window.removeEventListener('error', onError)
  window.removeEventListener('unhandledrejection', onRejection)
}

export function _queued(): readonly Queued[] {
  return queue
}
