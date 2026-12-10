import { describe, expect, it } from 'vitest'
import {
  bestByTier,
  bestRateLabel,
  bestReportedTransfer,
  bestTransfer,
  buildModel,
  convert,
  describeRatio,
  evidenceCounts,
  exampleTransfers,
  formatDate,
  formatNumberIN,
  GuideDataError,
  groupByRow,
  hostOf,
  parseBankFile,
  parseGuideFile,
  parseProgramsFile,
  parseSiteFile,
  programSortName,
  rateLadder,
  formatDateLong,
  hasUpcomingRate,
  isAhead,
  noticesForCard,
  todayISO,
  upcomingRatio,
  ratioLabel,
  slugify,
  transfersForCard,
  transfersForProgram,
} from './model'
import type { BankFile, GuideFile, ProgramRecord, RawChange, RawTransfer, SiteFile } from './types'

const REGISTRY: ProgramRecord[] = [
  { slug: 'air-india-maharaja-club', name: 'Air India Maharaja Club', short_name: 'Maharaja Club', operator: 'Air India', kind: 'airline', alliance: 'Star Alliance', aliases: ['Flying Returns'] },
  { slug: 'singapore-krisflyer', name: 'Singapore Airlines KrisFlyer', short_name: 'KrisFlyer', operator: 'Singapore Airlines', kind: 'airline', alliance: 'Star Alliance', aliases: [] },
  { slug: 'british-airways-club', name: 'The British Airways Club', short_name: 'BA Club (Avios)', operator: 'British Airways', kind: 'airline', alliance: 'oneworld', aliases: [] },
  { slug: 'marriott-bonvoy', name: 'Marriott Bonvoy', short_name: 'Bonvoy', operator: 'Marriott', kind: 'hotel', alliance: null, aliases: [] },
  { slug: 'all-accor', name: 'ALL Accor', short_name: 'ALL', operator: 'Accor', kind: 'hotel', alliance: null, aliases: ['Accor Live Limitless (ALL)'] },
  { slug: 'unused-programme', name: 'Unused', short_name: 'Unused', operator: 'Nobody', kind: 'airline', alliance: null, aliases: [] },
]

function transfer(overrides: Partial<RawTransfer> = {}): RawTransfer {
  return {
    card_slugs: ['bank-a-gold'],
    program: 'Air India Maharaja Club',
    program_slug: 'air-india-maharaja-club',
    program_kind: 'airline',
    ratio_points: 2,
    ratio_miles: 1,
    min_transfer: null,
    cap: null,
    fee: null,
    transfer_time: null,
    conditions: null,
    source_url: 'https://bank-a.example/terms',
    source_quote: 'Points transfer at 2:1.',
    confidence: 'official',
    ...overrides,
  }
}

const hotel = (o: Partial<RawTransfer> = {}) => transfer({ program: 'Marriott Bonvoy', program_slug: 'marriott-bonvoy', program_kind: 'hotel', ...o })

function bank(overrides: Partial<BankFile> = {}): BankFile {
  return {
    bank: 'Bank A',
    bank_slug: 'bank-a',
    checked_on: '2026-12-01',
    summary: 'Bank A moves points to two partners.',
    cards: [
      { slug: 'bank-a-gold', name: 'Bank A Gold', points_name: 'Reward Points', card_page_url: 'https://bank-a.example/gold' },
      { slug: 'bank-a-black', name: 'Bank A Black', points_name: 'Reward Points', card_page_url: 'https://bank-a.example/black' },
    ],
    transfers: [transfer()],
    ...overrides,
  }
}

const bankB = (o: Partial<BankFile> = {}) => bank({
  bank: 'Bank B',
  bank_slug: 'bank-b',
  cards: [{ slug: 'bank-b-air', name: 'Bank B Air', points_name: 'Air Miles', card_page_url: null }],
  transfers: [transfer({ card_slugs: ['bank-b-air'], ratio_points: 1, ratio_miles: 2 })],
  ...o,
})

function guide(overrides: Partial<GuideFile> = {}): GuideFile {
  return {
    slug: 'test-guide',
    title: 'Test guide',
    dek: 'A test.',
    category: 'Airline guide',
    image: 'window-sunset',
    intro: ['Intro.'],
    picks: [{ card: 'bank-a-gold', program: 'air-india-maharaja-club', label: 'Pick', body: 'Body.' }],
    ...overrides,
  }
}

