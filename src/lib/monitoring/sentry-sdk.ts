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
  type Breadcrumb,
  type BreadcrumbHint,
} from '@sentry/browser'
import { GMAIL_API_ORIGIN } from '@/config/google'
import { GRAPH_API_ORIGIN, MICROSOFT_LOGIN_ORIGIN } from '@/config/microsoft'

/** Nothing from the money pages of either country, and nothing about a mailbox, wherever it is seen from. */
const MAIL = [GMAIL_API_ORIGIN, GRAPH_API_ORIGIN, MICROSOFT_LOGIN_ORIGIN]

export function keepBreadcrumb(crumb: Breadcrumb, _hint?: BreadcrumbHint, path = window.location.pathname): Breadcrumb | null {
  const about = [crumb.data?.url, crumb.data?.from, crumb.data?.to].join(' ')
  return /^(\/us)?\/money/.test(path) || MAIL.some((origin) => about.includes(origin)) ? null : crumb
}

/**
 * The browser Sentry client, loaded lazily by `./errors` after the page is
 * interactive. Errors only: built from named integrations (no tracing, no
 * replay, no sessions, no console capture), so the chunk carries only what
 * error reports need. Breadcrumbs keep the clicks, navigations and requests
 * before an error, as the privacy page describes; on the money page it keeps
 * none, because a click there names a payment.
 */
export function start({ dsn, environment, release }: { dsn: string; environment?: string; release?: string }) {
  const client = new BrowserClient({
    dsn,
    environment,
    release,
    transport: makeFetchTransport,
    beforeBreadcrumb: keepBreadcrumb,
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
