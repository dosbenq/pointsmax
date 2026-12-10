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

  it('carries every data row for every card it lists (413 rows, including the added Kotak Air+ Air India row)', () => {
    const files = ['axis', 'kotak', 'sbi-card', 'hdfc', 'amex-india', 'icici']
      .map((b) => JSON.parse(readFileSync(path.join(DATA, 'banks', `${b}.json`), 'utf8')) as { transfers: { card_slugs: string[] }[] })
    const rows = files.flatMap((f) => f.transfers)
    expect(rows).toHaveLength(413)
    expect(model.transfers).toHaveLength(rows.reduce((n, r) => n + r.card_slugs.length, 0))
    expect(new Set(model.transfers.map((t) => t.rowId)).size).toBe(413)
  })

  it('shows the three data conflicts as disagreements, not clean answers', () => {
    const hdfcMarriott = model.transfers.filter((t) => t.bankSlug === 'hdfc' && t.programSlug === 'marriott-bonvoy' && t.cardSlug !== 'hdfc-marriott-bonvoy')
    expect(hdfcMarriott.map((t) => t.cardSlug).sort()).toEqual(['hdfc-bizpower', 'hdfc-diners-club-black', 'hdfc-diners-club-black-metal', 'hdfc-infinia', 'hdfc-regalia-gold'])
    for (const t of hdfcMarriott) {
      expect(t.confidence).toBe('disputed')
      expect(t.dispute?.sides.map((s) => s.label)).toEqual(['A direct route was reported', 'No direct route'])
    }
    const airPlus = model.transfers.find((t) => t.cardSlug === 'kotak-air-plus' && t.programSlug === 'air-india-maharaja-club')
    expect(airPlus).toMatchObject({ confidence: 'disputed', ratioPoints: 0, ratioMiles: 0 })
    expect(airPlus?.conditions).toMatch(/does not list Air India/)
    const atlasAccor = model.transfers.find((t) => t.cardSlug === 'axis-atlas' && t.programSlug === 'all-accor')
    expect(atlasAccor).toMatchObject({ confidence: 'official', ratioPoints: 2, ratioMiles: 1 })
    expect(atlasAccor?.conditions).toMatch(/Accor's own Axis partner page still shows 1:2/)
    for (const t of model.transfers.filter((x) => x.cardSlug === 'sbi-card-miles')) expect(t.conditions).toMatch(/1,000 minimum/)
  })

  it('has no guide pick that presents HDFC to Marriott as a settled rate', () => {
    for (const g of model.guides) {
      for (const p of g.picks) {
        if (p.card.bankSlug === 'hdfc' && p.transfer.programSlug === 'marriott-bonvoy') {
          expect(p.transfer.confidence).toBe('disputed')
          expect(p.bestRatio).toBe(false)
          expect(`${p.label} ${p.body}`).toMatch(/disagree|dispute/i)
        }
      }
      for (const text of [...g.intro, ...g.outro, ...g.picks.map((p) => p.body)]) {
        if (/Marriott/.test(text) && /Infinia|HDFC/.test(text)) expect(text).not.toMatch(/reported Marriott|report Marriott/)
      }
    }
  })

  it('notes Atlas as reported closed to new applicants, and no guide recommends getting it', () => {
    const atlas = model.cards.find((c) => c.slug === 'axis-atlas')
    expect(atlas?.status).toMatchObject({ confidence: 'reported', short: 'reported closed to new applicants' })
    expect(atlas?.status?.text).toBe('Reported closed to new applicants (CardExpress, CardInsider and Live From A Lounge, Dec 2026); Axis has not said so on the pages we read.')
    expect(model.cards.filter((c) => c.status).map((c) => c.slug)).toEqual(['axis-atlas'])
    const recommend = /\b(apply|applying|application|sign up|get (?:the|an|this) (?:card|Atlas)|worth getting|should get)\b/i
    for (const g of model.guides) {
      for (const text of [g.title, g.dek, ...g.intro, ...g.outro, ...g.picks.flatMap((p) => [p.label, p.body])]) {
        if (/Atlas/.test(text)) expect(text).not.toMatch(recommend)
      }
    }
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