function model(bankFiles: BankFile[], guideFiles: GuideFile[] = [], site: SiteFile = {}) {
  return buildModel({
    // Parsed first, as load.ts does.
    bankFiles: bankFiles.map((data, i) => ({ file: `bank-${i}.json`, data: parseBankFile(`bank-${i}.json`, data) })),
    programs: REGISTRY,
    guideFiles: guideFiles.map((data, i) => ({ file: `guide-${i}.json`, data })),
    site,
    hasArt: (slug) => slug === 'bank-a-gold',
  })
}

describe('formatting', () => {
  it('slugifies names', () => {
    expect(slugify('Air India Maharaja Club')).toBe('air-india-maharaja-club')
    expect(slugify('Accor Live Limitless (ALL)')).toBe('accor-live-limitless-all')
    expect(slugify('IHG One Rewards & More')).toBe('ihg-one-rewards-and-more')
  })

  it('groups numbers the Indian way', () => {
    expect(formatNumberIN(100000)).toBe('1,00,000')
    expect(formatNumberIN(12500000)).toBe('1,25,00,000')
    expect(formatNumberIN(999)).toBe('999')
  })

  it('converts points with the ratio, rounding down', () => {
    expect(convert(100000, { ratioPoints: 2, ratioMiles: 1 })).toBe(50000)
    expect(convert(100000, { ratioPoints: 1, ratioMiles: 2 })).toBe(200000)
    expect(convert(100000, { ratioPoints: 3, ratioMiles: 1 })).toBe(33333)
    expect(convert(100000, { ratioPoints: 5, ratioMiles: 2 })).toBe(40000)
    // HDFC's redemption form: 333 points = 100 miles, and 667 = 100.
    expect(convert(100000, { ratioPoints: 333, ratioMiles: 100 })).toBe(30030)
    expect(convert(100000, { ratioPoints: 667, ratioMiles: 100 })).toBe(14992)
  })

  it('describes ratios in words with singular and plural', () => {
    expect(describeRatio({ ratioPoints: 2, ratioMiles: 1, programKind: 'airline' }, 'Reward Points')).toBe('2 Reward Points become 1 mile')
    expect(describeRatio({ ratioPoints: 1, ratioMiles: 2, programKind: 'airline' }, 'EDGE Miles')).toBe('1 EDGE Mile becomes 2 miles')
    expect(describeRatio({ ratioPoints: 1, ratioMiles: 1, programKind: 'hotel' }, 'Reward Points')).toBe('1 Reward Point becomes 1 point')
    expect(describeRatio({ ratioPoints: 0, ratioMiles: 0, programKind: 'hotel' }, 'Reward Points')).toBe('Rate not stated')
  })

  it('keeps the ratio label short', () => {
    expect(ratioLabel({ ratioPoints: 2, ratioMiles: 1 })).toBe('2 : 1')
    expect(ratioLabel({ ratioPoints: 333, ratioMiles: 100 })).toBe('333 : 100')
  })

  it('formats dates without time zone drift', () => {
    expect(formatDate('2026-12-10')).toBe('10 Dec 2026')
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027')
  })

  it('shows a source host for link text', () => {
    expect(hostOf('https://www.hdfc.bank.in/credit-cards/infinia')).toBe('hdfc.bank.in')
  })

  it('files "The" programmes under their name', () => {
    expect(programSortName('The British Airways Club')).toBe('British Airways Club')
  })
})

