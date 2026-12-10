import { describe, expect, it } from 'vitest'
import { accentGroup, bankAccent, BRAND_ACCENT, programmeAccent } from '../accents'
import { fixture as ix } from './fixture'
import { capPills, maxDays, MIN_MODEST, MIN_SMALL, minimumPills, timePill } from './labels'
import { fillProse, hasLooseDigits, ProseError } from './prose'
import { bankStats, cardFaq, faqJsonLd, overlap, OVERLAP_CLOSE, OVERLAP_NEAR, programmeStats, similarCards } from './relations'

describe('human-unit labels', () => {
  it('reads the longest stated wait', () => {
    expect(maxDays('Up to 1 working day')).toBe(1)
    expect(maxDays('Up to 1-2 working days')).toBe(2)
    expect(maxDays('48-96 working hours')).toBe(4)
    expect(maxDays('Usually instant; up to 48 hours, at most 7 days')).toBe(7)
    expect(maxDays('Normally immediate')).toBe(0)
    expect(maxDays(null)).toBeNull()
    expect(maxDays('Varies')).toBeNull()
  })

  it('words transfer time by threshold', () => {
    expect(timePill('Up to 1 working day')).toEqual({ text: 'Arrives within a day', tone: 'good' })
    expect(timePill('Up to 2 working days')?.text).toBe('Arrives in a few days')
    expect(timePill('5-7 working days for the airline to confirm')?.text).toBe('Arrives within a week')
    expect(timePill('Up to 21 days')).toEqual({ text: 'Can take up to 21 days', tone: 'caution' })
    expect(timePill(null)).toBeNull()
  })

  it('words minimums by threshold, with the step', () => {
    expect([MIN_SMALL, MIN_MODEST]).toEqual([1000, 2500])
    expect(minimumPills({ points: 500, multipleOf: null, programmeUnits: null, uncertain: false }).map((p) => p.text)).toEqual(['Small minimum'])
    expect(minimumPills({ points: 2000, multipleOf: 2000, programmeUnits: null, uncertain: false }).map((p) => p.text)).toEqual(['Modest minimum', 'Moves in steps of 2,000'])
    expect(minimumPills({ points: 5000, multipleOf: null, programmeUnits: null, uncertain: false })[0]).toEqual({ text: 'Large minimum', tone: 'caution' })
    expect(minimumPills(null)).toEqual([])
  })

  it('words caps, counting the partners on a shared allowance', () => {
    const route = (c: string, p: string) => {
      const r = ix.route(c, p)
      if (!r) throw new Error('fixture')
      return r
    }
    expect(capPills(ix, route('atlas', 'aeroplan'), 'atlas').map((p) => p.text)).toEqual(['Shared across 2 partners'])
    expect(capPills(ix, route('elite', 'avios'), 'elite')).toEqual([{ text: 'No maximum', tone: 'good' }])
    expect(capPills(ix, route('infinia', 'krisflyer'), 'infinia').map((p) => p.text)).toEqual(['Shared across 3 partners', 'Resets monthly'])
    expect(capPills(ix, route('plat', 'marriott'), 'plat').map((p) => p.text)).toEqual(['Per-transfer limit'])
    expect(capPills(ix, route('atlas', 'mm'), 'atlas').map((p) => p.text)).toEqual(['Yearly cap for this partner', 'Programme takes at most 2,00,000 a year'])
    expect(capPills(ix, route('infinia', 'marriott'), 'infinia')).toEqual([])
  })
})

