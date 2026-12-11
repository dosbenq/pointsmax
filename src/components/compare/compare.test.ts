import { describe, expect, it } from 'vitest'
import { formatNumber, transfer, yearPicture } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { cardFacts as factsFile, ratingOf } from '@/lib/guide/card-facts-data'
import { factsOf, packLounge, ratingOfEntry, toEntry, unpackLounge, type CompareEntry } from './entry'
import { EXAMPLE_SPEND, headToHead, hookOf } from './head-to-head'
import { cardsFromSearch, compareCards, contenders, decide, matchUps, rivals, searchFor, spendFromSearch, type Cell } from './model'

const cell = (card: string, miles: number | null, tier: 'confirmed' | 'reported' | 'unconfirmed' | null, ratio: [number, number] | null, status: Cell['status'] = 'ok'): Cell => ({
  card, status, tier, ratio, limit: null, miles,
})

describe('decide()', () => {
  it('calls a card better only where the cards differ', () => {
    expect(decide([cell('a', 60_000, 'confirmed', [1, 2]), cell('b', 50_000, 'confirmed', [2, 1])], true)).toMatchObject({ better: 'a' })
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', 50_000, 'confirmed', [2, 1])], true)).toMatchObject({ better: null, held: false })
  })

  it('compares rates without points, and miles with them', () => {
    // a has the better rate, b more miles (a's limit holds it back).
    const cells = [cell('a', 30_000, 'confirmed', [1, 2]), cell('b', 50_000, 'confirmed', [2, 1])]
    expect(decide(cells, false).better).toBe('a')
    expect(decide(cells, true).better).toBe('b')
  })

  it('lets a confirmed rate beat a reported one at the same figure', () => {
    expect(decide([cell('a', 50_000, 'reported', [1, 1]), cell('b', 50_000, 'confirmed', [1, 1])], true)).toMatchObject({ better: 'b' })
  })

  it('never calls a reported route better than a confirmed one at the same rate', () => {
    expect(decide([cell('a', 15_000, 'confirmed', [2, 1]), cell('b', 50_000, 'reported', [2, 1])], true)).toEqual({ better: null, only: null, held: true })
    // At a strictly better rate a reported route may win.
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', 1_00_000, 'reported', [1, 1])], true)).toMatchObject({ better: 'b' })
  })

  it('calls a single card with a rate the only route, and ignores unconfirmed ones', () => {
    expect(decide([cell('a', 50_000, 'confirmed', [2, 1]), cell('b', null, 'unconfirmed', null, 'unconfirmed')], true)).toEqual({ better: null, only: 'a', held: false })
    expect(decide([cell('a', null, null, null, 'no-route'), cell('b', null, 'unconfirmed', null, 'unconfirmed')], false)).toEqual({ better: null, only: null, held: false })
  })
})

describe('compareCards()', () => {
  const c = compareCards(data, ['axis-atlas', 'hdfc-infinia'])

  it('builds the summary from the same rows as the table', () => {
    const [a, b] = c.sides
    expect(c.summary[0]).toBe(`Axis Atlas reaches ${formatNumber(a.reached.length)} and HDFC Infinia ${formatNumber(b.reached.length)} programmes; ${formatNumber(c.shared.length)} are reached by both.`)
    expect(c.rows.filter((r) => r.better === 'axis-atlas').length).toBe(a.better)
    for (const s of c.sides) for (const p of s.only) expect(c.rows.find((r) => r.programme.slug === p)?.only).toBe(s.card)
    expect(c.summary.at(-1)).toMatch(new RegExp(`^Together they reach ${formatNumber(c.union.length)} programmes`))
  })

  it('counts what holding both adds', () => {
    const widest = Math.max(...c.sides.map((s) => s.reached.length))
    const onlyCount = c.sides.reduce((n, s) => n + s.only.length, 0)
    expect(c.union.length).toBe(c.shared.length + onlyCount)
    expect(c.union.length - widest).toBe(Math.min(...c.sides.map((s) => s.only.length)))
  })

  it('never shows a number for an unconfirmed route', () => {
    for (const r of c.rows) for (const x of r.cells) if (x.status !== 'ok') expect([x.miles, x.ratio, x.limit]).toEqual([null, null, null])
  })

  it('fills the miles from each card’s own points, within the limits', () => {
    const withPoints = compareCards(data, ['axis-atlas', 'hdfc-infinia'], { 'axis-atlas': 1_00_000, 'hdfc-infinia': 1_50_000 })
    expect(withPoints.byMiles).toBe(true)
    const aeroplan = withPoints.rows.find((r) => r.programme.slug === 'air-canada-aeroplan')!
    expect(aeroplan.cells[0].miles).toBe(transfer(data, 'axis-atlas', 'air-canada-aeroplan', 1_00_000).miles)
    expect(aeroplan.cells[0].miles).toBe(60_000)
    // Points on one card only: rates decide, and only that card shows miles.
    const one = compareCards(data, ['axis-atlas', 'hdfc-infinia'], { 'axis-atlas': 1_00_000 })
    expect(one.byMiles).toBe(false)
    expect(one.rows.every((r) => r.cells[1].miles === null)).toBe(true)
  })

  it('handles three cards and drops unknown or repeated ones', () => {
    const three = compareCards(data, ['axis-atlas', 'hdfc-infinia', 'axis-atlas', 'nope', 'sbi-card-miles-elite', 'kotak-air'])
    expect(three.cards).toEqual(['axis-atlas', 'hdfc-infinia', 'sbi-card-miles-elite'])
    expect(three.summary[0]).toMatch(/reached by all three\.$/)
    expect(three.summary.join(' ')).not.toMatch(/undefined|NaN/)
  })

  it('has nothing to say about one card', () => {
    expect(compareCards(data, ['axis-atlas']).summary).toEqual([])
  })
})

