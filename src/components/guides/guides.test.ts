import { describe, expect, it } from 'vitest'
import { PROSE_TOKEN, pointsNeeded, reachTarget, termsAt, transfer } from '@/lib/guide/calc'
import { perPoint, ratioText } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { getGuideModel } from '@/lib/guide/load'
import { GUIDE_SOURCES, GuideError, allGuides, checkGuide, fillGuideTokens, proseOf, type GuideSource } from './content'
import { capExample, capProfile, familyPicks, reachPicks, reachRows } from './picks'

const AS_OF = '2026-12-10'

describe('guide files', () => {
  it('has a small set of guides with unique slugs, all in the older model too', () => {
    const slugs = GUIDE_SOURCES.map((g) => g.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(slugs.length).toBeGreaterThanOrEqual(8)
    expect(slugs.length).toBeLessThanOrEqual(10)
    const legacy = getGuideModel().guides.map((g) => g.slug)
    expect([...legacy].sort()).toEqual([...slugs].sort())
  })

  it.each(GUIDE_SOURCES.map((g) => [g.slug, g] as const))('%s: every token fills and no number is typed', (_slug, g) => {
    expect(() => checkGuide(data, g)).not.toThrow()
    const filled = allGuides(data).find((x) => x.slug === g.slug)!
    expect(JSON.stringify(filled)).not.toMatch(/\{\{/)
    for (const [where, text] of proseOf(g)) {
      expect(text.replace(/\{\{[^}]*\}\}/g, ''), where).not.toMatch(/\d/)
    }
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

describe('reach picks follow the engine', () => {
  const reachGuides = GUIDE_SOURCES.filter((g) => g.kind === 'reach')
  const cases = reachGuides.flatMap((g) => g.reach!.flatMap((r) => (['today', '2027-01-01'] as const).map((when) => [g.slug, r.programme, r.target, when, (r as { top?: string }).top] as const)))

  it.each(cases)('%s > %s (%d, %s)', (_slug, programme, target, when, top) => {
    const picks = reachPicks(data, programme, target, when, { asOf: AS_OF })
    expect(picks.length).toBeGreaterThan(0)
    const ranked = reachTarget(data, programme, target, when)
    // The order is the engine's order (fewest points, then confirmed first).
    const positions = picks.map((p) => ranked.findIndex((n) => n.card === p.cards[0]))
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    for (let i = 1; i < picks.length; i++) expect(picks[i].need.pointsNeeded).toBeGreaterThanOrEqual(picks[i - 1].need.pointsNeeded)
    // The guide's prose names the engine's top card for the example target.
    if (when === 'today' && top) expect(picks[0].cards).toContain(top)
    for (const p of picks) {
      const terms = termsAt(data, p.route, when)
      // Every job is true of its pick.
      if (p.job.id === 'fewest') {
        expect(p.rank).toBe(1)
        expect(p.need.best).toBe(true)
      }
      if (p.job.id === 'tied') expect(p.need.pointsNeeded).toBe(picks[0].need.pointsNeeded)
      if (p.job.id === 'no-max') expect(terms.caps).toEqual([])
      if (p.job.id === 'changes') expect(p.route.change && p.route.change.effective > AS_OF && when === 'today').toBeTruthy()
      // A reported route never takes "fewest" over a confirmed one at the same number.
      if (p.route.tier === 'reported' && (p.job.id === 'fewest' || p.job.id === 'tied')) {
        expect(ranked.some((n) => n.status === 'ok' && n.tier === 'confirmed' && n.pointsNeeded === p.need.pointsNeeded)).toBe(false)
      }
      // The verdict states the pick's own rate, or the cap that spreads it, never someone else's.
      if (p.need.ratio && !p.verdict.startsWith('The fewest')) expect(p.verdict).toContain(ratioText(p.need.ratio))
      if (p.job.id === 'fewest' && p.route.tier === 'confirmed') expect(p.verdict).toMatch(/^The fewest points of any card/)
      if (!p.need.fitsInOnePeriod) expect(p.verdict).toMatch(/spreads this target over/)
    }
    // Labels are unique on the page.
    expect(new Set(picks.map((p) => p.job.label)).size).toBe(picks.length)
  })

  it('a cap smaller than the target spreads it over years, and the pick says so', () => {
    const atlas = reachPicks(data, 'singapore-krisflyer', 1_00_000, 'today', { asOf: AS_OF }).find((p) => p.cards.includes('axis-atlas'))!
    expect(atlas.need.periods).toBe(pointsNeeded(data, 'axis-atlas', 'singapore-krisflyer', 1_00_000).periods)
    expect(atlas.need.periods).toBeGreaterThan(1)
    expect(atlas.verdict).toMatch(/calendar years/)
  })

  it('never picks a catch-all card, and rows group cards with the same terms', () => {
    const rows = reachRows(data, 'air-india-maharaja-club', 50_000, 'today')
    expect(rows.some((r) => r.cards[0].endsWith('other-eligible-cards'))).toBe(false)
    const sbi = rows.find((r) => r.cards.includes('sbi-card-miles-elite'))!
    expect(sbi.cards).toEqual(expect.arrayContaining(['sbi-card-miles', 'sbi-card-miles-prime']))
  })
})

describe('family picks follow the engine', () => {
  const family = GUIDE_SOURCES.find((g) => g.kind === 'family')!
  it.each(['today', '2027-01-01'] as const)('ranks by a year of Group A transfers (%s)', (when) => {
    const picks = familyPicks(data, family.cards!, when, 1_00_000, AS_OF)
    expect(picks.map((p) => p.card.slug).sort()).toEqual([...family.cards!].sort())
    for (let i = 1; i < picks.length; i++) expect(picks[i].fullYear ?? -1).toBeLessThanOrEqual(picks[i - 1].fullYear ?? -1)
    for (const p of picks) {
      if (p.best && p.bestAllowance) expect(p.fullYear).toBe(transfer(data, p.card.slug, p.best.programme, p.bestAllowance.amount, when).miles)
      if (p.job.id === 'most-miles') expect(p.rank).toBe(1)
      if (p.job.id === 'best-rate') expect(picks.every((q) => !q.best || perPoint(q.best.ratio) <= perPoint(p.best!.ratio))).toBe(true)
      if (p.job.id === 'changes') expect(p.change && p.change > AS_OF).toBeTruthy()
    }
  })

  it('Atlas falls in the ranking after its change', () => {
    const rank = (when: string) => familyPicks(data, family.cards!, when, 1_00_000, AS_OF).find((p) => p.card.slug === 'axis-atlas')!.rank
    expect(rank('2027-01-01')).toBeGreaterThan(rank('today'))
  })
})

describe('cap profiles', () => {
  it('reads each kind of limit from the data', () => {
    expect(capProfile(data, 'axis-atlas')!.kinds).toContain('two-groups')
    expect(capProfile(data, 'hdfc-infinia')!.kinds).toContain('monthly')
    expect(capProfile(data, 'sbi-card-miles-elite')!.kinds).toContain('no-max')
    const caps = GUIDE_SOURCES.find((g) => g.kind === 'caps')!
    for (const kind of ['two-groups', 'monthly', 'no-max'] as const) expect(capExample(data, caps.cards!, kind)).not.toBeNull()
  })
})
