import { describe, expect, it } from 'vitest'
import { transfer } from '@/lib/guide/calc'
import { data, EXAMPLE_POINTS, RATES_CHECKED } from '@/lib/guide/client-data'
import { cardWall, nextChange, programmeWall, routeCounts } from './home-model'

describe('nextChange', () => {
  it('finds the next announced transfer change and the steepest cut per card', () => {
    const next = nextChange(data, RATES_CHECKED, EXAMPLE_POINTS)
    expect(next?.date).toBe('2027-01-01')
    expect(next?.cards.map((c) => c.slug)).toEqual(expect.arrayContaining(['axis-atlas', 'axis-magnus-for-burgundy']))
    const atlas = next?.examples.find((e) => e.card.slug === 'axis-atlas')
    expect(atlas).toBeDefined()
    if (!atlas) return
    expect(atlas.before).toBe(transfer(data, 'axis-atlas', atlas.programme.slug, EXAMPLE_POINTS).miles)
    expect(atlas.after).toBe(transfer(data, 'axis-atlas', atlas.programme.slug, EXAMPLE_POINTS, '2027-01-01').miles)
    // Group A goes from 1:2 to 2:1: three quarters of the miles go.
    expect(atlas.after / atlas.before).toBe(0.25)
  })
  it('is null when nothing is ahead', () => {
    expect(nextChange(data, '2099-01-01', EXAMPLE_POINTS)).toBeNull()
  })
})

describe('walls', () => {
  it('groups cards by bank, a few each, featured first', () => {
    const wall = cardWall(data)
    expect(wall.map((g) => g.bank)).toEqual(data.banks.map((b) => b.slug))
    for (const g of wall) {
      expect(g.cards.length).toBeLessThanOrEqual(3)
      expect(g.total).toBe(data.cards.filter((c) => c.bank === g.bank).length)
    }
    expect(wall.find((g) => g.bank === 'hdfc')?.cards[0].card.featured).toBe(true)
  })
  it('lists every programme once, by alliance then hotels', () => {
    const wall = programmeWall(data)
    expect(wall.flatMap((g) => g.items).length).toBe(data.programmes.length)
    expect(wall[wall.length - 1].id).toBe('Hotels')
  })
  it('counts routes by tier', () => {
    const c = routeCounts(data)
    expect(c.confirmed + c.reported + c.unconfirmed).toBe(c.total)
    expect(c.total).toBe(data.data.routes.reduce((n, r) => n + r.cards.length, 0))
  })
})
