import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { data } from '@/lib/guide/client-data'
import { GUIDE_SOURCES, guideBySlug } from '@/components/guides/content'
import { bankOg, cardOg, cardsReaching, changesOg, guideOg, homeOg, INDEX_OG, programmeOg, reachedProgrammes } from './og-content'
import { ogTitleSize } from './og'

const pub = (p: string) => path.join(process.cwd(), 'public', p)
const DIGITS = /\d[\d,]*/g

describe('Open Graph words', () => {
  it('gives every card, programme, bank and guide an image text, and nothing for unknown slugs', () => {
    for (const c of data.cards) expect(cardOg(data, c.slug)?.title).toBe(c.name)
    for (const p of data.programmes) expect(programmeOg(data, p.slug)?.title).toBe(p.name)
    for (const b of data.banks) expect(bankOg(data, b.slug)?.title).toContain(b.name)
    for (const g of GUIDE_SOURCES) expect(guideOg(guideBySlug(data, g.slug))?.title).toBeTruthy()
    expect(cardOg(data, 'nope')).toBeNull()
    expect(programmeOg(data, 'nope')).toBeNull()
    expect(bankOg(data, 'nope')).toBeNull()
    expect(guideOg(null)).toBeNull()
  })

  it('takes every number from the data', () => {
    const atlas = cardOg(data, 'axis-atlas')!
    expect(atlas.line).toBe(`Reaches ${reachedProgrammes(data, 'axis-atlas').length} airline and hotel programmes. Rates change 1 Jan 2027.`)
    const kris = programmeOg(data, 'singapore-krisflyer')!
    const { cards, banks } = cardsReaching(data, 'singapore-krisflyer')
    expect(kris.line).toBe(`${cards.length} Indian cards from ${banks.length} banks transfer here.`)
    expect(kris.kicker).toBe('Airline · Star Alliance')
    expect(homeOg(data).line).toContain(`${data.cards.length} cards from ${data.banks.length} banks`)
    expect(changesOg(data).line).toMatch(/from 1 Jan 2027/)
    // Unconfirmed routes give no numbers, so they never count as reach.
    for (const c of data.cards) {
      for (const p of reachedProgrammes(data, c.slug)) expect(data.route(c.slug, p)?.tier).not.toBe('unconfirmed')
    }
  })

  it('says so plainly when a card reaches nothing', () => {
    const none = data.cards.find((c) => reachedProgrammes(data, c.slug).length === 0)
    if (none) expect(cardOg(data, none.slug)?.line).toMatch(/^No airline or hotel transfer/)
  })

  it('points only at art that exists', () => {
    for (const c of data.cards) {
      const card = cardOg(data, c.slug)!.card
      if (card) expect(existsSync(pub(card)), card).toBe(true)
    }
    const wallet = INDEX_OG.wallet().art
    expect(wallet?.kind === 'wallet' && existsSync(pub(wallet.poster))).toBe(true)
    expect(existsSync(pub('/art/sky/dusk-og-1200x630.jpg'))).toBe(true)
  })

  it('has no number in the fixed index texts other than computed ones', () => {
    for (const make of [INDEX_OG.compare, INDEX_OG.wallet]) expect(`${make().title} ${make().line}`.match(DIGITS)).toBeNull()
  })

  it('sizes long titles down', () => {
    expect(ogTitleSize('Axis Atlas', false)).toBe(76)
    expect(ogTitleSize('x'.repeat(100), true)).toBe(46)
  })
})
