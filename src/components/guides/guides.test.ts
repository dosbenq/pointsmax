import { describe, expect, it } from 'vitest'
import { PROSE_TOKEN, fillProse, pointsNeeded, reachTarget, transfer } from '@/lib/guide/calc'
import { perPoint } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { GUIDE_SOURCES, GuideError, allGuides, checkGuide, fillGuideTokens, proseOf, type GuideSource } from './content'
import { GROUPS, GUIDE_LIST } from './groups'
import { capProfile, familyRows, reachRows } from './rows'

describe('guide files', () => {
  it('has the nine guides, with unique slugs, listed in groups.ts in the same order and words', () => {
    const slugs = GUIDE_SOURCES.map((g) => g.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(slugs).toHaveLength(9)
    expect(GUIDE_LIST.map((g) => [g.slug, g.title, g.group])).toEqual(GUIDE_SOURCES.map((g) => [g.slug, g.title.replace(/'/g, '’'), g.group]))
    for (const g of GUIDE_SOURCES) expect(GROUPS.map((x) => x.id)).toContain(g.group)
  })

  it.each(GUIDE_SOURCES.map((g) => [g.slug, g] as const))('%s: every token fills and no number is typed', (_slug, g) => {
    expect(() => checkGuide(data, g)).not.toThrow()
    const filled = allGuides(data).find((x) => x.slug === g.slug)!
    expect(JSON.stringify(filled)).not.toMatch(/\{\{/)
    for (const [where, text] of proseOf(g)) {
      expect(text.replace(/\{\{[^}]*\}\}/g, ''), where).not.toMatch(/\d/)
    }
  })

  it('search titles fill from the engine alone', () => {
    for (const g of GUIDE_LIST) expect(fillProse(data, g.title, EXAMPLE_POINTS)).not.toMatch(/\{\{/)
  })

  it('rejects a typed number, an unfillable token, a dash and a missing related guide', () => {
    const base = GUIDE_SOURCES[0]
    const bad = (patch: Partial<GuideSource>) => () => checkGuide(data, { ...base, ...patch })
    expect(bad({ short: ['It moves 30,000 points.'] })).toThrow(GuideError)
    expect(bad({ short: ['{{ratio:hdfc-infinia>marriott-bonvoy}}'] })).toThrow(GuideError)
    expect(bad({ short: ['{{full:sbi-card-miles-elite>air-india-maharaja-club}}'] })).toThrow(GuideError)
    expect(bad({ short: ['A rate — then a dash.'] })).toThrow(GuideError)
    expect(bad({ related: [{ slug: 'not-a-guide', reason: 'x' }] })).toThrow(GuideError)
  })

  it('fills the guide tokens from the engine', () => {
    expect(fillGuideTokens(data, '{{full:axis-atlas>singapore-krisflyer}}')).toBe('60,000')
    expect(fillGuideTokens(data, '{{full:axis-atlas>singapore-krisflyer|after}}')).toBe('15,000')
    expect(fillGuideTokens(data, '{{fraction:axis-atlas>singapore-krisflyer}}')).toBe('a quarter as many')
    expect(fillGuideTokens(data, '{{fraction:axis-atlas>hilton-honors}}')).toBe('half as many')
    expect(fillGuideTokens(data, '{{notice:axis-magnus-for-burgundy>pooling}}')).toBe('1 April 2027')
    expect(fillGuideTokens(data, '{{sharing:axis-atlas>singapore-krisflyer}}')).toMatch(/^\d+$/)
    // Untouched: the engine's own tokens.
    expect(fillGuideTokens(data, '{{ratio:axis-atlas>singapore-krisflyer}}')).toMatch(PROSE_TOKEN)
  })
})

describe('reach tables follow the engine', () => {
  const cases = GUIDE_SOURCES.filter((g) => g.kind === 'reach').flatMap((g) => g.reach!.flatMap((r) => (['today', '2027-01-01'] as const).map((when) => [g.slug, r.programme, r.target, when, r.top] as const)))

  it.each(cases)('%s > %s (%d, %s)', (_slug, programme, target, when, top) => {
    const rows = reachRows(data, programme, target, when)
    expect(rows.length).toBeGreaterThan(0)
    const ranked = reachTarget(data, programme, target, when)
    // The order is the engine's order (fewest points, then confirmed first).
    const positions = rows.map((r) => ranked.findIndex((n) => n.card === r.need.card))
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    // The card the prose names first is the engine's top card for the example target.
    if (when === 'today' && top) expect(rows[0].cards).toContain(top)
    // A reported route never sits above a confirmed one at the same number.
    for (let i = 1; i < rows.length; i++) {
      const [a, b] = [rows[i - 1].need, rows[i].need]
      if (a.status === 'ok' && b.status === 'ok' && a.reachable && b.reachable && a.pointsNeeded === b.pointsNeeded && a.periods === b.periods) {
        expect(a.tier === 'reported' && b.tier === 'confirmed').toBe(false)
      }
    }
  })

  it('a cap smaller than the target spreads it over years', () => {
    const atlas = reachRows(data, 'singapore-krisflyer', 1_00_000, 'today').find((r) => r.cards.includes('axis-atlas'))!
    expect(atlas.need.periods).toBe(pointsNeeded(data, 'axis-atlas', 'singapore-krisflyer', 1_00_000).periods)
    expect(atlas.need.periods).toBeGreaterThan(1)
  })

  it('never leads with a catch-all card, and rows group cards with the same terms', () => {
    const rows = reachRows(data, 'air-india-maharaja-club', 50_000, 'today')
    expect(rows.some((r) => r.cards[0].endsWith('other-eligible-cards'))).toBe(false)
    const sbi = rows.find((r) => r.cards.includes('sbi-card-miles-elite'))!
    expect(sbi.cards).toEqual(expect.arrayContaining(['sbi-card-miles', 'sbi-card-miles-prime']))
  })
})

describe('family table follows the engine', () => {
  const family = GUIDE_SOURCES.find((g) => g.kind === 'family')!
  it.each(['today', '2027-01-01'] as const)('ranks by a year of Group A transfers (%s)', (when) => {
    const rows = familyRows(data, family.cards!, when)
    expect(rows.map((r) => r.card.slug).sort()).toEqual([...family.cards!].sort())
    for (let i = 1; i < rows.length; i++) expect(rows[i].fullYear ?? -1).toBeLessThanOrEqual(rows[i - 1].fullYear ?? -1)
    for (const r of rows) if (r.best && r.bestAllowance) expect(r.fullYear).toBe(transfer(data, r.card.slug, r.best.programme, r.bestAllowance.amount, when).miles)
  })

  it('Atlas falls in the ranking after its change', () => {
    const rank = (when: string) => familyRows(data, family.cards!, when).findIndex((r) => r.card.slug === 'axis-atlas')
    expect(rank('2027-01-01')).toBeGreaterThan(rank('today'))
  })

  it('the best rate is the best of the card’s Group A airlines', () => {
    const atlas = familyRows(data, family.cards!, 'today').find((r) => r.card.slug === 'axis-atlas')!
    for (const r of data.routesForCard('axis-atlas').filter((x) => x.kind === 'airline' && x.group === 'A' && x.ratio)) {
      expect(perPoint(r.ratio!)).toBeLessThanOrEqual(perPoint(atlas.best!.ratio))
    }
  })
})

describe('cap profiles', () => {
  it('reads each kind of limit from the data', () => {
    expect(capProfile(data, 'axis-atlas')!.kinds).toContain('two-groups')
    expect(capProfile(data, 'hdfc-infinia')!.kinds).toContain('monthly')
    expect(capProfile(data, 'sbi-card-miles-elite')!.kinds).toContain('no-max')
  })
})
