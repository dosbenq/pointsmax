import { describe, expect, it } from 'vitest'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { changesAhead, effectiveWhen, EXAMPLE_STATE, isExample, sharedFromQuery, startCards } from './model'

describe('home model', () => {
  it('offers featured cards, one bank at a time, in the featured order', () => {
    const six = startCards(data, 6)
    expect(six).toHaveLength(6)
    expect(new Set(six.map((s) => data.card(s)!.bank)).size).toBe(data.banks.length)
    expect(six.every((s) => data.card(s)!.featured)).toBe(true)
    const featuredHdfc = data.cards.filter((c) => c.featured && c.bank === 'hdfc').map((c) => c.slug)
    expect(six[0]).toBe(featuredHdfc[0])
    expect(startCards(data, 8)[6]).toBe(featuredHdfc[1])
  })

  it('labels the example as one', () => {
    expect(EXAMPLE_STATE.cards.every((c) => c.balance === EXAMPLE_POINTS)).toBe(true)
    expect(isExample(EXAMPLE_STATE)).toBe(true)
    expect(isExample({ ...EXAMPLE_STATE, cards: EXAMPLE_STATE.cards.slice(1) })).toBe(false)
  })

  it('reads a shared wallet, the older single-card link, or nothing', () => {
    expect(sharedFromQuery(data, '?w=1~axis-atlas.100000~g:singapore-krisflyer.5~m:marble-stand')?.cards).toEqual([{ card: 'axis-atlas', balance: 100000 }])
    expect(sharedFromQuery(data, '?card=axis-atlas&points=50000')).toEqual({ v: 1, cards: [{ card: 'axis-atlas', balance: 50000 }], when: 'today' })
    expect(sharedFromQuery(data, '?card=nope&points=5')).toBeNull()
    expect(sharedFromQuery(data, '?w=1~')).toBeNull()
    expect(sharedFromQuery(data, '')).toBeNull()
  })

  it('uses the reader’s date, and a chosen change date only while it is ahead', () => {
    expect(effectiveWhen('today', '2026-12-10')).toBe('2026-12-10')
    expect(effectiveWhen('2027-01-01', '2026-12-10')).toBe('2027-01-01')
    expect(effectiveWhen('2027-01-01', '2027-02-01')).toBe('2027-02-01')
  })

  it('lists the rate changes ahead for the cards held', () => {
    expect(changesAhead(data, ['axis-atlas', 'hdfc-infinia'], '2026-12-10')).toEqual([{ date: '2027-01-01', cards: ['axis-atlas'] }])
    expect(changesAhead(data, ['axis-atlas'], '2027-01-01')).toEqual([])
  })
})