describe('relations', () => {
  it('grades overlap and names better rates only where real', () => {
    const o = overlap(ix, 'elite', 'infinia')
    expect(o.shared).toEqual(['krisflyer'])
    expect(o.share).toBe(0.5)
    expect(o.grade).toBe('Partial')
    expect(o.better).toEqual(['krisflyer'])
    expect(overlap(ix, 'magnus', 'atlas')).toMatchObject({ grade: 'Partial', share: 0.5 })
    expect([OVERLAP_NEAR, OVERLAP_CLOSE]).toEqual([0.9, 0.66])
    // A reported rate is never "better" than a confirmed one.
    expect(overlap(ix, 'atlas', 'infinia').better).toEqual([])
    expect(similarCards(ix, 'elite').map((x) => x.other)).toEqual(['atlas', 'infinia', 'plat'])
  })

  it('computes bank and programme stats', () => {
    expect(bankStats(ix, 'axis')).toMatchObject({ cards: 2, cardsThatTransfer: 2, programmes: 4, airlines: 3, hotels: 1, routes: 5, confirmed: 5, capped: 5, changes: 2 })
    expect(bankStats(ix, 'hdfc')).toMatchObject({ unconfirmed: 1, reported: 1 })
    expect(programmeStats(ix, 'krisflyer', 20_000)).toMatchObject({ cards: 3, banks: 3, confirmedCards: 3, noMaximum: 1, cheapest: { card: 'atlas', points: 10_000, tier: 'confirmed' } })
  })

  it('answers FAQs from the data and emits structured data', () => {
    const faq = cardFaq(ix, 'atlas', 100_000)
    expect(faq.map((f) => f.question)).toEqual([
      'Which airline and hotel programmes do Axis Atlas EDGE Miles transfer to?',
      'What is the best airline transfer rate on Axis Atlas?',
      'What changes on Axis Atlas from 1 Jan 2027?',
    ])
    expect(faq[1].answer).toBe('1 : 2 to Miles & More. 1,00,000 EDGE Miles become 2,00,000 miles.')
    expect(cardFaq(ix, 'atlas', 300_000)[1].answer).toBe('1 : 2 to Miles & More. 1,00,000 EDGE Miles become 2,00,000 miles, the most its cap allows, not 3,00,000.')
    expect(faqJsonLd(faq)).toMatchObject({ '@type': 'FAQPage', mainEntity: [{ '@type': 'Question' }, {}, {}] })
  })
})

describe('numbers in prose', () => {
  it('fills tokens from the engine', () => {
    expect(fillProse(ix, 'Up to {{miles:atlas>aeroplan}} miles at {{ratio:atlas>aeroplan}}, within {{cap:atlas>aeroplan}}.', 100_000))
      .toBe('Up to 60,000 miles at 1 : 2, within 30,000 EDGE Miles a year.')
    expect(fillProse(ix, '{{miles:atlas>aeroplan@10000}} / {{points:atlas>aeroplan@40000}} / {{ratio:atlas>aeroplan|after}} from {{date:atlas-a}}', 100_000))
      .toBe('20,000 / 20,000 / 2 : 1 from 1 January 2027')
  })

  it('refuses tokens it cannot fill truthfully', () => {
    expect(() => fillProse(ix, '{{ratio:infinia>marriott}}', 1)).toThrow(ProseError)
    expect(() => fillProse(ix, '{{ratio:atlas>nowhere}}', 1)).toThrow(ProseError)
    expect(() => fillProse(ix, '{{cap:elite>avios}}', 1)).toThrow(ProseError)
    expect(() => fillProse(ix, '{{ratio:elite>avios|after}}', 1)).toThrow(ProseError)
  })

  it('finds loose digits outside tokens', () => {
    expect(hasLooseDigits('About {{miles:atlas>aeroplan@50000}} miles')).toBe(false)
    expect(hasLooseDigits('About 60,000 miles')).toBe(true)
  })
})

describe('accents', () => {
  it('maps banks and programmes to accents', () => {
    expect(bankAccent('axis')).toBe('151 39 77')
    expect(bankAccent('unknown')).toBe(BRAND_ACCENT)
    expect(accentGroup({ kind: 'hotel', alliance: null })).toBe('Hotels')
    expect(accentGroup({ kind: 'airline', alliance: null })).toBe('Unaligned')
    expect(accentGroup({ kind: 'airline', alliance: 'SkyTeam' })).toBe('SkyTeam')
    expect(programmeAccent({ kind: 'airline', alliance: 'Star Alliance' })).toBe('70 80 120')
  })
})
