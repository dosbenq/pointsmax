import { describe, expect, it } from 'vitest'
import { cardFactsFile } from '../card-facts-data'
import { data } from '../client-data'
import { factsFor, parseCardFacts, type CardFacts } from './facts'
import { RATING, notRatedReason, onScale, rateAll, rateCard, ratingWhen, type Rating } from './rating'
import { bankValues, goodFor, milesPer100, milestonesAt, pointsPer100, programmeRates, watchOut, yearPicture } from './review'

const facts = (slug: string) => factsFor(cardFactsFile, slug)!
const rated = (r: Rating) => {
  if (r.status !== 'rated') throw new Error(`${r.card} is not rated: ${r.reason}`)
  return r
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T

describe('card-facts.json', () => {
  it('has facts for every card, and nothing the engine would read wrong', () => {
    expect(cardFactsFile.cards.map((c) => c.card)).toEqual(data.cards.map((c) => c.slug))
    expect(() => parseCardFacts({ schema: 1, checkedOn: null, cards: [{ ...facts('hdfc-infinia'), card: 'nope' }] }, ['hdfc-infinia'])).toThrow(/unknown card/)
    const bad = clone(facts('hdfc-infinia'))
    bad.earn!.base!.perRupees = null
    expect(() => parseCardFacts({ schema: 1, checkedOn: null, cards: [bad] }, ['hdfc-infinia'])).toThrow(/per_rupees/)
  })

  it('carries no figures for an unconfirmed earn block (HDFC Regalia First)', () => {
    const f = facts('hdfc-regalia-first')
    expect(f.earn).toEqual({ tier: 'unconfirmed', base: null, accelerated: [], excluded: [], limits: null, values: [] })
    expect(programmeRates(data, f, 'hdfc-regalia-first')).toEqual([])
    expect(yearPicture(data, f, 'hdfc-regalia-first', 100000)).toBeNull()
    expect(rateCard(data, f, 'hdfc-regalia-first').status).toBe('not-rated')
  })
})

describe('earning and miles per Rs 100', () => {
  it('reads the base rate per Rs 100', () => {
    expect(pointsPer100({ points: 5, perRupees: 150, percentBack: null, upTo: false })).toBeCloseTo(3.333, 3)
    expect(pointsPer100({ points: null, perRupees: null, percentBack: 2, upTo: false })).toBeNull()
  })

  it('carries the base rate through the best route: HDFC Infinia, 1 : 1 reported', () => {
    const m = milesPer100(data, facts('hdfc-infinia'), 'hdfc-infinia')
    expect(m.airline?.perHundred).toBeCloseTo(10 / 3, 6)
    expect(m.airline?.tier).toBe('reported')
    expect(m.groups.map((g) => g.group)).toEqual(['Star Alliance', 'oneworld', 'SkyTeam', 'Unaligned', 'Hotels'])
  })

  it('follows an announced change: Axis Atlas today 1 : 2, from 1 Jan 2027 lower', () => {
    const today = milesPer100(data, facts('axis-atlas'), 'axis-atlas').airline!
    expect(today.perHundred).toBe(4)
    const later = milesPer100(data, facts('axis-atlas'), 'axis-atlas', '2027-01-01').airline!
    expect(later.perHundred).toBeLessThan(today.perHundred)
    expect(ratingWhen(data, 'axis-atlas')).toBe('2027-01-01')
  })

  it('works out a percentage back only from the bank’s own point values', () => {
    const v = bankValues(facts('hdfc-infinia'))
    expect(v[0].rupeesPerPoint).toBe(1)
    expect(v[0].percent).toBeCloseTo(10 / 3, 6)
    expect(bankValues(facts('amex-india-platinum-travel'))).toEqual([])
  })
})

describe('the yearly picture', () => {
  it('counts the base rate and the milestones a spend reaches (Axis Atlas at Rs 1 lakh a month)', () => {
    const y = yearPicture(data, facts('axis-atlas'), 'axis-atlas', 100000)!
    expect(y.basePoints).toBe(24000)
    expect(y.bonusPoints).toBe(5000)
    expect(y.totalPoints).toBe(29000)
    const star = y.rows.find((r) => r.rate.group === 'Star Alliance')!
    expect(star.miles).toBe(58000)
    expect(star.limitedBy).toBeNull()
    expect(y.fee).toEqual({ annual: 5000, waiverSpend: null, waived: false, tier: 'confirmed' })
  })

  it('says when a yearly limit cuts the year short (Atlas Group A at Rs 3 lakh a month)', () => {
    const y = yearPicture(data, facts('axis-atlas'), 'axis-atlas', 300000)!
    expect(y.totalPoints).toBe(72000 + 10000)
    const star = y.rows.find((r) => r.rate.group === 'Star Alliance')!
    // Group A allows 30,000 EDGE Miles a year; Miles & More (Group B, 1 : 1) takes the rest.
    expect(star.rate.programme.slug).toBe('miles-and-more')
    expect(star.miles).toBe(82000)
    const aeroplan = programmeRates(data, facts('axis-atlas'), 'axis-atlas').find((r) => r.programme.slug === 'air-canada-aeroplan')!
    expect(aeroplan.perHundred).toBe(4)
  })

  it('applies a monthly limit month by month (HDFC Infinia, 1,50,000 points a month)', () => {
    const y = yearPicture(data, facts('hdfc-infinia'), 'hdfc-infinia', 50_00_000)!
    const best = y.rows.find((r) => r.rate.programme.slug === 'flying-blue' || r.rate.group === 'SkyTeam')!
    expect(best.pointsUsed).toBeLessThanOrEqual(12 * 150000)
    expect(best.limitedBy?.period).toBe('month')
  })

  it('waives the fee only at the stated spend', () => {
    expect(yearPicture(data, facts('hdfc-infinia'), 'hdfc-infinia', 83000)!.fee?.waived).toBe(false)
    expect(yearPicture(data, facts('hdfc-infinia'), 'hdfc-infinia', 83334)!.fee?.waived).toBe(true)
  })

  it('counts quarterly and monthly milestones by the share of spend in each', () => {
    const m = milestonesAt(facts('hdfc-diners-club-black-metal'), 140000)
    const q = m.find((x) => x.milestone.period === 'quarter')!
    expect(q.times).toBe(4)
    expect(q.points).toBe(40000)
    expect(m.find((x) => x.milestone.period === 'once')!.counted).toBe(false)
  })
})

describe('good for and watch out', () => {
  it('gives at most four statements, each true of the data', () => {
    for (const c of data.cards) {
      const g = goodFor(data, factsFor(cardFactsFile, c.slug), c.slug)
      expect(g.length).toBeLessThanOrEqual(4)
    }
    const infinia = goodFor(data, facts('hdfc-infinia'), 'hdfc-infinia').map((s) => s.text)
    expect(infinia).toContain('Fee waived at Rs 10 lakh a year')
    expect(goodFor(data, facts('kotak-solitaire'), 'kotak-solitaire').map((s) => s.text)).toContain('No annual fee')
  })

  it('names the most important caution', () => {
    expect(watchOut(data, facts('axis-atlas'), 'axis-atlas')?.text).toMatch(/^Transfer rates fall from 1 Jan 2027/)
    expect(watchOut(data, facts('hdfc-diners-clubmiles'), 'hdfc-diners-clubmiles')?.text).toBe('Closed to new applicants.')
    expect(watchOut(data, facts('amex-india-platinum-travel'), 'amex-india-platinum-travel')?.text).toMatch(/paused new card applications/)
    expect(watchOut(data, facts('axis-magnus'), 'axis-magnus')?.text).toMatch(/1 Jan 2027/)
  })
})

describe('the rating', () => {
  const all = rateAll(data, cardFactsFile)

  it('rates between 0 and 5 to one decimal, and says why a card is not rated', () => {
    for (const r of all) {
      if (r.status === 'rated') {
        expect(r.score).toBeGreaterThanOrEqual(0)
        expect(r.score).toBeLessThanOrEqual(5)
        expect(Math.round(r.score * 10) / 10).toBe(r.score)
        expect(r.parts.reduce((n, p) => n + p.weight, 0)).toBeCloseTo(1, 9)
      } else {
        expect(r.reason.length).toBeGreaterThan(10)
      }
    }
    expect(all.filter((r) => r.status === 'rated').length).toBeGreaterThan(35)
    expect(notRatedReason(data, facts('hdfc-tata-neu-infinity'), 'hdfc-tata-neu-infinity')).toMatch(/percentage/)
    expect(notRatedReason(data, facts('hdfc-regalia-activ'), 'hdfc-regalia-activ')).toMatch(/do not move/)
  })

  it('gives the earning part the largest weight', () => {
    const w = RATING.parts
    expect(w.earning.weight).toBeGreaterThan(Math.max(w.reach.weight, w.room.weight, w.cost.weight))
  })

  it('reads scales as straight lines between their points', () => {
    expect(onScale(0.75, RATING.parts.earning.scale)).toBeCloseTo(1.5, 9)
    expect(onScale(9, RATING.parts.earning.scale)).toBe(5)
    expect(onScale(1_000_000, RATING.parts.cost.scale)).toBe(0)
  })

  const ratedCards = all.filter((r) => r.status === 'rated').map((r) => r.card)
  const withFacts = (slug: string, change: (f: CardFacts) => void) => {
    const f = clone(facts(slug))
    change(f)
    return f
  }

  it('property: more points per rupee never lowers the score', () => {
    for (const slug of ratedCards) {
      const before = rated(rateCard(data, facts(slug), slug)).score
      for (const k of [1.25, 2, 5]) {
        const after = rated(rateCard(data, withFacts(slug, (f) => { f.earn!.base!.points = f.earn!.base!.points! * k }), slug)).score
        expect(after, `${slug} x${k}`).toBeGreaterThanOrEqual(before)
      }
    }
  })

  it('property: a higher fee never raises the score, and losing the waiver never raises it', () => {
    for (const slug of ratedCards) {
      const before = rated(rateCard(data, facts(slug), slug)).score
      for (const add of [500, 5000, 50000]) {
        const after = rated(rateCard(data, withFacts(slug, (f) => { f.fees!.annual!.amount += add }), slug)).score
        expect(after, `${slug} +${add}`).toBeLessThanOrEqual(before)
      }
      const noWaiver = rated(rateCard(data, withFacts(slug, (f) => { f.fees!.waiver = null }), slug)).score
      expect(noWaiver, slug).toBeLessThanOrEqual(before)
    }
  })

  it('property: confirming a reported earn rate never lowers the score; more milestone points never lower it', () => {
    for (const slug of ratedCards) {
      const before = rated(rateCard(data, facts(slug), slug)).score
      const confirmed = rated(rateCard(data, withFacts(slug, (f) => { f.earn!.tier = 'confirmed' }), slug)).score
      expect(confirmed, slug).toBeGreaterThanOrEqual(before)
      const bonus = rated(rateCard(data, withFacts(slug, (f) => { f.milestones.push({ spend: 100000, period: 'year', reward: 'x', bonusPoints: 10000, tier: 'confirmed' }) }), slug)).score
      expect(bonus, slug).toBeGreaterThanOrEqual(before)
    }
  })

  it('never rates a card whose earning is not confirmed, or that reaches no programme', () => {
    for (const slug of ['hdfc-regalia-first', 'hdfc-regalia-activ', 'axis-other-eligible-cards', 'hdfc-tata-neu-plus']) {
      expect(rateCard(data, facts(slug), slug).status, slug).toBe('not-rated')
    }
  })

  it('puts the big earners with reachable fees above the low earners (sanity on the real spread)', () => {
    const score = (s: string) => rated(rateCard(data, facts(s), s)).score
    expect(score('hdfc-infinia')).toBeGreaterThan(score('hdfc-regalia-gold'))
    expect(score('hdfc-regalia-gold')).toBeGreaterThan(score('hdfc-millennia'))
    expect(score('sbi-card-miles-elite')).toBeGreaterThan(score('sbi-card-miles'))
    expect(score('axis-magnus')).toBeGreaterThan(score('axis-rewards'))
  })
})