describe('parseBankFile', () => {
  it('accepts the build output shape', () => {
    const parsed = parseBankFile('hdfc.json', bank())
    expect(parsed.bank_slug).toBe('bank-a')
    expect(parsed.summary).toMatch(/two partners/)
    expect(parsed.transfers[0].confidence).toBe('official')
  })

  it('rejects an unknown confidence', () => {
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ confidence: 'maybe' as never })] }))).toThrow(GuideDataError)
  })

  it('requires a source for anything that will be shown', () => {
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ source_url: '' })] }))).toThrow(/source_url/)
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ source_quote: '' })] }))).toThrow(/source_quote/)
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ source_url: 'http://insecure.example' })] }))).toThrow(/https/)
  })

  it('requires a programme slug on every row', () => {
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ program_slug: undefined as never })] }))).toThrow(/program_slug/)
  })

  it('lets a card have no page (tracker-only cards) but rejects a bad URL', () => {
    expect(parseBankFile('x.json', bankB()).cards[0].card_page_url).toBeNull()
    expect(() => parseBankFile('x.json', bankB({ cards: [{ slug: 'bank-b-air', name: 'B', points_name: 'M', card_page_url: 'ftp://x' }] }))).toThrow(/https/)
  })

  it('lets unverified rows go without a source, since they are never shown', () => {
    expect(parseBankFile('x.json', bank({ transfers: [transfer({ confidence: 'unverified', source_url: '', source_quote: null })] })).transfers).toEqual([])
  })

  it('rejects zero or negative ratios on official rows', () => {
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ ratio_points: 0 })] }))).toThrow(/ratio_points/)
  })

  it('reads an offer ratio only as a complete pair', () => {
    const parsed = parseBankFile('x.json', bank({ transfers: [transfer({ offer_ratio_points: 1, offer_ratio_miles: 2, offer_source_quote: 'Introductory offer' })] }))
    expect(parsed.transfers[0]).toMatchObject({ offer_ratio_points: 1, offer_ratio_miles: 2 })
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ offer_ratio_points: 1 })] }))).toThrow(/offer_ratio_miles/)
  })

  it('rejects a malformed date', () => {
    expect(() => parseBankFile('x.json', bank({ checked_on: '10/12/2026' }))).toThrow(/checked_on/)
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ source_date: 'Aug 2026' })] }))).toThrow(/source_date/)
  })
})

describe('parseProgramsFile and parseSiteFile', () => {
  it('reads the registry', () => {
    const parsed = parseProgramsFile('programs.json', REGISTRY)
    expect(parsed.find((p) => p.slug === 'marriott-bonvoy')?.kind).toBe('hotel')
  })

  it('rejects a duplicate or malformed programme', () => {
    expect(() => parseProgramsFile('p.json', [REGISTRY[0], REGISTRY[0]])).toThrow(/twice/)
    expect(() => parseProgramsFile('p.json', [{ ...REGISTRY[0], kind: 'train' }])).toThrow(/kind/)
    expect(() => parseProgramsFile('p.json', {})).toThrow(/array/)
  })

  it('reads ordering hints and ignores comments', () => {
    expect(parseSiteFile('s.json', { _comment: 'x', featured_cards: ['bank-a-black'] })).toEqual({
      bank_order: undefined, featured_cards: ['bank-a-black'], guide_order: undefined,
    })
    expect(() => parseSiteFile('s.json', { featured_cards: 'bank-a-black' })).toThrow(/array/)
  })
})

describe('parseGuideFile', () => {
  const keys = ['window-sunset']

  it('accepts a guide with no numbers in the prose', () => {
    const parsed = parseGuideFile('g.json', guide(), keys)
    expect(parsed.order).toBe('editorial')
    expect(parsed.pick_heading).toBe('card')
  })

  it('rejects numbers typed into prose', () => {
    expect(() => parseGuideFile('g.json', guide({ intro: ['Transfers at 2:1.'] }), keys)).toThrow(/number/)
    expect(() => parseGuideFile('g.json', guide({ title: 'Top 5 cards' }), keys)).toThrow(/number/)
    expect(() => parseGuideFile('g.json', guide({ picks: [{ card: 'a', program: 'b', label: 'Top 3', body: 'x' }] }), keys)).toThrow(/number/)
  })

  it('rejects an image that is not in the library, or an unknown heading style', () => {
    expect(() => parseGuideFile('g.json', guide({ image: 'google-image' }), keys)).toThrow(/photo library/)
    expect(() => parseGuideFile('g.json', guide({ pick_heading: 'bank' as never }), keys)).toThrow(/pick_heading/)
  })
})

