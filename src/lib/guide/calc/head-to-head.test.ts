import { describe, expect, it } from 'vitest'
import { cardFactsFile } from '../card-facts-data'
import { data } from '../client-data'
import { factsFor } from './facts'
import { cardReach, cardYear, contest, loungeLevel, loungeValue, markBest, reachValue, soleWinner } from './head-to-head'
import { yearPicture } from './review'

const facts = (slug: string) => factsFor(cardFactsFile, slug)

describe('markBest()', () => {
  it('marks the single best, a shared top, the same and nothing to compare', () => {
    expect(markBest([3, 5], 'higher')).toEqual({ best: [1], same: false, open: false })
    expect(markBest([3, 5], 'lower')).toEqual({ best: [0], same: false, open: false })
    expect(markBest([5, 5, 2], 'higher')).toEqual({ best: [0, 1], same: false, open: false })
    expect(markBest([4, 4], 'higher')).toEqual({ best: [], same: true, open: false })
    expect(markBest([4, null], 'higher')).toEqual({ best: [], same: false, open: true })
    expect(markBest([null, 3, 1], 'lower').best).toEqual([2])
    expect(markBest([Infinity, 12], 'higher').best).toEqual([0])
    expect(soleWinner(markBest([5, 5, 2], 'higher'))).toBeNull()
    expect(soleWinner(markBest([1, 2], 'higher'))).toBe(1)
  })
})

describe('loungeLevel()', () => {
  it('reads every card’s lounge terms without guessing', () => {
    expect(loungeLevel('Unlimited, primary and add-on cardholders')).toMatchObject({ kind: 'unlimited', condition: false })
    expect(loungeLevel('unlimited at select Indian lounges (needs Rs 50,000 eligible spend in the previous 3 calendar months); 4 guest visits a calendar year')).toMatchObject({ kind: 'unlimited', condition: true })
    expect(loungeLevel('3 visits per calendar quarter (12 a year), only if the previous quarter spend was Rs 60,000 or more')).toMatchObject({ kind: 'count', perYear: 12, condition: true })
    expect(loungeLevel('8 a year at Silver tier, 12 at Gold, 18 at Platinum (guest visits count within these)')).toMatchObject({ kind: 'count', perYear: 8 })
    expect(loungeLevel('2 vouchers per calendar quarter (up to 8 a year), on Rs 50,000 or more spend in the quarter')).toMatchObject({ perYear: 8, condition: true })
    expect(loungeLevel('Up to 2 vouchers per quarter on Rs 1 lakh spend in the calendar quarter')).toMatchObject({ perYear: 8, condition: true })
    expect(loungeLevel('up to 2 complimentary Priority Pass visits a calendar year (enrolment based); further visits charged')).toMatchObject({ kind: 'count', perYear: 2 })
    expect(loungeLevel('8 a calendar quarter on Visa, 6 a quarter on Mastercard')).toMatchObject({ perYear: 24 })
    expect(loungeLevel('From 1 Jul 2026: 3 lounge vouchers per calendar quarter on Rs 60,000 spend in the previous quarter')).toMatchObject({ perYear: 12 })
    expect(loungeLevel('16 a year (4 per quarter)')).toMatchObject({ perYear: 16, condition: false })
    expect(loungeLevel('None (stopped from 1 Dec 2023)').kind).toBe('none')
    expect(loungeLevel(null).kind).toBe('none')
    expect(loungeLevel('none free: complimentary Priority Pass membership but a usage fee of $27 is charged').kind).toBe('none')
    expect(loungeLevel('Priority Pass membership; you pay for each visit').kind).toBe('none')
    expect(loungeLevel('1 of the 3 vouchers a quarter can be used abroad')).toMatchObject({ kind: 'unclear', label: '1 of the 3 vouchers a quarter can be used abroad' })
    expect(loungeLevel('Domestic lounges in the Global Lounge Collection; no visit limit stated')).toMatchObject({ kind: 'unclear', label: 'Domestic lounges in the Global Lounge Collection' })
  })

  it('reads every lounge line in the facts as something', () => {
    for (const c of cardFactsFile.cards) {
      for (const t of [c.perks?.loungeDomestic, c.perks?.loungeInternational]) {
        const l = loungeLevel(t)
        if (l.kind === 'count') expect(l.perYear).toBeGreaterThan(0)
        if (l.kind === 'unclear') expect(l.label).toBeTruthy()
      }
    }
  })

  it('ranks unlimited over a count over none, and a condition just below the same level without one', () => {
    const v = (t: string) => loungeValue(loungeLevel(t))!
    expect(v('Unlimited')).toBeGreaterThan(v('unlimited, needs Rs 50,000 spend'))
    expect(v('unlimited, needs Rs 50,000 spend')).toBeGreaterThan(v('16 a year'))
    expect(v('16 a year')).toBeGreaterThan(v('12 a year'))
    expect(v('12 a year')).toBeGreaterThan(v('12 a year, on Rs 60,000 spend'))
    expect(v('2 a year')).toBeGreaterThan(v('None'))
    expect(loungeValue(loungeLevel('Priority Pass membership'))).toBeNull()
  })
})