describe('the URL', () => {
  it('reads ?cards= leniently and writes it back', () => {
    expect(cardsFromSearch(data, '?cards=axis-atlas,hdfc-infinia')).toEqual(['axis-atlas', 'hdfc-infinia'])
    expect(cardsFromSearch(data, '?cards=axis-atlas,nope,axis-atlas,hdfc-infinia,sbi-card-miles-elite,kotak-air')).toEqual(['axis-atlas', 'hdfc-infinia', 'sbi-card-miles-elite'])
    expect(cardsFromSearch(data, '')).toEqual([])
    expect(searchFor(['axis-atlas', 'hdfc-infinia'])).toBe('?cards=axis-atlas,hdfc-infinia')
    expect(searchFor([])).toBe('')
    expect(searchFor(['axis-atlas', 'hdfc-infinia'], 50_000)).toBe('?cards=axis-atlas,hdfc-infinia&spend=50000')
    expect(spendFromSearch('?cards=a,b&spend=50000')).toBe(50_000)
    expect(spendFromSearch('?spend=-3')).toBeNull()
    expect(spendFromSearch('?spend=0')).toBeNull()
  })
})

const entries: Record<string, CompareEntry> = Object.fromEntries(data.cards.map((c) => [c.slug, toEntry(factsFile(c.slug), ratingOf(c.slug))]))

