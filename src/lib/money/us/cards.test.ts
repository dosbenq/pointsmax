import { expect, it } from 'vitest'
import { bestPair, carriedUs, guessMix, NO_SPEND, US_CARDS, usEarn, type UsMix } from './cards'

const card = (id: string) => US_CARDS.find((c) => c.id === id)!
const mix = (m: Partial<UsMix>): UsMix => Object.fromEntries(Object.entries({ ...NO_SPEND, ...m }).map(([k, v]) => [k, v * 100])) as UsMix

it('stops at a yearly cap, and takes the fee off', () => {
  // 6,000 at 6%, 3,600 at 1%.
  expect(usEarn(card('bcp'), mix({ groceries: 800 }))).toMatchObject({ back: 396_00, net: 301_00 })
})
it('makes the choice a card offers', () => {
  expect(usEarn(card('custom'), mix({ dining: 600, gas: 100 }))).toMatchObject({ chose: 'dining', back: (25 * 12 + 1 * 12 + 1 * 12) * 100 })
  // 3% and 2% share 10,000 a year: 7,200 of eating out, then 2,800 of groceries.
  expect(usEarn(card('bofa'), mix({ dining: 600, groceries: 600 })).back).toBe((216 + 56 + 44) * 100)
})
it('two cards leave at least what one does', () => {
  const m = guessMix(2000_00)
  expect(Object.values(m).reduce((a, b) => a + b)).toBe(2000_00)
  const pair = bestPair(m)
  expect(pair.net).toBeGreaterThanOrEqual(Math.max(...US_CARDS.map((c) => usEarn(c, m).net)))
  expect(bestPair(m, [card('active')]).cards).toContain(card('active'))
})
it('a carried balance grows daily', () => expect(carriedUs(1000_00, 0.21)).toBe(233_60))
