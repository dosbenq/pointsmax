import { describe, expect, it } from 'vitest'
import { data } from '@/lib/guide/client-data'
import { GUIDE_LIST } from '@/components/guides/groups'
import { buildSearchIndex, popular, search } from './search-index'

const items = buildSearchIndex(data, GUIDE_LIST)
const first = (q: string) => search(items, q)[0]?.items[0]

describe('site search', () => {
  it('indexes every card, programme, bank and guide once, with a real link', () => {
    expect(items.filter((i) => i.kind === 'card')).toHaveLength(data.cards.length)
    expect(items.filter((i) => i.kind === 'programme')).toHaveLength(data.programmes.length)
    expect(items.filter((i) => i.kind === 'bank')).toHaveLength(data.banks.length)
    expect(items.filter((i) => i.kind === 'guide')).toHaveLength(GUIDE_LIST.length)
    expect(new Set(items.map((i) => i.href)).size).toBe(items.length)
    for (const g of items.filter((i) => i.kind === 'guide')) expect(g.title).not.toMatch(/\{\{/)
  })

  it('finds a card, a programme, a bank and a guide by name', () => {
    expect(first('atlas')).toMatchObject({ kind: 'card', href: '/cards/axis-atlas' })
    expect(first('krisflyer')).toMatchObject({ kind: 'programme', href: '/programs/singapore-krisflyer' })
    expect(search(items, 'hdfc').find((g) => g.kind === 'bank')?.items[0].href).toBe('/banks/hdfc')
    expect(first('before you transfer')).toMatchObject({ kind: 'guide', href: '/guides/before-you-transfer' })
  })

  it('forgives a typo, and finds nothing for nonsense', () => {
    expect(first('krisflyr')?.href).toBe('/programs/singapore-krisflyer')
    expect(search(items, 'zzzzqqq')).toEqual([])
  })

  it('offers popular cards and programmes before typing', () => {
    const groups = popular(items)
    expect(groups.map((g) => g.kind)).toEqual(['card', 'programme'])
    expect(groups[0].items.every((i) => data.card(i.id)?.featured)).toBe(true)
  })
})
