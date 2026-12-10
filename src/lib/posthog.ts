import posthog from 'posthog-js'
import { POSTHOG_KEY, POSTHOG_PROXY_PATH, POSTHOG_UI_HOST, isPosthogConfigured } from '@/config/analytics'

let initialized = false

function start() {
  if (initialized) return
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_PROXY_PATH,
    ui_host: POSTHOG_UI_HOST,
    // App Router navigations are client-side, so record a pageview on every URL change.
    capture_pageview: 'history_change',
    capture_pageleave: true,
    person_profiles: 'identified_only',
    disable_session_recording: true,
    // Extension scripts go in <head>, never into the <body> React hydrates.
    external_scripts_inject_target: 'head',
  })
  initialized = true
}

/**
 * Start PostHog in the browser: anonymous page views, page leaves and
 * autocaptured clicks. There are no accounts, so nobody is ever identified,
 * and session recording is off (the privacy page says so).
 * Safe to call more than once; a no-op without a key.
 *
 * Started after the page has loaded and the browser is idle, never before
 * React hydrates: PostHog's remotely configured extensions (banners, product
 * tours) can insert elements into <body>, and any element added there before
 * hydration makes React throw hydration error #418 and re-render the page.
 * That was the intermittent #418 seen on long crawls. `immediate` is for tests.
 */
export function initPosthogClient({ immediate = false }: { immediate?: boolean } = {}) {
  if (typeof window === 'undefined' || initialized || !isPosthogConfigured()) return
  if (immediate) {
    start()
    return
  }
  const idle = (cb: () => void) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 1500))
  if (document.readyState === 'complete') idle(start)
  else window.addEventListener('load', () => idle(start), { once: true })
}
