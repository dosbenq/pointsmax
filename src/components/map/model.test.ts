import { describe, expect, it } from 'vitest'
import { PLACES } from '@/lib/geo/places'
import { groupRows, placeRows, summarise } from './model'

const state = { v: 1 as const, home: 'BOM', been: ['DXB', 'AUH', 'SIN'], want: ['TYO', 'DXB'] }

describe('placeRows', () => {
  it('measures from home, carries the marks, and has no reach until the engine supplies it', () => {
    const rows = placeRows(PLACES, state)
    const dxb = rows.find((r) => r.id === 'DXB')!
    expect(dxb).toMatchObject({ been: true, want: true, reach: null, heading: 'north-west' })
    expect(dxb.km).toBeGreaterThan(1900)
    expect(dxb.km).toBeLessThan(1960)
    expect(rows.every((r) => r.reach === null)).toBe(true)
    expect(placeRows(PLACES, state, { TYO: 'almost' }).find((r) => r.id === 'TYO')!.reach).toBe('almost')
  })

  it('counts places and distinct countries', () => {
    const s = summarise(placeRows(PLACES, state))
    expect(s).toMatchObject({ been: 3, want: 2, counts: { all: PLACES.length, been: 3, want: 2 } })
    expect(s.beenCountries.sort()).toEqual(['702', '784'])
  })

  it('groups by region in a fixed order, and filters', () => {
    const rows = placeRows(PLACES, state)
    const all = groupRows(rows, 'all')
    expect(all.reduce((n, g) => n + g.rows.length, 0)).toBe(PLACES.length)
    expect(all[0].id).toBe('south-asia')
    expect(groupRows(rows, 'been').flatMap((g) => g.rows.map((r) => r.id))).toEqual(['DXB', 'AUH', 'SIN'])
    expect(groupRows(rows, 'want').flatMap((g) => g.rows.map((r) => r.id))).toEqual(['DXB', 'TYO'])
    // Nearest to home first in each group.
    for (const g of all) expect(g.rows.map((r) => r.km)).toEqual([...g.rows.map((r) => r.km)].sort((a, b) => a - b))
    const southAsia = (home: string) => groupRows(placeRows(PLACES, { ...state, home }), 'all')[0].rows.map((r) => r.id)
    expect(southAsia('DEL')[0]).toBe('KTM')
    expect(southAsia('MAA')[0]).toBe('CMB')
  })
})

describe('reach, once the engine supplies it', () => {
  it('is carried per place and said in the row label; absent, nothing is said', async () => {
    const { rowLabel } = await import('./model')
    const { homeOf } = await import('@/lib/geo/places')
    const rows = placeRows(PLACES, state, { TYO: 'in', DPS: 'none' })
    const tyo = rows.find((r) => r.id === 'TYO')!
    expect(rowLabel(tyo, homeOf('BOM'), '6,720')).toBe('Tokyo, Japan. 6,720 km from Mumbai. Within reach. Want to go.')
    const plain = placeRows(PLACES, state).find((r) => r.id === 'TYO')!
    expect(rowLabel(plain, homeOf('BOM'), '6,720')).not.toMatch(/reach/i)
  })
})
