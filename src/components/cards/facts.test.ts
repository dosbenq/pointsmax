import { describe, expect, it } from 'vitest'
import { transfer } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import {
  EMPTY_FILTER, allianceFit, similarForPage, bankCardsByReach, bankHowItWorks, bankProgrammes, cardCharacter, filterFromQuery, filterToQuery, heroFigure, indexEntries,
  indexEntry, limitText, moreFaq, passes, routeSections, sectionAllowance, unconfirmedRoutes,
} from './facts'

const names = Object.fromEntries(data.programmes.map((p) => [p.slug, p.name]))

describe('routeSections', () => {
  it('groups Axis Atlas by its two shared allowances', () => {
    const s = routeSections(data, 'axis-atlas')
    expect(s.map((x) => x.title)).toEqual(['Group A', 'Group B'])
    expect(s.reduce((n, x) => n + x.routes.length, 0)).toBe(data.routesForCard('axis-atlas').length)
    expect(sectionAllowance(data, 'axis-atlas', s[0], 'today')?.allowance.amount).toBe(30000)
  })

  it('keeps sections stable after the announced change', () => {
    const today = routeSections(data, 'axis-atlas').map((x) => x.routes.length)
    const after = routeSections(data, 'axis-atlas', '2027-01-01').map((x) => x.routes.length)
    expect(after).toEqual(today)
  })

  it('groups uncapped cards by alliance and hotels, unconfirmed apart', () => {
    const s = routeSections(data, 'kotak-air-plus')
    expect(s.every((x) => x.kind === 'group')).toBe(true)
    expect(s.map((x) => x.group)).toContain('Hotels')
    expect(unconfirmedRoutes(data, 'kotak-air-plus').map((r) => r.programme)).toEqual(['air-india-maharaja-club'])
    expect(s.flatMap((x) => x.routes).some((r) => r.tier === 'unconfirmed')).toBe(false)
  })

  it('puts HDFC Infinia SmartBuy partners in one monthly allowance and the rest by alliance', () => {
    const s = routeSections(data, 'hdfc-infinia')
    expect(s[0].kind).toBe('allowance')
    expect(s[0].title).toBe('One monthly allowance')
    expect(s.slice(1).flatMap((x) => x.routes).map((r) => r.programme)).toContain('singapore-krisflyer')
  })

  it('has nothing for a card with no transfers', () => {
    expect(routeSections(data, 'hdfc-tata-neu-infinity')).toEqual([])
  })
})

describe('heroFigure', () => {
  it('leads with breadth on a wide card', () => {
    expect(heroFigure(data, 'axis-atlas')).toMatchObject({ kind: 'programmes', value: 27, of: data.programmes.length })
  })
  it('says none when there are no transfers', () => {
    expect(heroFigure(data, 'hdfc-tata-neu-infinity')).toEqual({ kind: 'none' })
  })
  it('falls back to programmes when a thin card has no confirmed rate', () => {
    expect(heroFigure(data, 'icici-emeralde-private-metal')).toMatchObject({ kind: 'programmes', value: 1 })
  })
})

describe('words', () => {
  it('describes a card from its facts', () => {
    expect(cardCharacter(data, 'axis-atlas')).toBe('A wide card, Star Alliance leaning: 27 programmes, every one drawing on one of two shared yearly allowances.')
    expect(cardCharacter(data, 'icici-emeralde-private-metal')).toMatch(/^A single-route card: one programme, .+\. Its rates are reported, not published by the bank\.$/)
    expect(cardCharacter(data, 'hdfc-tata-neu-infinity')).toMatch(/do not move/)
    expect(cardCharacter(data, 'kotak-air-plus')).toMatch(/none with a maximum/)
  })

  it('explains what limited a transfer', () => {
    const r = transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100000)
    expect(limitText(data, r, 'EDGE Miles')).toBe('The Group A allowance (30,000 EDGE Miles a year) lets 30,000 EDGE Miles through.')
    expect(limitText(data, transfer(data, 'axis-atlas', 'air-canada-aeroplan', 10000), 'EDGE Miles')).toBeNull()
    expect(limitText(data, transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100), 'EDGE Miles')).toMatch(/Below the minimum of 500/)
  })

  it('answers the cap and minimum questions', () => {
    const faq = moreFaq(data, 'axis-atlas')
    expect(faq[0].answer).toMatch(/^Yes\. 30,000 EDGE Miles a year, shared by 18 partners; 1,20,000 EDGE Miles a year, shared by 9 partners\./)
    expect(faq[1].answer).toBe('500 EDGE Miles on every route that states a minimum.')
    expect(moreFaq(data, 'hdfc-tata-neu-infinity')).toEqual([])
  })
})

