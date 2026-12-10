// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/config/analytics', () => ({
  POSTHOG_KEY: 'phc_test',
  POSTHOG_PROXY_PATH: '/ingest',
  POSTHOG_UI_HOST: 'https://us.posthog.com',
  isPosthogConfigured: () => true,
}))

describe('posthog browser client', () => {
  beforeEach(() => vi.resetModules())

  it('starts once, through the /ingest proxy, with pageviews on navigation and every optional extension off', async () => {
    const { initPosthogClient } = await import('./posthog')
    const init = vi.fn()
    const load = vi.fn(async () => ({ init }) as never)
    await initPosthogClient({ immediate: true, load })
    await initPosthogClient({ immediate: true, load })

    expect(load).toHaveBeenCalledTimes(1)
    expect(init).toHaveBeenCalledTimes(1)
    const [key, config] = init.mock.calls[0]
    expect(key).toBe('phc_test')
    expect(config).toMatchObject({
      api_host: '/ingest',
      ui_host: 'https://us.posthog.com',
      capture_pageview: 'history_change',
      person_profiles: 'identified_only',
      disable_session_recording: true,
      disable_surveys: true,
      enable_heatmaps: false,
      capture_dead_clicks: false,
      capture_performance: false,
      advanced_disable_flags: true,
      external_scripts_inject_target: 'head',
    })
  })

  it('waits for the page to load and the browser to idle before fetching the library', async () => {
    const { initPosthogClient } = await import('./posthog')
    const idle = vi.fn()
    vi.stubGlobal('requestIdleCallback', idle)
    const load = vi.fn()
    initPosthogClient({ load })
    // jsdom has finished loading: the start is handed to the idle callback, not run inline.
    expect(load).not.toHaveBeenCalled()
    expect(idle).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('swallows a failed load (blocked by an extension) without throwing', async () => {
    const { initPosthogClient } = await import('./posthog')
    await expect(initPosthogClient({ immediate: true, load: () => Promise.reject(new Error('blocked')) })).resolves.toBeUndefined()
  })
})
