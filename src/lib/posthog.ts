import type { PostHog, PostHogConfig } from 'posthog-js'
import { POSTHOG_KEY, POSTHOG_PROXY_PATH, POSTHOG_UI_HOST, isPosthogConfigured } from '@/config/analytics'
import { afterInteractive } from '@/lib/monitoring/after-interactive'

let initialized = false

/**
 * What the site asks of PostHog: anonymous page views (on every App Router
 * navigation), page leaves and autocaptured clicks, as the privacy page says.
 * Everything else PostHog can switch on remotely (surveys, heatmaps, dead
 * clicks, web vitals, feature flags, session recording, exception capture)
 * is off, so none of their extension scripts is ever fetched.
 *
 * (PostHog's slim build plus its extension bundles is no smaller here:
 * Turbopack does not tree-shake the prebuilt extension bundle, so the two
 * together weigh what the default build does. The default build is the
 * supported entry point, so it is the one used.)
 */
export const POSTHOG_CONFIG = {
  api_host: POSTHOG_PROXY_PATH,
  ui_host: POSTHOG_UI_HOST,
  capture_pageview: 'history_change',
  capture_pageleave: true,
  person_profiles: 'identified_only',
  disable_session_recording: true,
  disable_surveys: true,
  enable_heatmaps: false,
  capture_dead_clicks: false,
  capture_performance: false,
  capture_exceptions: false,
  advanced_disable_flags: true,
  // Extension scripts go in <head>, never into the <body> React hydrates.
  external_scripts_inject_target: 'head',
} satisfies Partial<PostHogConfig>

type Loaded = Pick<PostHog, 'init'>

async function loadLibrary(): Promise<Loaded> {
  return (await import('posthog-js')).default
}

async function start(load: () => Promise<Loaded>) {
  const posthog = await load()
  posthog.init(POSTHOG_KEY, POSTHOG_CONFIG)
}

/**
 * Start PostHog in the browser. There are no accounts, so nobody is ever
 * identified. Safe to call more than once; a no-op without a key.
 *
 * The library is fetched as its own chunk after the page has loaded and the
 * browser is idle: never on the critical path, and never before React
 * hydrates (PostHog's remotely configured extensions can insert elements
 * into <body>, and any element added there before hydration makes React
 * throw hydration error #418). `immediate` and `load` are for tests.
 */
export function initPosthogClient({ immediate = false, load = loadLibrary }: { immediate?: boolean; load?: () => Promise<Loaded> } = {}): Promise<void> | void {
  if (typeof window === 'undefined' || initialized || !isPosthogConfigured()) return
  initialized = true
  const run = () => start(load).catch(() => {
    // Blocked by an extension or offline: the site works without analytics.
  })
  if (immediate) return run()
  afterInteractive(() => void run())
}
