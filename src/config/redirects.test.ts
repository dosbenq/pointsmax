import { describe, expect, it } from 'vitest'
// The matcher Next.js itself uses for `redirects()` sources.
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match'
import { LEGACY_REDIRECTS, TRAILING_SLASH_REDIRECT } from './redirects'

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
    ['/in/card-recommender/x', '/'],
    ['/profile', '/'],
    ['/pricing', '/'],
    ['/award-search', '/'],
    ['/auth/callback', '/'],
    ['/how-it-works', '/how-we-check'],
    ['/wallet', '/'],
    ['/compare', '/cards'],
    ['/banks', '/cards'],
    ['/changes', '/cards'],
    ['/guides', '/'],
    ['/guides/which-axis-card', '/'],
    ['/guides/hdfc-infinia-transfer-partners', '/cards/hdfc-infinia'],
  ])('%s -> %s', (from, to) => {
    expect(redirectFor(from)).toBe(to)
  })

  it('sends a bank page to the cards index, filtered by that bank', () => {
    const hit = LEGACY_REDIRECTS.find((r) => getPathMatch(r.source)('/banks/hdfc'))
    expect(hit?.destination).toBe('/cards?bank=:slug')
  })

  it.each(['/', '/cards', '/programs', '/privacy', '/terms', '/india', '/cards/hdfc-infinia', '/programs/singapore-krisflyer', '/how-we-check', '/api/health', '/ingest/e/'])(
    'leaves %s alone',
    (path) => {
      expect(redirectFor(path)).toBeNull()
    },
  )

  it('are all permanent', () => {
    expect(LEGACY_REDIRECTS.every((r) => r.permanent)).toBe(true)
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
