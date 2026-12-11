import { describe, expect, it } from 'vitest'
import { transfer, walletReach } from './calc'
import { data } from './client-data'
import { allianceLabel, arrivalText, limitSentences, limitTerms, minimumTerms, periodsText, rankReach } from './words'
import { pointsNeeded } from './calc'

const route = (card: string, programme: string) => data.route(card, programme)!

describe('what held a transfer back', () => {
  it('says when a shared yearly allowance cuts the points', () => {
    const r = transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100000)
    expect(r.miles).toBe(60000)
    expect(limitSentences(data, r)).toEqual(['Only 30,000 of your 1,00,000 EDGE Miles can go to Group A partners this year.'])
  })

  it('says nothing when nothing held it back', () => {
    const r = transfer(data, 'axis-atlas', 'air-canada-aeroplan', 10000)
    expect(limitSentences(data, r)).toEqual([])
  })

  it('says when a transfer is below the minimum', () => {
    const r = transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100)
    expect(r.miles).toBe(0)
    expect(limitSentences(data, r)[0]).toMatch(/^The smallest transfer is 500 EDGE Miles, so nothing moves\.$/)
  })

  it('gives nothing for routes without figures', () => {
    expect(limitSentences(data, transfer(data, 'axis-atlas', 'not-a-programme', 1000))).toEqual([])
  })
})

describe('route terms in words', () => {
  it('describes the limit, minimum and time of a route', () => {
    expect(limitTerms(data, route('axis-atlas', 'air-canada-aeroplan'), 'axis-atlas')).toBe('30,000 EDGE Miles a year, shared by all Group A partners')
    expect(limitTerms(data, route('axis-atlas', 'miles-and-more'), 'axis-atlas')).toBe('1,20,000 EDGE Miles a year, shared by all Group B partners; 2,00,000 miles a year (the programme\'s own limit)')
    expect(minimumTerms(data, route('axis-atlas', 'miles-and-more'), 'axis-atlas')).toBe('500 EDGE Miles, at least 3,000 miles at Miles & More')
    expect(arrivalText('Up to 1 working day')).toMatch(/^Arrives within a day/)
    expect(arrivalText(null)).toBe('Not stated')
  })

  it('gives no limit for a route without a rate after an announced change', () => {
    expect(limitTerms(data, route('axis-atlas', 'miles-and-more'), 'axis-atlas', '2027-01-01')).toBeNull()
  })

  it('names the alliance, or the kind', () => {
    expect(allianceLabel({ kind: 'hotel', alliance: null })).toBe('Hotel')
    expect(allianceLabel({ kind: 'airline', alliance: null })).toBe('Airline')
    expect(allianceLabel({ kind: 'airline', alliance: 'oneworld' })).toBe('oneworld')
  })

  it('says when a target takes more than one period', () => {
    const big = pointsNeeded(data, 'axis-atlas', 'air-canada-aeroplan', 200000)
    expect(periodsText(big)).toBe(`Over ${big.periods} years`)
    expect(periodsText(pointsNeeded(data, 'axis-atlas', 'air-canada-aeroplan', 1000))).toBeNull()
  })
})

describe('the results order', () => {
  it('puts the most miles first and programmes without figures last', () => {
    const ranked = rankReach(walletReach(data, [{ card: 'axis-atlas', balance: 100000 }], '2027-01-01'))
    const miles = ranked.filter((r) => r.best).map((r) => r.miles ?? 0)
    expect(miles).toEqual([...miles].sort((a, b) => b - a))
    const firstBlank = ranked.findIndex((r) => !r.best)
    if (firstBlank >= 0) expect(ranked.slice(firstBlank).every((r) => !r.best)).toBe(true)
  })
})
