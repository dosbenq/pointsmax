import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadGuideModel } from './load'
import { hasRatio, transfersForProgram } from './model'

const model = loadGuideModel()
const forCard = (card: string) => model.transfers.filter((t) => t.cardSlug === card)
const DATA = path.join(process.cwd(), 'src', 'data', 'guide')

describe('guide data in src/data/guide', () => {
  it('loads every bank file and the registry', () => {
    expect(model.banks.map((b) => b.slug)).toEqual(['hdfc', 'axis', 'amex-india', 'sbi-card', 'kotak', 'icici'])
    expect(model.cards).toHaveLength(56)
    expect(model.programs).toHaveLength(36)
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

  it('notes Atlas as reported closed to new applicants', () => {
    const atlas = model.cards.find((c) => c.slug === 'axis-atlas')
    expect(atlas?.status).toMatchObject({ confidence: 'reported', short: 'reported closed to new applicants' })
    expect(atlas?.status?.text).toBe('Reported closed to new applicants (CardExpress, CardInsider and Live From A Lounge, Dec 2026); Axis has not said so on the pages we read.')
    expect(model.cards.filter((c) => c.status).map((c) => c.slug)).toEqual(['axis-atlas'])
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
    const tiers = (card: string) => new Set(forCard(card).map((t) => t.confidence))
    expect(tiers('axis-atlas')).toEqual(new Set(['official']))
    expect(tiers('icici-times-black')).toEqual(new Set(['reported']))
    const orchid = transfersForProgram(model, 'orchid-rewards').filter((t) => t.bankSlug === 'sbi-card')
    expect(orchid.every((t) => t.confidence === 'disputed' && !hasRatio(t))).toBe(true)
    expect(model.transfers.some((t) => (t.confidence as string) === 'unverified')).toBe(false)
  })

  it('puts the Axis IndiGo introductory offer next to the standard rate', () => {
    const indigo = forCard('axis-atlas').find((t) => t.programSlug === 'indigo-bluchip')
    expect(indigo).toMatchObject({ ratioPoints: 2, ratioMiles: 1, offer: { ratioPoints: 1, ratioMiles: 2 } })
    expect(model.transfers.filter((t) => t.offer).every((t) => t.programSlug === 'indigo-bluchip')).toBe(true)
  })

  it('keeps cards with no transfer rows, each with a note saying why', () => {
    for (const slug of ['hdfc-tata-neu-infinity', 'hdfc-marriott-bonvoy', 'hdfc-regalia-activ', 'sbi-air-india-signature']) {
      const card = model.cards.find((c) => c.slug === slug)
      expect(card?.notes.length, slug).toBeGreaterThan(0)
      expect(forCard(slug)).toEqual([])
    }
  })

  it('leads each bank with its featured cards', () => {
    const hdfc = model.cards.filter((c) => c.bankSlug === 'hdfc')
    expect(hdfc.slice(0, 3).map((c) => c.slug)).toEqual(['hdfc-infinia', 'hdfc-diners-club-black', 'hdfc-regalia-gold'])
    expect(model.cards[0].slug).toBe('hdfc-infinia')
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
})
