import { afterEach, describe, expect, it, vi } from 'vitest'
import { moneyPrepaintScript } from './prepaint'

/** Runs the script against a stand-in for the browser and says what it left behind. */
function run(href: string, saved: string | null) {
  const location = new URL(href)
  const window: { __pmSignIn?: string } = {}
  const document = { documentElement: { dataset: {} as Record<string, string> } }
  const replaceState = vi.fn()
  new Function('window', 'document', 'location', 'history', 'localStorage', moneyPrepaintScript())(window, document, location, { replaceState }, { getItem: () => saved })
  return { answer: window.__pmSignIn, mark: document.documentElement.dataset.money, replaced: replaceState.mock.calls.map((c) => c[2]) }
}

describe('before the money page paints', () => {
  afterEach(() => vi.restoreAllMocks())

  it("takes a sign-in's answer out of the address", () => {
    expect(run('https://example.test/money#access_token=t&state=s', null)).toEqual({ answer: '#access_token=t&state=s', mark: 'own', replaced: ['/money'] })
    expect(run('https://example.test/money#code=c&state=s', null)).toEqual({ answer: '#code=c&state=s', mark: 'own', replaced: ['/money'] })
    expect(run('https://example.test/money#error=access_denied&state=s', null).replaced).toEqual(['/money'])
  })

  it('marks a returning visitor, and nobody else', () => {
    expect(run('https://example.test/money', null).mark).toBe('none')
    expect(run('https://example.test/money', '{"txns":[]}').mark).toBe('none')
    expect(run('https://example.test/money', '{"txns":[{}]}').mark).toBe('own')
    expect(run('https://example.test/money/travel', '{"txns":[],"travel":{"been":["392"],"trips":[]}}').mark).toBe('own')
    expect(run('https://example.test/money', 'not json').mark).toBe('none')
    expect(run('https://example.test/money?example=1', null).mark).toBe('own')
  })
})
