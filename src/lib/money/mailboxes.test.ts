import { afterEach, describe, expect, it, vi } from 'vitest'
import { MAILBOXES, takeAnswer } from './mailboxes'

function back(hash: string, kept: Record<string, string>) {
  const store = new Map(Object.entries(kept))
  vi.stubGlobal('window', {
    __pmSignIn: hash,
    location: { origin: 'https://example.test' },
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, removeItem: (k: string) => store.delete(k) },
  })
  return store
}

describe('coming back from a sign-in', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('knows whose answer it is, even with another sign-in given up halfway', async () => {
    const both = { 'pm.money.google': 'g', 'pm.money.microsoft': 'm secret' }
    const left = back('#error=access_denied&state=g', both)
    const google = takeAnswer()!
    expect([google.from, await google.result]).toEqual(['gmail', { ok: false, why: 'refused' }])
    expect(left.size).toBe(0)
    expect(takeAnswer()).toBeNull()
    back('#error=access_denied&state=m', both)
    const microsoft = takeAnswer()!
    expect([microsoft.from, await microsoft.result]).toEqual(['outlook', { ok: false, why: 'refused' }])
  })

  it('tells the files of one mailbox from those of the other', () => {
    expect(MAILBOXES.outlook.owns('outlook:<a@b>/1.pdf')).toBe(true)
    expect(MAILBOXES.gmail.owns('outlook:<a@b>/1.pdf')).toBe(false)
    expect(MAILBOXES.gmail.owns('18c2/1.pdf')).toBe(true)
  })
})
