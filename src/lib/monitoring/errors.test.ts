// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { _queued, _resetErrorReporting, captureError, initErrorReporting } from './errors'

function fakeSdk() {
  return { start: vi.fn(), report: vi.fn() }
}

// Calls the listeners registered on window directly: a dispatched ErrorEvent would also reach the test runner as uncaught.
function handlers() {
  const add = vi.spyOn(window, 'addEventListener')
  const remove = vi.spyOn(window, 'removeEventListener')
  const find = (type: string) => (event: unknown) => {
    for (const [t, fn] of add.mock.calls) if (t === type) (fn as (e: unknown) => void)(event)
  }
  return {
    error: (error: unknown) => find('error')({ error, message: String(error) }),
    rejection: (reason: unknown) => find('unhandledrejection')({ reason }),
    removed: () => remove.mock.calls.map(([t]) => t),
  }
}

async function flush() {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

describe('lazy error reporting', () => {
  afterEach(() => {
    _resetErrorReporting()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('does nothing without a DSN', () => {
    const load = vi.fn()
    const on = handlers()
    initErrorReporting({ dsn: '', load })
    on.error(new Error('x'))
    expect(load).not.toHaveBeenCalled()
    expect(_queued()).toHaveLength(0)
  })

  it('queues uncaught errors and rejections until the SDK loads after idle, then replays them', async () => {
    let idle: (() => void) | null = null
    vi.stubGlobal('requestIdleCallback', (cb: () => void) => (idle = cb))
    const sdk = fakeSdk()
    const on = handlers()
    initErrorReporting({ dsn: 'https://k@o1.ingest.sentry.io/1', load: async () => sdk as never })

    const boom = new Error('boom')
    on.error(boom)
    on.rejection('nope')
    expect(sdk.start).not.toHaveBeenCalled()
    expect(_queued().map((q) => q.error)).toEqual([boom, 'nope'])

    expect(idle).not.toBeNull()
    idle!()
    await flush()
    expect(sdk.start).toHaveBeenCalledWith(expect.objectContaining({ dsn: 'https://k@o1.ingest.sentry.io/1' }))
    expect(sdk.report.mock.calls).toEqual([[boom, false], ['nope', false]])
    expect(_queued()).toHaveLength(0)

    // After the hand-over, Sentry's own handlers own window errors; ours are removed.
    expect(on.removed()).toEqual(expect.arrayContaining(['error', 'unhandledrejection']))
    // Errors the app catches go straight through.
    captureError(new Error('caught'))
    expect(sdk.report).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'caught' }), true)
  })

  it('keeps the queue short and survives a blocked SDK download', async () => {
    let idle: (() => void) | null = null
    vi.stubGlobal('requestIdleCallback', (cb: () => void) => (idle = cb))
    const on = handlers()
    initErrorReporting({ dsn: 'https://k@o1.ingest.sentry.io/1', load: () => Promise.reject(new Error('blocked')) })
    for (let i = 0; i < 50; i++) on.error(new Error(String(i)))
    expect(_queued()).toHaveLength(20)
    idle!()
    await flush()
    expect(_queued()).toHaveLength(20)
  })
})