describe('buildModel', () => {
  it('names programmes from the registry and keeps the source spelling', () => {
    const m = model([bank({ transfers: [transfer({ program: 'Air India Flying Returns', program_name_in_source: 'Air India Flying Returns' })] })])
    expect(m.transfers[0]).toMatchObject({ program: 'Air India Maharaja Club', programNameInSource: 'Air India Flying Returns' })
    expect(m.programs).toEqual([expect.objectContaining({ slug: 'air-india-maharaja-club', shortName: 'Maharaja Club', operator: 'Air India', alliance: 'Star Alliance' })])
  })

  it('lists only programmes that have a transfer, sorted without "The"', () => {
    const m = model([bank({ transfers: [transfer(), transfer({ program_slug: 'british-airways-club', program: 'The British Airways Club' })] })])
    expect(m.programs.map((p) => p.slug)).toEqual(['air-india-maharaja-club', 'british-airways-club'])
  })

  it('rejects a programme missing from the registry, or with the wrong kind', () => {
    expect(() => model([bank({ transfers: [transfer({ program_slug: 'club-vistara' })] })])).toThrow(/not in programs.json/)
    expect(() => model([bank({ transfers: [transfer({ program_kind: 'hotel' })] })])).toThrow(/programs.json says airline/)
  })

  it('never shows unverified transfers and keeps partly confirmed ones', () => {
    const m = model([bank({ transfers: [transfer(), transfer({ program_slug: 'club-vistara', confidence: 'unverified' }), hotel({ confidence: 'official_partial' })] })])
    expect(m.transfers.map((t) => t.programSlug)).toEqual(['air-india-maharaja-club', 'marriott-bonvoy'])
    expect(m.transfers[1].confidence).toBe('official_partial')
  })

  it('expands a row to every card it lists and remembers the shared row', () => {
    const m = model([bank({ transfers: [transfer({ card_slugs: ['bank-a-gold', 'bank-a-black'] })] })])
    expect(m.transfers.map((t) => t.id).sort()).toEqual(['bank-a-black--air-india-maharaja-club', 'bank-a-gold--air-india-maharaja-club'])
    expect(new Set(m.transfers.map((t) => t.rowId))).toEqual(new Set(['bank-a#0']))
    expect(groupByRow(m.transfers)).toHaveLength(1)
  })

  it('keeps the bank summary and a null card page', () => {
    const m = model([bank(), bankB()])
    expect(m.banks.map((b) => [b.slug, b.summary])).toEqual([['bank-a', 'Bank A moves points to two partners.'], ['bank-b', 'Bank A moves points to two partners.']])
    expect(m.cards.find((c) => c.slug === 'bank-b-air')?.cardPageUrl).toBeNull()
  })

  it('orders banks, featured cards and guides by site.json', () => {
    const m = model(
      [bank(), bankB()],
      [guide({ slug: 'a-guide', title: 'A' }), guide({ slug: 'b-guide', title: 'B' })],
      { bank_order: ['bank-b'], featured_cards: ['bank-a-black'], guide_order: ['b-guide'] },
    )
    expect(m.banks.map((b) => b.slug)).toEqual(['bank-b', 'bank-a'])
    expect(m.cards.map((c) => [c.slug, c.featured])).toEqual([['bank-b-air', false], ['bank-a-black', true], ['bank-a-gold', false]])
    expect(m.guides.map((g) => g.slug)).toEqual(['b-guide', 'a-guide'])
  })

  it('rejects a featured card that does not exist', () => {
    expect(() => model([bank()], [], { featured_cards: ['nope'] })).toThrow(/featured card/)
  })

  it('carries an offer ratio without letting it change the ranking', () => {
    const m = model([bank({ transfers: [transfer({ ratio_points: 2, ratio_miles: 1, offer_ratio_points: 1, offer_ratio_miles: 2 }), transfer({ card_slugs: ['bank-a-black'], ratio_points: 1, ratio_miles: 1 })] })])
    const gold = m.transfers.find((t) => t.cardSlug === 'bank-a-gold')
    expect(gold?.offer).toEqual({ ratioPoints: 1, ratioMiles: 2, sourceQuote: null })
    expect(transfersForProgram(m, 'air-india-maharaja-club').map((t) => t.cardSlug)).toEqual(['bank-a-black', 'bank-a-gold'])
  })

  it('merges several bank files and sorts a programme best rate first', () => {
    const m = model([bank(), bankB()])
    expect(transfersForProgram(m, 'air-india-maharaja-club').map((t) => t.cardSlug)).toEqual(['bank-b-air', 'bank-a-gold'])
  })

  it('puts official before partly confirmed on a tie', () => {
    const m = model([bank({ transfers: [transfer({ card_slugs: ['bank-a-gold'], ratio_points: 3, confidence: 'official_partial' }), transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 })] })])
    expect(transfersForProgram(m, 'air-india-maharaja-club').map((t) => t.cardSlug)).toEqual(['bank-a-black', 'bank-a-gold'])
  })

  it('lists a card airlines first, then hotels', () => {
    const m = model([bank({ transfers: [hotel({ ratio_points: 1, ratio_miles: 5 }), transfer()] })])
    expect(transfersForCard(m, 'bank-a-gold').map((t) => t.programKind)).toEqual(['airline', 'hotel'])
    expect(bestTransfer(transfersForCard(m, 'bank-a-gold'))?.programSlug).toBe('marriott-bonvoy')
  })

  it('rejects a transfer that names an unknown card, or a card from another bank', () => {
    expect(() => model([bank({ transfers: [transfer({ card_slugs: ['nope'] })] })])).toThrow(/unknown card/)
    expect(() => model([bank(), bankB({ transfers: [transfer({ card_slugs: ['bank-a-gold'] })] })])).toThrow(/unknown card/)
  })

  it('rejects the same card or bank twice', () => {
    expect(() => model([bank(), bank()])).toThrow(/more than one file/)
    expect(() => model([bank(), bankB({ cards: bank().cards })])).toThrow(/defined more than once/)
  })

  it('records card art only when the file exists', () => {
    const m = model([bank()])
    expect(m.cards.find((c) => c.slug === 'bank-a-gold')?.art).toBe('/card-art/bank-a-gold.svg')
    expect(m.cards.find((c) => c.slug === 'bank-a-black')?.art).toBeNull()
  })

  it('turns the preview ribbon on only for sample files', () => {
    expect(model([bank()]).hasSample).toBe(false)
    expect(model([bank({ sample: true })]).hasSample).toBe(true)
  })
})

