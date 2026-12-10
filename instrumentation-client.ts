import * as Sentry from '@sentry/nextjs'
import { initPosthogClient } from '@/lib/posthog'

// Error reports (and a 10% sample of page-load timings in production).
// Sentry's default browser integrations already catch uncaught errors and
// unhandled promise rejections. Off until NEXT_PUBLIC_SENTRY_DSN is set.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
})

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart

// Product analytics: anonymous pageviews (no-op until a PostHog key is configured).
initPosthogClient()
