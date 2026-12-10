import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { GUIDE_IMAGE_KEYS, GUIDE_IMAGES, PROGRAM_IMAGES, guideImage, programImage } from './images'
import { loadGuideModel } from './load'
import { evidenceCounts, hasRatio, isBankConfirmed, transfersForCard, transfersForProgram } from './model'

const model = loadGuideModel()
const PUBLIC = path.join(process.cwd(), 'public')
const DATA = path.join(process.cwd(), 'src', 'data', 'guide')

describe('guide data in src/data/guide', () => {
  it('loads every bank file, the registry and the guides', () => {
    expect(model.banks.map((b) => b.slug)).toEqual(['hdfc', 'axis', 'amex-india', 'sbi-card', 'kotak', 'icici'])
    expect(model.cards).toHaveLength(56)
    expect(model.programs).toHaveLength(36)
    expect(model.guides.length).toBeGreaterThanOrEqual(8)
  })

  it('carries every data row for every card it lists (412 rows, 596 card rows)', () => {
    const files = ['axis', 'kotak', 'sbi-card', 'hdfc', 'amex-india', 'icici']
      .map((b) => JSON.parse(readFileSync(path.join(DATA, 'banks', `${b}.json`), 'utf8')) as { transfers: { card_slugs: string[] }[] })
    const rows = files.flatMap((f) => f.transfers)
    expect(rows).toHaveLength(412)
    expect(model.transfers).toHaveLength(rows.reduce((n, r) => n + r.card_slugs.length, 0))
    expect(new Set(model.transfers.map((t) => t.rowId)).size).toBe(412)
  })

  it('has no sample data left, so the preview ribbon is off', () => {
    expect(model.hasSample).toBe(false)
  })

  it('names programmes from the registry, not from the row text', () => {
    const sbiAirIndia = model.transfers.find((t) => t.cardSlug === 'sbi-card-miles' && t.programSlug === 'air-india-maharaja-club')
    expect(sbiAirIndia?.program).toBe('Air India Maharaja Club')
    expect(sbiAirIndia?.programNameInSource).toMatch(/Flying Returns/)
    const accor = model.programs.find((p) => p.slug === 'all-accor')
    expect(accor).toMatchObject({ kind: 'hotel', operator: 'Accor' })
    expect(model.programs.find((p) => p.slug === 'singapore-krisflyer')).toMatchObject({ shortName: 'KrisFlyer', alliance: 'Star Alliance' })
  })

  it('keeps the tiers as the research set them', () => {
    const tiers = (card: string) => new Set(transfersForCard(model, card).map((t) => t.confidence))
    expect(tiers('axis-atlas')).toEqual(new Set(['official']))
    expect(tiers('icici-times-black')).toEqual(new Set(['reported']))
    const orchid = transfersForProgram(model, 'orchid-rewards').filter((t) => t.bankSlug === 'sbi-card')
    expect(orchid.every((t) => t.confidence === 'disputed' && !hasRatio(t))).toBe(true)
    expect(model.transfers.some((t) => (t.confidence as string) === 'unverified')).toBe(false)
  })

  it('puts the Axis IndiGo introductory offer next to the standard rate', () => {
    const indigo = transfersForCard(model, 'axis-atlas').find((t) => t.programSlug === 'indigo-bluchip')
    expect(indigo).toMatchObject({ ratioPoints: 2, ratioMiles: 1, offer: { ratioPoints: 1, ratioMiles: 2 } })
    expect(model.transfers.filter((t) => t.offer).every((t) => t.programSlug === 'indigo-bluchip')).toBe(true)
  })

  it('keeps cards with no transfer rows, each with a note saying why', () => {
    for (const slug of ['hdfc-tata-neu-infinity', 'hdfc-marriott-bonvoy', 'hdfc-regalia-activ', 'sbi-air-india-signature']) {
      const card = model.cards.find((c) => c.slug === slug)
      expect(card?.notes.length, slug).toBeGreaterThan(0)
      expect(transfersForCard(model, slug)).toEqual([])
    }
  })

  it('leads each bank with its featured cards', () => {
    const hdfc = model.cards.filter((c) => c.bankSlug === 'hdfc')
    expect(hdfc.slice(0, 3).map((c) => c.slug)).toEqual(['hdfc-infinia', 'hdfc-diners-club-black', 'hdfc-regalia-gold'])
    expect(model.cards[0].slug).toBe('hdfc-infinia')
  })

  it('counts evidence by tier for the home page', () => {
    const counts = evidenceCounts(model)
    expect(counts.bankConfirmed + counts.reported + counts.disputed).toBe(model.transfers.length)
    expect(counts.bankConfirmed).toBe(model.transfers.filter(isBankConfirmed).length)
  })

  it('gives every guide pick a real card and transfer', () => {
    for (const g of model.guides) {
      for (const p of g.picks) {
        expect(model.transfers).toContain(p.transfer)
        expect(p.transfer.cardSlug).toBe(p.card.slug)
      }
    }
  })

  it('ranks bank-confirmed picks above reported ones in every guide', () => {
    for (const g of model.guides) {
      const tiers = g.picks.map((p) => (isBankConfirmed(p.transfer) ? 0 : p.transfer.confidence === 'reported' ? 1 : 2))
      expect([...tiers].sort(), g.slug).toEqual(tiers)
    }
  })
})