describe('cardYear()', () => {
  it('takes the year from yearPicture: HDFC Infinia at Rs 1 lakh a month', () => {
    const y = cardYear(data, facts('hdfc-infinia'), 'hdfc-infinia', 1_00_000)
    const p = yearPicture(data, facts('hdfc-infinia'), 'hdfc-infinia', 1_00_000)!
    expect(y.points).toBe(p.totalPoints)
    expect(y.points).toBe(39_960)
    expect(y.best?.miles).toBe(39_960)
    expect(y.best?.rate.programme.kind).toBe('airline')
    expect(y).toMatchObject({ annualFee: 12_500, waiverSpend: 10_00_000, waived: true, feePaid: 0, change: null })
  })

  it('charges the fee below the waiver', () => {
    expect(cardYear(data, facts('axis-magnus'), 'axis-magnus', 1_00_000)).toMatchObject({ feePaid: 12_500, waived: false })
    expect(cardYear(data, facts('hdfc-infinia'), 'hdfc-infinia', 50_000)).toMatchObject({ feePaid: 12_500, waived: false })
  })

  it('looks past an announced change: Axis Atlas from 1 Jan 2027', () => {
    const y = cardYear(data, facts('axis-atlas'), 'axis-atlas', 1_00_000, '2026-12-11')
    expect(y.change?.date).toBe('2027-01-01')
    expect(y.change!.best!.miles).toBeLessThan(y.best!.miles)
    // Read on the date itself, nothing is ahead.
    expect(cardYear(data, facts('axis-atlas'), 'axis-atlas', 1_00_000, '2027-01-01').change).toBeNull()
  })

  it('knows the fee even without a base rate', () => {
    const y = cardYear(data, facts('hdfc-regalia-first'), 'hdfc-regalia-first', 1_00_000)
    expect(y.points).toBeNull()
    expect(y.annualFee).toBe(1000)
  })
})

describe('contest()', () => {
  const at = (cards: string[], monthly = 1_00_000, when = '2026-12-11') =>
    contest(cards.map((c) => cardYear(data, facts(c), c, monthly, when)), cards.map((c) => cardReach(data, c, when)))

  it('Infinia v Magnus at Rs 1 lakh a month: Infinia earns more and costs nothing, Magnus reaches more', () => {
    const c = at(['hdfc-infinia', 'axis-magnus'])
    expect(soleWinner(c.miles)).toBe(0)
    expect(soleWinner(c.cost)).toBe(0)
    expect(soleWinner(c.reach)).toBe(1)
    expect(c.milesLater).toBeNull()
  })

  it('Atlas v Miles Elite: Atlas earns more today; after 1 Jan 2027 Miles Elite does', () => {
    const c = at(['axis-atlas', 'sbi-card-miles-elite'])
    expect(soleWinner(c.miles)).toBe(0)
    expect(c.milesLater?.date).toBe('2027-01-01')
    expect(soleWinner(c.milesLater!.mark)).toBe(1)
  })

  it('counts alliances before programmes', () => {
    const r = cardReach(data, 'hdfc-infinia')
    expect(r.alliances).toEqual(['Star Alliance', 'oneworld', 'SkyTeam'])
    expect(reachValue(r)).toBe(3000 + r.programmes.length)
    expect(r.airlines + r.hotels).toBe(r.programmes.length)
  })
})
