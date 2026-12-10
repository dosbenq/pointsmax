import { describe, expect, it } from 'vitest'
import { data } from '@/lib/guide/client-data'
import { buildSearchIndex, itemKey, normalise, popular, pushRecent, RECENT_MAX, scoreItem, searchIndex } from './search-index'

const guides = [{ slug: 'cards-that-transfer-to-krisflyer', title: 'Which Indian cards transfer to Singapore Airlines KrisFlyer', category: 'Airline guide', picks: 8 }]
const items = buildSearchIndex(data, guides)

describe('buildSearchIndex', () => {
  it('indexes every card, programme, bank and guide once', () => {
    expect(items.filter((i) => i.kind === 'card')).toHaveLength(data.cards.length)
    expect(items.filter((i) => i.kind === 'programme')).toHaveLength(data.programmes.length)
    expect(items.filter((i) => i.kind === 'bank')).toHaveLength(data.banks.length)
    expect(items.filter((i) => i.kind === 'guide')).toHaveLength(1)
    expect(new Set(items.map(itemKey)).size).toBe(items.length)
  })
  it('computes the key facts', () => {
    const atlas = items.find((i) => i.id === 'axis-atlas')
    expect(atlas?.fact).toBe(`${new Set(data.routesForCard('axis-atlas').map((r) => r.programme)).size} programmes`)
    expect(atlas?.href).toBe('/cards/axis-atlas')
    const kf = items.find((i) => i.id === 'singapore-krisflyer')
    expect(kf?.fact).toMatch(/^From \d+ cards$/)
  })
})

describe('searchIndex', () => {
  it('finds a programme by name first', () => {
    const groups = searchIndex(items, 'krisflyer')
    expect(groups[0].kind).toBe('programme')
    expect(groups[0].items[0].id).toBe('singapore-krisflyer')
  })
  it('finds a bank and its cards', () => {
    const groups = searchIndex(items, 'axis')
    const kinds = groups.map((g) => g.kind)
    expect(kinds).toContain('card')
    expect(kinds).toContain('bank')
    expect(groups.find((g) => g.kind === 'card')?.items.every((i) => i.sub === 'Axis Bank')).toBe(true)
  })
  it('understands an alliance and short bank names', () => {
    const star = searchIndex(items, 'star alliance').find((g) => g.kind === 'programme')
    expect(star?.items.length).toBeGreaterThan(0)
    expect(searchIndex(items, 'amex platinum')[0].items[0].sub).toBe('American Express India')
  })
  it('limits each group and counts the rest', () => {
    const cards = searchIndex(items, 'hdfc', 5).find((g) => g.kind === 'card')
    expect(cards?.items).toHaveLength(5)
    expect(cards?.more).toBe(data.cards.filter((c) => c.bank === 'hdfc').length - 5)
  })
  it('forgives a missing letter, and finds nothing for nonsense', () => {
    expect(searchIndex(items, 'krisflyr')[0]?.items[0]?.id).toBe('singapore-krisflyer')
    expect(searchIndex(items, 'zzqx')).toEqual([])
    expect(scoreItem(items[0], '')).toBe(0)
  })
  it('normalises punctuation and accents', () => {
    expect(normalise('Miles & More')).toBe('miles and more')
    expect(normalise('  Café-Club ')).toBe('cafe club')
  })
})

describe('popular and recent', () => {
  it('leads with featured cards and the most reached programmes', () => {
    const [cards, progs] = popular(items)
    expect(cards.items.every((i) => data.card(i.id)?.featured)).toBe(true)
    expect(progs.items).toHaveLength(4)
  })
  it('keeps recent items unique and short', () => {
    let list: string[] = []
    for (const k of ['a', 'b', 'c', 'a', 'd', 'e', 'f']) list = pushRecent(list, k)
    expect(list).toEqual(['f', 'e', 'd', 'a', 'c'])
    expect(list.length).toBe(RECENT_MAX)
  })
})

describe('alliances as entries', () => {
  it('finds an alliance first when its name is typed, and links to its place on the programme wall', () => {
    for (const [q, id] of [['star alliance', 'star-alliance'], ['oneworld', 'oneworld'], ['skyteam', 'skyteam'], ['hotels', 'hotels']] as const) {
      const groups = searchIndex(items, q)
      expect(groups[0].kind, q).toBe('alliance')
      expect(groups[0].items[0].id).toBe(id)
      expect(groups[0].items[0].href).toBe(`/programs#${id}`)
    }
  })
})
