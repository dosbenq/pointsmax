import { initErrorReporting } from '@/lib/monitoring/errors'
import { initPosthogClient } from '@/lib/posthog'

// Runs before the app hydrates, so it stays tiny: both start after the page
// is interactive and load their libraries as separate chunks.

// Error reports (Sentry, errors only). Off until NEXT_PUBLIC_SENTRY_DSN is set.
initErrorReporting()

// Product analytics: anonymous pageviews (no-op until a PostHog key is configured).
initPosthogClient()