describe('tiers: reported and disputed evidence', () => {
  const reportedRow = (o: Partial<RawTransfer> = {}) => transfer({
    confidence: 'reported',
    source_url: 'https://tracker.example/article',
    source_quote: null,
    source_name: 'Live From A Lounge',
    source_date: '2026-11-02',
    corroborating_sources: [{ name: 'Other', url: 'https://other.example', date: null, quote: null }],
    ...o,
  })

  it('requires the tracker name on reported rows', () => {
    expect(parseBankFile('x.json', bank({ transfers: [reportedRow()] })).transfers[0].source_name).toBe('Live From A Lounge')
    expect(() => parseBankFile('x.json', bank({ transfers: [reportedRow({ source_name: null })] }))).toThrow(/source_name/)
  })

  it('lets a disputed row have no ratio, and never gives it one', () => {
    const m = model([bank({ transfers: [reportedRow({ confidence: 'disputed', ratio_points: null as never, ratio_miles: null as never })] })])
    expect(m.transfers[0]).toMatchObject({ confidence: 'disputed', ratioPoints: 0, ratioMiles: 0 })
    expect(exampleTransfers(m.transfers)).toEqual([])
    expect(rateLadder(m.transfers)).toEqual([])
  })

  it('ranks bank-confirmed rows above reported ones, and disputed rows last', () => {
    const m = model([bank({
      transfers: [
        reportedRow({ card_slugs: ['bank-a-gold'], ratio_points: 1, ratio_miles: 5 }),
        transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 }),
        reportedRow({ card_slugs: ['bank-a-black'], program_slug: 'singapore-krisflyer', confidence: 'disputed', ratio_points: 1, ratio_miles: 9 }),
      ],
    })])
    expect(transfersForProgram(m, 'air-india-maharaja-club').map((t) => t.confidence)).toEqual(['official', 'reported'])
    expect(transfersForCard(m, 'bank-a-black').map((t) => t.confidence)).toEqual(['official', 'disputed'])
  })

  it('never calls a reported row the best rate, but can name the best reported one', () => {
    const m = model([bank({ transfers: [reportedRow({ ratio_points: 1, ratio_miles: 5 }), transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 })] })])
    expect(bestTransfer(transfersForProgram(m, 'air-india-maharaja-club'))?.confidence).toBe('official')
    expect(bestTransfer(transfersForCard(m, 'bank-a-gold'))).toBeNull()
    expect(bestReportedTransfer(transfersForCard(m, 'bank-a-gold'))?.ratioMiles).toBe(5)
  })

  it('calls only Confirmed-tier rows "confirmed", and otherwise names the tier the card has', () => {
    // A partly confirmed row with a better rate than the confirmed one is not "the best confirmed rate".
    const mixed = model([bank({ transfers: [transfer({ ratio_points: 1, ratio_miles: 1, confidence: 'official_partial' }), transfer({ program_slug: 'singapore-krisflyer', ratio_points: 3 })] })])
    const gold = transfersForCard(mixed, 'bank-a-gold')
    expect(bestTransfer(gold)?.programSlug).toBe('singapore-krisflyer')
    expect(bestRateLabel(bestByTier(gold)!)).toBe('best confirmed rate 3 : 1')

    // Only partly confirmed (Amex-style, stale): say so, and that it may be out of date.
    const partial = model([bank({ transfers: [hotel({ ratio_points: 1, ratio_miles: 1, confidence: 'official_partial', stale: true }), reportedRow({ ratio_points: 5, ratio_miles: 2 })] })])
    const p = transfersForCard(partial, 'bank-a-gold')
    expect(bestTransfer(p)).toBeNull()
    expect(bestByTier(p)?.tier).toBe('official_partial')
    expect(bestRateLabel(bestByTier(p)!)).toBe('best partly confirmed rate 1 : 1, may be out of date')

    // Only reported.
    const rep = model([bank({ transfers: [reportedRow({ ratio_points: 5, ratio_miles: 2 })] })])
    expect(bestRateLabel(bestByTier(transfersForCard(rep, 'bank-a-gold'))!)).toBe('best reported rate 5 : 2')

    // Disputed rows never give a best rate.
    const disp = model([bank({ transfers: [reportedRow({ confidence: 'disputed' })] })])
    expect(bestByTier(transfersForCard(disp, 'bank-a-gold'))).toBeNull()
  })

  it('puts reported rows after confirmed ones in worked examples', () => {
    const m = model([bank({ transfers: [hotel({ confidence: 'reported', source_name: 'T', source_quote: null }), reportedRow({ program_slug: 'singapore-krisflyer', confidence: 'disputed' }), transfer()] })])
    expect(exampleTransfers(transfersForCard(m, 'bank-a-gold')).map((t) => t.confidence)).toEqual(['official', 'reported'])
  })

  it('counts card rows by tier', () => {
    const m = model([bank({ transfers: [transfer({ card_slugs: ['bank-a-gold', 'bank-a-black'] }), reportedRow({ program_slug: 'singapore-krisflyer' }), reportedRow({ program_slug: 'british-airways-club', confidence: 'disputed' })] })])
    expect(evidenceCounts(m)).toMatchObject({ bankConfirmed: 2, reported: 1, disputed: 1, cards: 2, banks: 1, programs: 3 })
  })
})

