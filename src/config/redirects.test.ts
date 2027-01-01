import { describe, expect, it } from 'vitest'
// The matcher Next.js itself uses for `redirects()` sources.
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match'
import { LEGACY_REDIRECTS, SHARE_REDIRECTS, TRAILING_SLASH_REDIRECT } from './redirects'

function redirectFor(pathname: string): string | null {
  const hit = LEGACY_REDIRECTS.find((r) => getPathMatch(r.source)(pathname))
  return hit ? hit.destination : null
}

describe('legacy redirects', () => {
  it.each([
    ['/in', '/'],
    ['/us', '/'],
    ['/in/privacy', '/privacy'],
    ['/us/terms', '/terms'],
    ['/in/cards', '/cards'],
    ['/in/programs', '/programs'],
    ['/in/profile', '/'],
    ['/us/trips/abc', '/'],
    ['/us/moneyback', '/'],
    ['/in/card-recommender/x', '/'],
    ['/profile', '/'],
    ['/pricing', '/'],
    ['/award-search', '/'],
    ['/auth/callback', '/'],
    ['/how-it-works', '/how-we-check'],
    ['/guides/hdfc-infinia-transfer-partners', '/cards/hdfc-infinia'],
    // v5: Changes became News; Guides went.
    ['/changes', '/news'],
    ['/guides', '/news'],
    ['/guides/axis-atlas-rate-change', '/news'],
    ['/guides/axis-magnus-for-burgundy-changes', '/news'],
    ['/guides/cards-that-transfer-to-krisflyer', '/programs/singapore-krisflyer'],
    ['/guides/cards-that-transfer-to-air-india-maharaja-club', '/programs/air-india-maharaja-club'],
    ['/guides/avios-british-airways-qatar-finnair', '/programs/british-airways-club'],
    ['/guides/which-axis-card', '/banks/axis'],
    ['/guides/not-a-guide', '/news'],
  ])('%s -> %s', (from, to) => {
    expect(redirectFor(from)).toBe(to)
  })

  it.each([
    '/', '/cards', '/programs', '/privacy', '/terms', '/india', '/cards/hdfc-infinia', '/programs/singapore-krisflyer', '/how-we-check', '/api/health', '/ingest/e/',
    '/us/money', '/us/money/calculators', '/compare', '/banks', '/banks/hdfc', '/news', '/wallet',
  ])(
    'leaves %s alone',
    (path) => {
      expect(redirectFor(path)).toBeNull()
    },
  )

  it('are all permanent', () => {
    expect(LEGACY_REDIRECTS.every((r) => r.permanent)).toBe(true)
  })
})

describe('share links from before v5', () => {
  it('forward /?w= and /?card= to /wallet, keeping the query (Next appends it)', () => {
    expect(SHARE_REDIRECTS.map((r) => [r.source, r.has[0].key, r.destination])).toEqual([['/', 'w', '/wallet'], ['/', 'card', '/wallet']])
  })
})

describe('trailing slash', () => {
  const match = getPathMatch(TRAILING_SLASH_REDIRECT.source)

  it('strips it from pages', () => {
    expect(match('/cards/')).toEqual({ path: 'cards' })
    expect(match('/cards/hdfc-infinia/')).toEqual({ path: 'cards/hdfc-infinia' })
  })

  it('keeps it on the PostHog proxy and leaves the home page alone', () => {
    expect(match('/ingest/e/')).toBe(false)
    expect(match('/ingest/static/array.js')).toBe(false)
    expect(match('/')).toBe(false)
    expect(match('/cards')).toBe(false)
  })
})
