import posthog from 'posthog-js'
import { POSTHOG_KEY, POSTHOG_PROXY_PATH, POSTHOG_UI_HOST, isPosthogConfigured } from '@/config/analytics'

let initialized = false

/**
 * Start PostHog in the browser: anonymous page views, page leaves and
 * autocaptured clicks. There are no accounts, so nobody is ever identified,
 * and session recording is off (the privacy page says so).
 * Safe to call more than once; a no-op without a key.
 */
export function initPosthogClient() {
  if (typeof window === 'undefined' || initialized || !isPosthogConfigured()) return

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_PROXY_PATH,
    ui_host: POSTHOG_UI_HOST,
    // App Router navigations are client-side, so record a pageview on every URL change.
    capture_pageview: 'history_change',
    capture_pageleave: true,
    person_profiles: 'identified_only',
    disable_session_recording: true,
  })
  initialized = true
}