describe('allianceFit', () => {
  it('counts programmes per alliance against what we track', () => {
    const fit = allianceFit(data, 'axis-atlas')
    expect(fit.reduce((n, f) => n + f.reached, 0)).toBe(27)
    for (const f of fit) expect(f.reached).toBeLessThanOrEqual(f.total)
    expect(fit.reduce((n, f) => n + f.total, 0)).toBe(data.programmes.length)
  })
})

describe('bank helpers', () => {
  it('writes how transfers work from facts', () => {
    const axis = bankHowItWorks(data, 'axis')
    expect(axis[0]).toMatch(/^All 12 Axis cards we track move points/)
    expect(axis[1]).toMatch(/two groups/)
    expect(axis.join(' ')).toMatch(/Every rate here is published by the bank\./)
    expect(bankHowItWorks(data, 'hdfc').join(' ')).toMatch(/Most of these rates are reported/)
    for (const b of data.banks) expect(bankHowItWorks(data, b.slug).length).toBeGreaterThanOrEqual(2)
  })

  it('ranks a bank’s cards by reach and lists its programmes', () => {
    const ranked = bankCardsByReach(data, 'hdfc')
    expect(ranked[ranked.length - 1].programmes).toBe(0)
    expect(ranked[0].programmes).toBeGreaterThanOrEqual(ranked[1].programmes)
    expect(bankProgrammes(data, 'axis').length).toBe(27)
  })
})

describe('index entries and filters', () => {
  const all = indexEntries(data)
  it('has every card, banks in order, flagship first', () => {
    expect(all.length).toBe(data.cards.length)
    expect(all[0].slug).toBe('hdfc-infinia')
    const axis = all.filter((e) => e.bank === 'axis')
    expect(axis[0].featured).toBe(true)
  })

  it('never leads with a reported rate when a confirmed one is as good', () => {
    const e = indexEntry(data, 'sbi-card-miles-elite')
    expect(e.best?.tier).toBe('confirmed')
    expect(e.source).toBe('published')
    expect(indexEntry(data, 'hdfc-tata-neu-infinity')).toMatchObject({ source: 'none', best: null })
  })

  it('filters by facets and search', () => {
    const f = { ...EMPTY_FILTER, banks: ['axis'], change: true }
    expect(all.filter((e) => passes(e, f, names)).map((e) => e.slug).sort()).toEqual(['axis-atlas', 'axis-magnus-for-burgundy'])
    expect(all.filter((e) => passes(e, { ...EMPTY_FILTER, q: 'krisflyer' }, names)).length).toBeGreaterThan(0)
    expect(all.filter((e) => passes(e, { ...EMPTY_FILTER, source: 'none' }, names)).every((e) => e.programmes.length === 0)).toBe(true)
  })

  it('round-trips through the query string', () => {
    const f = { ...EMPTY_FILTER, q: 'atlas', banks: ['axis', 'hdfc'], programme: 'singapore-krisflyer', groups: ['Star Alliance' as const], change: true, source: 'published' as const }
    expect(filterFromQuery(filterToQuery(f), { banks: data.banks.map((b) => b.slug), programmes: data.programmes.map((p) => p.slug) })).toEqual(f)
    expect(filterToQuery(EMPTY_FILTER)).toBe('')
  })
})

describe('similarForPage()', () => {
  it('leads with other banks and names identical siblings once', () => {
    for (const card of ['axis-atlas', 'hdfc-infinia', 'sbi-card-miles-elite']) {
      const bank = data.card(card)!.bank
      const { shown, identicalSiblings } = similarForPage(data, card)
      expect(shown.length).toBeLessThanOrEqual(6)
      expect(data.card(shown[0].other)!.bank).not.toBe(bank)
      for (const s of identicalSiblings) {
        expect(data.card(s)!.bank).toBe(bank)
        expect(shown.some((o) => o.other === s)).toBe(false)
      }
      expect(shown.some((o) => o.other.endsWith('other-eligible-cards'))).toBe(false)
    }
  })
})