describe('rateLadder', () => {
  it('groups programmes by what one lakh points becomes, confirmed before reported', () => {
    const m = model([bank({
      transfers: [
        transfer({ ratio_points: 1, ratio_miles: 2 }),
        transfer({ program_slug: 'singapore-krisflyer', ratio_points: 1, ratio_miles: 2 }),
        hotel({ ratio_points: 1, ratio_miles: 2 }),
        transfer({ program_slug: 'british-airways-club', ratio_points: 2, ratio_miles: 1 }),
        hotel({ program_slug: 'all-accor', confidence: 'reported', source_name: 'T', source_quote: null, ratio_points: 1, ratio_miles: 3 }),
      ],
    })])
    const ladder = rateLadder(transfersForCard(m, 'bank-a-gold'))
    expect(ladder.map((s) => [s.out, s.kind, s.reported, s.transfers.length])).toEqual([
      [200000, 'airline', false, 2],
      [200000, 'hotel', false, 1],
      [50000, 'airline', false, 1],
      [300000, 'hotel', true, 1],
    ])
  })
})

describe('guides', () => {
  const bankWithTwo = bank({
    transfers: [
      transfer({ card_slugs: ['bank-a-gold'], ratio_points: 3 }),
      transfer({ card_slugs: ['bank-a-black'], ratio_points: 1, ratio_miles: 1 }),
    ],
  })
  const picks = [
    { card: 'bank-a-gold', program: 'air-india-maharaja-club', label: 'First', body: 'x' },
    { card: 'bank-a-black', program: 'air-india-maharaja-club', label: 'Second', body: 'y' },
  ]

  it('keeps the file order for editorial guides and marks the best rate', () => {
    const g = model([bankWithTwo], [guide({ picks })]).guides[0]
    expect(g.picks.map((p) => [p.rank, p.card.slug, p.bestRatio])).toEqual([[1, 'bank-a-gold', false], [2, 'bank-a-black', true]])
    expect(g.pickHeading).toBe('card')
  })

  it('ranks best_rate guides by the data, not the file', () => {
    const g = model([bankWithTwo], [guide({ picks, order: 'best_rate', pick_heading: 'program' })]).guides[0]
    expect(g.picks.map((p) => p.card.slug)).toEqual(['bank-a-black', 'bank-a-gold'])
    expect(g.pickHeading).toBe('program')
  })

  it('ranks best_rate guides confirmed first and keeps the best-rate badge off reported picks', () => {
    const g = model(
      [bank({ transfers: [transfer({ confidence: 'reported', source_name: 'T', source_quote: null, ratio_points: 1, ratio_miles: 5 }), transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 })] })],
      [guide({ order: 'best_rate', picks })],
    ).guides[0]
    expect(g.picks.map((p) => [p.card.slug, p.bestRatio])).toEqual([['bank-a-black', true], ['bank-a-gold', false]])
  })

  it('rejects a pick that names an unknown card or programme', () => {
    expect(() => model([bank()], [guide({ picks: [{ card: 'nope', program: 'air-india-maharaja-club', label: 'x', body: 'y' }] })])).toThrow(/unknown card/)
    expect(() => model([bank()], [guide({ picks: [{ card: 'bank-a-gold', program: 'nope', label: 'x', body: 'y' }] })])).toThrow(/unknown programme/)
  })

  it('drops picks whose transfer is unverified or missing, and guides left with none', () => {
    const m = model([bank({ transfers: [transfer(), transfer({ card_slugs: ['bank-a-black'], confidence: 'unverified' })] })], [guide({ picks })])
    expect(m.guides[0].picks.map((p) => p.card.slug)).toEqual(['bank-a-gold'])
    expect(model([bank()], [guide({ picks: [{ card: 'bank-a-black', program: 'marriott-bonvoy', label: 'x', body: 'y' }] })]).guides).toEqual([])
  })

  it('dates a guide by its latest checked transfer', () => {
    const later = bankB({ checked_on: '2026-12-09' })
    const g = model([bank(), later], [guide({ picks: [picks[0], { card: 'bank-b-air', program: 'air-india-maharaja-club', label: 'z', body: 'z' }] })]).guides[0]
    expect(g.checkedOn).toBe('2026-12-09')
  })
})

