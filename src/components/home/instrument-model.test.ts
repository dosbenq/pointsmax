import { describe, expect, it } from 'vitest'
import { transfer } from '@/lib/guide/calc'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import {
  buildBoard, deckSlugs, sentenceFit, shortCardName, DECK, EXAMPLE_CARD, instrumentQuery, limitWords, parseInstrumentQuery, seedFromWallet, sharedAllowances, validWhen, whenOptions,
} from './instrument-model'

describe('buildBoard', () => {
  const board = buildBoard(data, 'axis-atlas', 1_00_000)

  it('lists every route of the card once, grouped by alliance then hotels', () => {
    const rows = board.groups.flatMap((g) => g.rows)
    expect(rows).toHaveLength(data.routesForCard('axis-atlas').length)
    expect(board.total).toBe(rows.length)
    expect(board.groups.map((g) => g.id)).toEqual(['Star Alliance', 'oneworld', 'SkyTeam', 'Unaligned', 'Hotels'])
    expect(board.groups.find((g) => g.id === 'Hotels')?.rows.every((r) => r.programme.kind === 'hotel')).toBe(true)
  })

  it('takes every number from transfer(), within the caps', () => {
    const aeroplan = board.groups.flatMap((g) => g.rows).find((r) => r.programme.slug === 'air-canada-aeroplan')
    expect(aeroplan?.result).toEqual(transfer(data, 'axis-atlas', 'air-canada-aeroplan', 1_00_000))
    // Group A allows 30,000 EDGE Miles a year: 60,000 miles, not 2,00,000.
    expect(aeroplan?.result.miles).toBe(60_000)
    expect(aeroplan?.capped).toBe(true)
    expect(aeroplan?.shared?.label).toBe('Group A')
  })

  it('names the shared allowances with the partners on each', () => {
    const labels = sharedAllowances(data, 'axis-atlas').map((s) => [s.label, s.programmes.length])
    expect(labels).toContainEqual(['Group A', 18])
    expect(labels).toContainEqual(['Group B', 9])
    expect(sharedAllowances(data, 'sbi-card-miles-elite')).toEqual([])
    expect(sharedAllowances(data, 'hdfc-infinia')[0]?.label).toBe('Monthly allowance')
  })

  it('sorts rows by what arrives, numbered first', () => {
    for (const g of board.groups) {
      const miles = g.rows.filter((r) => r.numbered).map((r) => r.result.miles)
      expect(miles).toEqual([...miles].sort((a, b) => b - a))
      const firstUnnumbered = g.rows.findIndex((r) => !r.numbered)
      if (firstUnnumbered >= 0) expect(g.rows.slice(firstUnnumbered).every((r) => !r.numbered)).toBe(true)
    }
  })

  it('opens on the alliance airline where the most arrives, not a regional airline with more units', () => {
    expect(board.best?.programme.kind).toBe('airline')
    expect(board.bestRole).toBe('alliance-airline')
    const allianceRows = board.groups.filter((g) => g.id === 'Star Alliance' || g.id === 'oneworld' || g.id === 'SkyTeam').flatMap((g) => g.rows)
    const max = Math.max(...allianceRows.map((r) => r.result.miles))
    expect(board.best?.result.miles).toBe(max)
    expect(board.best?.programme.slug).not.toBe('airasia-rewards')
  })

  it('counts partners an announced change leaves unstated as still reached', () => {
    const after = buildBoard(data, 'axis-atlas', 1_00_000, '2027-01-01')
    expect(after.unstated).toBeGreaterThan(0)
    expect(after.numbered + after.unstated).toBe(buildBoard(data, 'axis-atlas', 1_00_000).numbered)
  })

  it('never numbers an unconfirmed route', () => {
    const b = buildBoard(data, 'hdfc-infinia', 1_00_000)
    const marriott = b.groups.flatMap((g) => g.rows).find((r) => r.programme.slug === 'marriott-bonvoy')
    expect(marriott?.numbered).toBe(false)
    expect(marriott?.result.miles).toBe(0)
    expect(b.best?.result.tier === 'unconfirmed').toBe(false)
  })

  it('uses the announced rates after the change date', () => {
    const after = buildBoard(data, 'axis-atlas', 1_00_000, '2027-01-01')
    const aeroplan = after.groups.flatMap((g) => g.rows).find((r) => r.programme.slug === 'air-canada-aeroplan')
    expect(aeroplan?.result.miles).toBe(transfer(data, 'axis-atlas', 'air-canada-aeroplan', 1_00_000, '2027-01-01').miles)
    expect(aeroplan?.result.changed).toBe(true)
  })

  it('handles a card with no routes', () => {
    const b = buildBoard(data, 'hdfc-tata-neu-plus', 1_00_000)
    expect(b.groups).toEqual([])
    expect(b.best).toBeNull()
  })
})

