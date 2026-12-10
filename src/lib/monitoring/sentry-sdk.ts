import {
  BrowserClient,
  breadcrumbsIntegration,
  browserApiErrorsIntegration,
  captureException,
  dedupeIntegration,
  defaultStackParser,
  eventFiltersIntegration,
  functionToStringIntegration,
  getCurrentScope,
  globalHandlersIntegration,
  httpContextIntegration,
  linkedErrorsIntegration,
  makeFetchTransport,
} from '@sentry/browser'

/**
 * The browser Sentry client, loaded lazily by `./errors` after the page is
 * interactive. Errors only: built from named integrations (no tracing, no
 * replay, no sessions, no console capture), so the chunk carries only what
 * error reports need. Breadcrumbs keep the clicks, navigations and requests
 * before an error, as the privacy page describes.
 */
export function start({ dsn, environment, release }: { dsn: string; environment?: string; release?: string }) {
  const client = new BrowserClient({
    dsn,
    environment,
    release,
    transport: makeFetchTransport,
    stackParser: defaultStackParser,
    integrations: [
      eventFiltersIntegration(),
      functionToStringIntegration(),
      browserApiErrorsIntegration(),
      breadcrumbsIntegration(),
      globalHandlersIntegration(),
      linkedErrorsIntegration(),
      dedupeIntegration(),
      httpContextIntegration(),
    ],
  })
  getCurrentScope().setClient(client)
  client.init()
}

export function report(error: unknown, handled: boolean) {
  captureException(error, { mechanism: { type: handled ? 'generic' : 'onerror', handled } })
}
