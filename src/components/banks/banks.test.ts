import { describe, expect, it } from 'vitest'
import { bankStats } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { reachedProgrammes } from '@/lib/seo/og-content'
import { bankCards, bankChanges, bankHowItWorks, bankProgrammes } from './model'

describe('bank pages', () => {
  it.each(data.banks.map((b) => b.slug))('%s: a few plain sentences, with no gaps or loose ends', (slug) => {
    const how = bankHowItWorks(data, slug)
    expect(how.length).toBeGreaterThanOrEqual(3)
    for (const s of how) {
      expect(s).toMatch(/^[A-Z0-9].*\.$/)
      expect(s).not.toMatch(/undefined|NaN|null|\s\s/)
    }
  })

  it('names the points currencies, the groups and the announced changes from the data', () => {
    const axis = bankHowItWorks(data, 'axis').join(' ')
    expect(axis).toContain('EDGE Miles')
    expect(axis).toContain('two groups')
    expect(axis).toMatch(/has announced changes to transfer rates.*the first on 1 Jan 2027\./)
    expect(bankHowItWorks(data, 'kotak').join(' ')).not.toContain('announced')
    expect(bankChanges(data, 'axis').every((e) => e.cards.every((c) => data.card(c)?.bank === 'axis'))).toBe(true)
  })

  it('lists every card of the bank, widest reach first', () => {
    const list = bankCards(data, 'hdfc')
    expect(list).toHaveLength(data.cards.filter((c) => c.bank === 'hdfc').length)
    for (let i = 1; i < list.length; i++) expect(list[i].programmes).toBeLessThanOrEqual(list[i - 1].programmes)
    for (const x of list) expect(x.programmes).toBe(reachedProgrammes(data, x.card.slug).length)
  })

  it('lists the programmes the bank reaches, each once, as many as its stats say', () => {
    for (const b of data.banks) {
      const all = bankProgrammes(data, b.slug).flatMap((g) => g.programmes.map((p) => p.programme.slug))
      expect(new Set(all).size).toBe(all.length)
      expect(all.length).toBe(bankStats(data, b.slug).programmes)
    }
  })
})