describe('limitWords', () => {
  it('explains a shared cap with its exact terms', () => {
    const r = transfer(data, 'axis-atlas', 'singapore-krisflyer', 1_00_000)
    expect(limitWords(data, r, 'EDGE Miles')).toBe('The allowance is 30,000 EDGE Miles a year (shared by all Group A partners), so 30,000 of 1,00,000 move.')
  })
  it('says nothing when every point moves', () => {
    expect(limitWords(data, transfer(data, 'sbi-card-miles-elite', 'air-canada-aeroplan', 1_00_000), 'Travel Credits')).toBeNull()
  })
  it('explains steps and minimums', () => {
    expect(limitWords(data, transfer(data, 'kotak-air-plus', 'marriott-bonvoy', 1_00_000), 'Air Miles')).toMatch(/steps of 3/)
    expect(limitWords(data, transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100), 'EDGE Miles')).toMatch(/minimum transfer \(500 EDGE Miles\)/)
  })
})

describe('inputs', () => {
  it('fans the usual cards and swaps in another', () => {
    expect(deckSlugs('axis-atlas')).toEqual([...DECK])
    const d = deckSlugs('icici-times-black')
    expect(d).toHaveLength(DECK.length)
    expect(d).toContain('icici-times-black')
  })

  it('offers change dates only for cards that have them', () => {
    expect(whenOptions(data, 'axis-atlas')).toEqual(['today', '2027-01-01'])
    expect(whenOptions(data, 'hdfc-infinia')).toEqual(['today'])
    expect(validWhen(data, 'hdfc-infinia', '2027-01-01')).toBe('today')
  })

  it('seeds from the first card in a saved wallet', () => {
    expect(seedFromWallet(data, { cards: [], when: 'today' }, EXAMPLE_POINTS)).toBeNull()
    expect(seedFromWallet(data, { cards: [{ card: 'hdfc-infinia', balance: 2_40_000 }, { card: 'axis-atlas', balance: null }], when: '2027-01-01' }, EXAMPLE_POINTS))
      .toEqual({ card: 'hdfc-infinia', points: 2_40_000, when: 'today', ownBalance: true })
    expect(seedFromWallet(data, { cards: [{ card: 'axis-atlas', balance: null }], when: '2027-01-01' }, EXAMPLE_POINTS))
      .toEqual({ card: 'axis-atlas', points: EXAMPLE_POINTS, when: '2027-01-01', ownBalance: false })
  })

  it('round-trips the query string, writing only what differs', () => {
    const example = { card: EXAMPLE_CARD, points: EXAMPLE_POINTS, when: 'today' }
    expect(instrumentQuery(example, example)).toBe('')
    const q = instrumentQuery({ card: 'axis-atlas', points: 2_00_000, when: '2027-01-01' }, example)
    expect(q).toBe('?points=200000&when=2027-01-01')
    expect(parseInstrumentQuery(data, '?card=hdfc-infinia&points=50000&when=2027-01-01')).toEqual({ card: 'hdfc-infinia', points: 50_000 })
    expect(parseInstrumentQuery(data, '?card=nope&points=-4')).toEqual({})
  })
})

describe('shortCardName', () => {
  it('says the card as people do', () => {
    const say = (slug: string) => {
      const c = data.card(slug)
      return c ? shortCardName(c.name, data.bank(c.bank)?.name ?? '') : ''
    }
    expect(say('axis-atlas')).toBe('Atlas')
    expect(say('hdfc-infinia')).toBe('Infinia')
    expect(say('amex-india-membership-rewards-credit-card')).toBe('Membership Rewards')
    expect(say('hdfc-shoppers-stop-black')).toBe('Shoppers Stop Black')
    for (const c of data.cards) expect(say(c.slug).length).toBeGreaterThanOrEqual(3)
  })
})

describe('sentenceFit', () => {
  it('keeps the example at full size and sets longer sentences smaller', () => {
    expect(sentenceFit('I have 1,00,000 EDGE Miles on my Atlas. Show me where they can go today.')).toBe(1)
    const long = 'I have 1,00,00,000 Reward Points on my Diners Club Black Metal. Show me where they can go from 1 Jan 2027.'
    const f = sentenceFit(long)
    expect(f).toBeLessThan(1)
    // Height needed grows with length times size squared: the long one needs no more than the reserved room.
    expect(long.length * f * f).toBeLessThanOrEqual(76.5)
  })
})