describe('announced changes', () => {
  const change: RawChange = {
    id: 'bank-a-2027-group-a',
    effective: '2027-01-01',
    card_slugs: ['bank-a-gold'],
    group: 'A',
    old_ratio_points: 1,
    old_ratio_miles: 2,
    new_ratio_points: 2,
    new_ratio_miles: 1,
    new_cap: null,
    confidence: 'official',
    source_name: 'Bank A notice',
    source_url: 'https://bank-a.example/notice.pdf',
    source_quote: 'For Group A: 2 Points = 1 Partner Mile',
  }
  const covered = transfer({ ratio_points: 1, ratio_miles: 2, group: 'A', upcoming: { change_id: change.id, effective: '2027-01-01', ratio_points: 2, ratio_miles: 1, cap: null, note: null } })
  const unclear = transfer({ program_slug: 'british-airways-club', group: 'A', upcoming: { change_id: change.id, effective: '2027-01-01', ratio_points: null, ratio_miles: null, cap: null, note: 'The notice does not name this partner.' } })
  const withChanges = (o: Partial<BankFile> = {}) => bank({
    transfers: [covered, unclear],
    upcoming_changes: [change],
    card_notices: [{ card_slugs: ['bank-a-gold'], effective: '2027-07-01', kind: 'fee', text: 'Fee rises.', source_name: 'Bank A notice', source_url: 'https://bank-a.example/notice.pdf' }],
    ...o,
  })

  it('keeps today’s ratio and carries the announced one beside it, with the notice', () => {
    const m = model([withChanges()])
    const t = transfersForCard(m, 'bank-a-gold').find((x) => x.programSlug === 'air-india-maharaja-club')
    expect(t).toMatchObject({ ratioPoints: 1, ratioMiles: 2, group: 'A' })
    expect(upcomingRatio(t!)).toEqual({ ratioPoints: 2, ratioMiles: 1 })
    expect(t?.upcoming).toMatchObject({ effective: '2027-01-01', sourceUrl: 'https://bank-a.example/notice.pdf' })
    // Ranking still uses today's rate.
    expect(bestTransfer(transfersForCard(m, 'bank-a-gold'))?.ratioMiles).toBe(2)
  })

  it('gives a row the notice does not clearly cover the notice wording, not a rate', () => {
    const t = model([withChanges()]).transfers.find((x) => x.programSlug === 'british-airways-club')
    expect(hasUpcomingRate(t!)).toBe(false)
    expect(t?.upcoming?.note).toMatch(/does not name/)
    expect(() => parseBankFile('x.json', withChanges({ transfers: [transfer({ upcoming: { change_id: change.id, effective: '2027-01-01', ratio_points: null, ratio_miles: null, cap: null, note: null } })] }))).toThrow(/needs a note/)
  })

  it('rejects a row pointing at an unknown change or the wrong date', () => {
    expect(() => model([withChanges({ upcoming_changes: [] })])).toThrow(/unknown change/)
    expect(() => model([withChanges({ upcoming_changes: [{ ...change, effective: '2027-02-01' }] })])).toThrow(/does not match/)
    expect(() => parseBankFile('x.json', withChanges({ upcoming_changes: [{ ...change, confidence: 'reported' }] }))).toThrow(/official/)
  })

  it('splits the rate ladder by what each row becomes after the change', () => {
    const m = model([withChanges({ transfers: [covered, transfer({ program_slug: 'singapore-krisflyer', ratio_points: 1, ratio_miles: 2 })] })])
    const ladder = rateLadder(transfersForCard(m, 'bank-a-gold'))
    expect(ladder).toHaveLength(2)
    expect(ladder.map((s) => (s.upcoming && s.upcoming !== 'unclear' ? s.upcoming.out : null)).sort()).toEqual([50000, null].sort())
  })

  it('lists dated card notices, soonest first', () => {
    const m = model([withChanges()])
    expect(noticesForCard(m, 'bank-a-gold').map((n) => n.kind)).toEqual(['fee'])
    expect(noticesForCard(m, 'bank-a-black')).toEqual([])
  })

  it('words dates so they stay true after the change', () => {
    expect(isAhead('2027-01-01', '2026-12-10')).toBe(true)
    expect(isAhead('2027-01-01', '2027-01-01')).toBe(false)
    expect(todayISO(new Date('2026-12-10T10:00:00Z'))).toBe('2026-12-10')
    expect(formatDateLong('2027-01-01')).toBe('1 January 2027')
  })

  it('fills guide prose dates from the data, and rejects unknown ones', () => {
    const g = model([withChanges()], [guide({ title: 'What changes on {{date:bank-a-2027-group-a}}' })]).guides[0]
    expect(g.title).toBe('What changes on 1 January 2027')
    expect(() => model([withChanges()], [guide({ dek: 'On {{date:nope}}.' })])).toThrow(/no announced change/)
    expect(() => parseGuideFile('g.json', guide({ title: 'On {{date:x}} and 2027' }), ['window-sunset'])).toThrow(/number/)
  })

  it('shows the best-rate badge only when every pick goes to one programme', () => {
    const g = model([bank({ transfers: [transfer(), transfer({ program_slug: 'singapore-krisflyer', ratio_points: 1, ratio_miles: 1 })] })], [guide({
      picks: [
        { card: 'bank-a-gold', program: 'air-india-maharaja-club', label: 'A', body: 'a' },
        { card: 'bank-a-gold', program: 'singapore-krisflyer', label: 'B', body: 'b' },
      ],
    })]).guides[0]
    expect(g.picks.some((p) => p.bestRatio)).toBe(false)
  })
})