describe('Axis changes announced for 1 Jan 2027', () => {
  const row = (card: string, program: string) => model.transfers.find((t) => t.cardSlug === card && t.programSlug === program)

  it('keeps today’s Atlas rate and carries the new one beside it', () => {
    expect(row('axis-atlas', 'singapore-krisflyer')).toMatchObject({ ratioPoints: 1, ratioMiles: 2, group: 'A', upcoming: { effective: '2027-01-01', ratioPoints: 2, ratioMiles: 1 } })
    expect(row('axis-atlas', 'hilton-honors')).toMatchObject({ group: 'B', upcoming: { ratioPoints: 1, ratioMiles: 1 } })
    expect(row('axis-magnus-for-burgundy', 'air-india-maharaja-club')?.upcoming).toMatchObject({ ratioPoints: 5, ratioMiles: 2, cap: '1,50,000 EDGE Reward Points a year (Group A)' })
  })

  it('computes no new rate for partners the notice does not clearly cover', () => {
    for (const [card, program] of [['axis-atlas', 'british-airways-club'], ['axis-atlas', 'indigo-bluchip'], ['axis-magnus-for-burgundy', 'all-accor']]) {
      const t = row(card, program)
      expect(t?.upcoming?.ratioPoints, `${card} ${program}`).toBeNull()
      expect(t?.upcoming?.note).toMatch(/notice/)
    }
  })

  it('touches no other Axis card', () => {
    const changed = new Set(model.transfers.filter((t) => t.upcoming).map((t) => t.cardSlug))
    expect([...changed].sort()).toEqual(['axis-atlas', 'axis-magnus-for-burgundy'])
    expect(model.transfers.filter((t) => t.bankSlug === 'axis').every((t) => t.group === 'A' || t.group === 'B')).toBe(true)
  })

  it('lists the dated notices for Atlas, Magnus for Burgundy and Magnus', () => {
    expect(new Set(model.notices.flatMap((n) => n.cardSlugs))).toEqual(new Set(['axis-atlas', 'axis-magnus-for-burgundy', 'axis-magnus']))
  })

  it('makes every guide verdict on a changing row say when it changes', () => {
    for (const g of model.guides) {
      for (const p of g.picks) {
        if (!p.transfer.upcoming) continue
        expect(`${p.label} ${p.body}`, `${g.slug} #${p.rank}`).toMatch(/1 January 2027/)
      }
    }
  })
})

describe('guide photo library', () => {
  const credits = JSON.parse(readFileSync(path.join(PUBLIC, 'images/guide/credits.json'), 'utf8')) as {
    photos: { file: string; licence: string; source_page: string }[]
  }

  it('has a file and a credit for every photo', () => {
    for (const key of GUIDE_IMAGE_KEYS) {
      const image = GUIDE_IMAGES[key]
      expect(existsSync(path.join(PUBLIC, image.src)), image.src).toBe(true)
      const credit = credits.photos.find((p) => `/images/guide/${p.file}` === image.src)
      expect(credit, `credit for ${image.src}`).toBeDefined()
      expect(credit?.licence).toMatch(/Unsplash|Pexels/)
    }
  })

  it('only credits free-licence sources', () => {
    for (const p of credits.photos) {
      expect(new URL(p.source_page).hostname).toMatch(/(^|\.)unsplash\.com$|(^|\.)pexels\.com$/)
    }
  })

  it('gives every programme its own photo', () => {
    for (const p of model.programs) expect(PROGRAM_IMAGES[p.slug], p.slug).toBeDefined()
    const used = model.programs.map((p) => programImage(p).src)
    expect(new Set(used).size).toBe(used.length)
  })

  it('gives every guide its own photo', () => {
    const used = model.guides.map((g) => guideImage(g.image).src)
    expect(new Set(used).size).toBe(used.length)
  })
})