describe('the packed entries', () => {
  it('give the engine the same year as the full facts, for every card and spend', () => {
    const sig = (y: ReturnType<typeof yearPicture>) => (y ? [y.totalPoints, y.bonusPoints, y.rows.map((r) => [r.rate.programme.slug, r.miles]), y.fee && [y.fee.annual, y.fee.waived]] : null)
    for (const c of data.cards) {
      for (const m of [0, 40_000, 1_00_000, 3_00_000]) {
        expect(sig(yearPicture(data, factsOf(c.slug, entries[c.slug]), c.slug, m))).toEqual(sig(yearPicture(data, factsFile(c.slug), c.slug, m)))
      }
    }
  })

  it('carry the rating and the lounges', () => {
    const r = ratingOf('hdfc-infinia')!
    expect(ratingOfEntry(entries['hdfc-infinia'])).toMatchObject({ score: r.status === 'rated' ? r.score : -1 })
    expect(ratingOfEntry(entries['hdfc-regalia-first'])).toHaveProperty('reason')
    for (const l of [{ kind: 'unlimited', perYear: null, condition: true, label: null }, { kind: 'count', perYear: 12, condition: true, label: null }, { kind: 'none', perYear: 0, condition: false, label: null }, { kind: 'unclear', perYear: null, condition: false, label: 'Priority Pass membership' }] as const) {
      expect(unpackLounge(packLounge(l))).toEqual(l)
    }
  })

  it('stay small: no evidence, no notes, no perk text', () => {
    const json = JSON.stringify(entries)
    expect(json.length).toBeLessThan(16_000)
    expect(json).not.toMatch(/https?:|Priority Pass \(1,000\+/)
  })
})

describe('match-ups', () => {
  const list = contenders(data, entries)
  it('pairs common, open, rated cards of two banks in one fee range, each card once', () => {
    const pairs = matchUps(list)
    expect(pairs[0]).toEqual(['hdfc-infinia', 'axis-magnus'])
    const seen = pairs.flat()
    expect(new Set(seen).size).toBe(seen.length)
    for (const [a, b] of pairs) {
      const [x, y] = [list.find((c) => c.slug === a)!, list.find((c) => c.slug === b)!]
      expect(x.bank).not.toBe(y.bank)
      expect(x.open && y.open && x.featured && y.featured).toBe(true)
      expect((Math.max(x.fee!, y.fee!) + 500) / (Math.min(x.fee!, y.fee!) + 500)).toBeLessThanOrEqual(2.25)
    }
  })

  it('suggests rivals from other banks, never a closed card', () => {
    const r = rivals(list, 'axis-atlas')
    expect(r[0]).toBe('sbi-card-miles-elite')
    for (const s of r) {
      expect(data.card(s)!.bank).not.toBe('axis')
      expect(data.card(s)!.availability).not.toBe('closed')
    }
  })
})

describe('the verdict', () => {
  const at = (cards: string[], monthly = EXAMPLE_SPEND) => headToHead(data, cards, entries, monthly, '2026-12-11')

  it('HDFC Infinia v Axis Magnus at Rs 1 lakh a month', () => {
    const h = at(['hdfc-infinia', 'axis-magnus'])
    expect(h.verdict.headline).toBe('HDFC Infinia comes out ahead')
    expect(h.verdict.sentences[0]).toBe('HDFC Infinia earns more miles (39,960 against 28,800 a year) and costs nothing at Rs 12 lakh a year; Axis Magnus reaches more programmes (27 against 21).')
    expect(hookOf(h)).toBe('HDFC Infinia earns more miles and costs less; Axis Magnus reaches further.')
  })

  it('follows the spend: below the waiver Infinia pays its fee', () => {
    const h = at(['hdfc-infinia', 'axis-magnus'], 50_000)
    expect(h.verdict.sentences.join(' ')).not.toMatch(/costs nothing/)
    expect(h.verdict.sentences.join(' ')).toMatch(/cost the same \(Rs 12,500 a year\)/)
  })

  it('Axis Atlas v SBI MILES ELITE: today, after 1 Jan 2027, and closed', () => {
    const h = at(['axis-atlas', 'sbi-card-miles-elite'])
    expect(h.verdict.headline).toBe('Each is better at something')
    const text = h.verdict.sentences.join(' ')
    expect(text).toMatch(/^Axis Atlas earns more miles today \(58,000 against 32,000 a year\)/)
    expect(text).toMatch(/Both cost about the same\./)
    expect(text).toMatch(/From 1 Jan 2027, when Axis Atlas changes its transfer rates, SBI MILES ELITE earns more \(32,000 against 14,500 a year\)\./)
    expect(text).toMatch(/Axis Atlas is closed to new applicants\./)
  })

  it('Amex Platinum Travel v HDFC Regalia Gold', () => {
    const h = at(['amex-india-platinum-travel', 'hdfc-regalia-gold'])
    expect(h.verdict.sentences[0]).toBe('Amex Platinum Travel earns more miles (27,200 against 15,000 a year); HDFC Regalia Gold costs nothing at Rs 12 lakh a year and reaches more programmes (21 against 8).')
  })

  it('marks rows only where the cards differ, never across unlike units, and says the same', () => {
    const h = at(['hdfc-infinia', 'axis-magnus'])
    const row = (k: string) => [...h.year, ...h.rating, ...h.rows].find((r) => r.key === k)!
    expect(row('annual-fee').mark.same).toBe(true)
    expect(row('waiver').mark.best).toEqual([0])
    expect(row('earn').unlike).toBe(true)
    expect(row('points').unlike).toBe(true)
    expect(row('forex').mark.same).toBe(true)
    expect(row('miles').cells[0].text).toBe('39,960')
    expect(row('who').mark.best).toEqual([1])
  })

  it('reads three cards and never prints a number that is not one', () => {
    const h = at(['axis-atlas', 'hdfc-infinia', 'sbi-card-miles-elite'])
    const all = [h.verdict.headline, ...h.verdict.sentences, ...[...h.year, ...h.rating, ...h.rows].flatMap((r) => r.cells.flatMap((c) => [c.text, c.sub ?? '']))].join(' ')
    expect(all).not.toMatch(/undefined|NaN|null|Infinity|reported/i)
  })
})

describe('choose this card if', () => {
  it('gives each card the reasons where it alone is better, with the row’s figure', () => {
    const h = headToHead(data, ['hdfc-infinia', 'axis-magnus'], entries, EXAMPLE_SPEND, '2026-12-11')
    expect(h.choose[0][0]).toBe('you want the most miles from your spend: 39,960 a year at Rs 1 lakh a month')
    expect(h.choose[0][1]).toBe('you spend Rs 10 lakh a year or more: that waives its Rs 12,500 fee')
    expect(h.choose[1]).toContain('you want your points to have more places to go: 27 programmes')
    expect(h.choose[1].join(' ')).toMatch(/easier to get: Rs 24 lakh a year/)
  })

  it('never gives a miles lead that an announced change takes away', () => {
    const h = headToHead(data, ['axis-atlas', 'sbi-card-miles-elite'], entries, EXAMPLE_SPEND, '2026-12-11')
    expect(h.choose[0].join(' ')).not.toMatch(/most miles/)
  })
})
