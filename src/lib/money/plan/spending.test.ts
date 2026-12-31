import { describe, expect, it } from 'vitest'
import { cardFacts } from '@/lib/guide/card-facts-data'
import { cardBacks } from './card-backs'
import { CAPS } from './card-limits'
import { cardMonth } from './cards'
import { mixEarn, mixOf, SPEND_KINDS, type CardLimits } from './spending'

const rs = (n: number) => n * 100
const free: CardLimits = { none: [], assumed: [], points: {}, spend: {}, together: null, all: null }
const sum = (mix: object) => Object.values(mix).reduce((n: number, v: number) => n + v, 0)

describe('a month split by kind', () => {
  it('always adds up to the total, whatever was set', () => {
    expect(sum(mixOf(rs(40_000)))).toBe(rs(40_000))
    expect(mixOf(rs(40_000))).toMatchObject({ groceries: rs(8_000), bills: rs(4_000), fuel: rs(2_000), other: rs(26_000) })
    expect(mixOf(rs(10_000), { groceries: rs(9_000), bills: rs(5_000), fuel: 0 })).toMatchObject({ groceries: rs(9_000), bills: rs(1_000), other: 0 })
  })
})

describe('what a month earns', () => {
  const mix = mixOf(rs(1_00_000), { groceries: rs(40_000), bills: rs(20_000), insurance: rs(10_000), fuel: rs(10_000) })
  it('pays the usual rate on everything when nothing is limited', () => {
    expect(mixEarn(mix, free, 1, 0.5)).toMatchObject({ back: rs(1_000), earning: rs(1_00_000) })
  })
  it('pays nothing on what the bank leaves out', () => {
    const m = mixEarn(mix, { ...free, none: ['fuel'] }, 1, 0.5)
    expect(m).toMatchObject({ back: rs(900), earning: rs(90_000) })
    expect(m.kinds.fuel).toEqual({ spent: rs(10_000), back: 0, stops: 'none' })
  })
  it('stops at the points a kind can earn, at the spending that counts, and at a shared or whole limit', () => {
    expect(mixEarn(mix, { ...free, points: { groceries: 400 } }, 1, 0.5).kinds.groceries).toMatchObject({ back: rs(200), stops: 'capped' })
    expect(mixEarn(mix, { ...free, spend: { groceries: rs(10_000) } }, 1, 0.5).kinds.groceries).toMatchObject({ back: rs(100), stops: 'capped' })
    const shared = mixEarn(mix, { ...free, together: { kinds: ['bills', 'insurance'], points: 300 } }, 1, 0.5)
    expect(shared.kinds.bills.back + shared.kinds.insurance.back).toBeCloseTo(rs(150), 6)
    expect(shared.kinds.groceries.stops).toBeNull()
    expect(mixEarn(mix, { ...free, all: 1_000 }, 1, 0.5).back).toBe(rs(500))
  })
})

describe('each card’s limits, against the words in the facts', () => {
  const backs = cardBacks()
  const facts = (slug: string) => cardFacts(slug)!.earn!
  it('names every limit it holds, and holds every monthly limit the facts name', () => {
    for (const card of backs) {
      const e = facts(card.slug)
      const words = `${e.limits ?? ''} ${e.excluded.filter((x) => /capped/.test(x)).join(' ')}`.replace(/(\d),(?=\d)/g, '$1').replace(/(\d+)k\b/g, '$1000')
      const caps = CAPS[card.slug] ?? {}
      const held = [...Object.values(caps.points ?? {}), ...Object.values(caps.spend ?? {}).map((n) => n / 100), caps.together?.points, caps.all].filter((n) => typeof n === 'number')
      for (const n of held) expect(words, `${card.slug} ${n}`).toContain(String(n))
      const named = (words.match(/\d{3,}/g) ?? []).map(Number)
      // Not held: a limit on UPI payments, one on insurance that another line says earns nothing, and Kotak's Rs 100 rounding.
      const passed: Record<string, number[]> = { 'hdfc-regalia-activ': [500], 'hdfc-bizpower': [500], 'kotak-air-plus-prime': [6300, 25_000], 'kotak-solitaire': [100] }
      for (const n of named) if (!passed[card.slug]?.includes(n)) expect(held, `${card.slug} names ${n}`).toContain(n)
    }
    for (const slug of Object.keys(CAPS)) expect(backs.map((c) => c.slug)).toContain(slug)
  })
  it('leaves out what each bank leaves out', () => {
    const none = (slug: string) => backs.find((c) => c.slug === slug)!.limits.none
    expect(none('hdfc-infinia')).toEqual(['fuel', 'rent'])
    expect(none('axis-select')).toEqual(['bills', 'insurance', 'fuel', 'rent', 'school'])
    expect(none('axis-magnus')).toEqual(['bills', 'insurance', 'fuel'])
    expect(none('hdfc-bizpower')).toEqual(['fuel', 'rent', 'school'])
    expect(none('hdfc-diners-privilege')).toEqual(['fuel', 'rent'])
    const assumed = (slug: string) => backs.find((c) => c.slug === slug)!.limits.assumed
    expect(assumed('hdfc-diners-privilege')).toEqual(['fuel', 'rent'])
    // The one list that does not name fuel, and HDFC's own word that no card of its earns on rent.
    expect(backs.filter((c) => c.excluded.length && c.limits.assumed.includes('fuel')).map((c) => c.slug)).toEqual(['hdfc-shoppers-stop-black'])
    expect(backs.filter((c) => c.excluded.length && c.limits.assumed.includes('rent')).every((c) => c.slug.startsWith('hdfc-'))).toBe(true)
    expect(backs.filter((c) => c.slug.startsWith('hdfc-') && !c.limits.none.includes('rent'))).toEqual([])
  })
  it('holds HDFC’s grocery limits: 2,000 points a month on the dearer cards, 1,000 on the rest', () => {
    const cap = (slug: string) => backs.find((c) => c.slug === slug)?.limits.points.groceries
    expect(['hdfc-infinia', 'hdfc-regalia-gold', 'hdfc-diners-club-black', 'hdfc-tata-neu-infinity'].map(cap)).toEqual([2_000, 2_000, 2_000, 2_000])
    expect(['hdfc-millennia', 'hdfc-moneyback', 'hdfc-tata-neu-plus'].filter((x) => backs.some((c) => c.slug === x)).map(cap).every((n) => n === 1_000)).toBe(true)
    expect(backs.filter((c) => !c.slug.startsWith('hdfc-') && c.limits.points.groceries)).toEqual([])
  })
  it('turns a card’s points limit into rupees at the value being used', () => {
    const millennia = backs.find((c) => c.slug === 'hdfc-millennia')!
    expect(cardMonth(millennia, mixOf(rs(3_00_000), { groceries: 0, bills: 0, fuel: 0 }), 'best').back).toBe(rs(1_000))
    const gold = backs.find((c) => c.slug === 'hdfc-regalia-gold')!
    const month = cardMonth(gold, mixOf(rs(2_00_000), { groceries: rs(1_00_000), bills: 0, fuel: 0 }), 'best')
    expect(month.kinds.groceries.back).toBeCloseTo(rs(2_000 * gold.best.perPoint!), 6)
    expect(SPEND_KINDS.every((k) => month.kinds[k.id].back >= 0)).toBe(true)
  })
})
