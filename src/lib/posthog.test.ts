import { beforeEach, describe, expect, it, vi } from 'vitest'

const posthogMock = vi.hoisted(() => ({ init: vi.fn() }))

vi.mock('posthog-js', () => ({ default: posthogMock }))
vi.mock('@/config/analytics', () => ({
  POSTHOG_KEY: 'phc_test',
  POSTHOG_PROXY_PATH: '/ingest',
  POSTHOG_UI_HOST: 'https://us.posthog.com',
  isPosthogConfigured: () => true,
}))

const posthog = await import('./posthog')

describe('posthog browser client', () => {
  beforeEach(() => vi.clearAllMocks())

  it('starts once, through the /ingest proxy, with pageviews on navigation and no session recording', () => {
    posthog.initPosthogClient({ immediate: true })
    posthog.initPosthogClient({ immediate: true })

    expect(posthogMock.init).toHaveBeenCalledTimes(1)
    expect(posthogMock.init).toHaveBeenCalledWith('phc_test', expect.objectContaining({
      api_host: '/ingest',
      ui_host: 'https://us.posthog.com',
      capture_pageview: 'history_change',
      person_profiles: 'identified_only',
      disable_session_recording: true,
      external_scripts_inject_target: 'head',
    }))
  })
})
