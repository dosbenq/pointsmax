import { describe, expect, it } from 'vitest'
import {
  bestTransfer,
  buildModel,
  convert,
  describeRatio,
  exampleTransfers,
  formatDate,
  formatNumberIN,
  GuideDataError,
  hostOf,
  parseBankFile,
  parseGuideFile,
  ratioLabel,
  slugify,
  transfersForCard,
  transfersForProgram,
} from './model'
import type { BankFile, GuideFile, RawTransfer } from './types'

function transfer(overrides: Partial<RawTransfer> = {}): RawTransfer {
  return {
    card_slugs: ['bank-a-gold'],
    program: 'Air India Maharaja Club',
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

function bank(overrides: Partial<BankFile> = {}): BankFile {
  return {
    bank: 'Bank A',
    checked_on: '2026-12-01',
    cards: [
      { slug: 'bank-a-gold', name: 'Bank A Gold', points_name: 'Reward Points', card_page_url: 'https://bank-a.example/gold' },
      { slug: 'bank-a-black', name: 'Bank A Black', points_name: 'Reward Points', card_page_url: 'https://bank-a.example/black' },
    ],
    transfers: [transfer()],
    ...overrides,
  }
}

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

function model(bankFiles: BankFile[], guideFiles: GuideFile[] = []) {
  return buildModel({
    bankFiles: bankFiles.map((data, i) => ({ file: `bank-${i}.json`, data })),
    guideFiles: guideFiles.map((data, i) => ({ file: `guide-${i}.json`, data })),
    hasArt: (slug) => slug === 'bank-a-gold',
  })
}

describe('formatting', () => {
  it('slugifies programme names', () => {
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
  })

  it('describes ratios in words with singular and plural', () => {
    expect(describeRatio({ ratioPoints: 2, ratioMiles: 1, programKind: 'airline' }, 'Reward Points')).toBe('2 Reward Points become 1 mile')
    expect(describeRatio({ ratioPoints: 1, ratioMiles: 2, programKind: 'airline' }, 'EDGE Miles')).toBe('1 EDGE Mile becomes 2 miles')
    expect(describeRatio({ ratioPoints: 1, ratioMiles: 1, programKind: 'hotel' }, 'Reward Points')).toBe('1 Reward Point becomes 1 point')
  })

  it('keeps the ratio label on one line', () => {
    expect(ratioLabel({ ratioPoints: 2, ratioMiles: 1 })).toBe('2 : 1')
  })

  it('formats dates without time zone drift', () => {
    expect(formatDate('2026-12-10')).toBe('10 Dec 2026')
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027')
  })

  it('shows a source host for link text', () => {
    expect(hostOf('https://www.hdfc.bank.in/credit-cards/infinia')).toBe('hdfc.bank.in')
  })
})

describe('parseBankFile', () => {
  it('accepts the research file shape', () => {
    const parsed = parseBankFile('hdfc.json', bank())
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

  it('lets unverified rows go without a source, since they are never shown', () => {
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ confidence: 'unverified', source_url: '', source_quote: '' })] }))).not.toThrow()
  })

  it('rejects zero or negative ratios', () => {
    expect(() => parseBankFile('x.json', bank({ transfers: [transfer({ ratio_points: 0 })] }))).toThrow(/ratio_points/)
  })

  it('rejects a malformed date', () => {
    expect(() => parseBankFile('x.json', bank({ checked_on: '10/12/2026' }))).toThrow(/checked_on/)
  })
})

describe('parseGuideFile', () => {
  const keys = ['window-sunset']

  it('accepts a guide with no numbers in the prose', () => {
    expect(parseGuideFile('g.json', guide(), keys).order).toBe('editorial')
  })

  it('rejects numbers typed into prose', () => {
    expect(() => parseGuideFile('g.json', guide({ intro: ['Transfers at 2:1.'] }), keys)).toThrow(/number/)
    expect(() => parseGuideFile('g.json', guide({ picks: [{ card: 'a', program: 'b', label: 'Top 3', body: 'x' }] }), keys)).toThrow(/number/)
  })

  it('rejects an image that is not in the library', () => {
    expect(() => parseGuideFile('g.json', guide({ image: 'google-image' }), keys)).toThrow(/photo library/)
  })
})

describe('buildModel', () => {
  it('never shows unverified transfers and keeps partly confirmed ones', () => {
    const m = model([bank({
      transfers: [
        transfer(),
        transfer({ program: 'Club Vistara', confidence: 'unverified' }),
        transfer({ program: 'Marriott Bonvoy', program_kind: 'hotel', confidence: 'official_partial' }),
      ],
    })])
    expect(m.transfers.map((t) => t.program)).toEqual(['Air India Maharaja Club', 'Marriott Bonvoy'])
    expect(m.transfers[1].confidence).toBe('official_partial')
    expect(m.programs.map((p) => p.slug)).toEqual(['air-india-maharaja-club', 'marriott-bonvoy'])
  })

  it('expands a transfer to every card it lists', () => {
    const m = model([bank({ transfers: [transfer({ card_slugs: ['bank-a-gold', 'bank-a-black'] })] })])
    expect(m.transfers.map((t) => t.id).sort()).toEqual(['bank-a-black--air-india-maharaja-club', 'bank-a-gold--air-india-maharaja-club'])
  })

  it('merges several bank files', () => {
    const other = bank({
      bank: 'Bank B',
      cards: [{ slug: 'bank-b-air', name: 'Bank B Air', points_name: 'Miles', card_page_url: 'https://bank-b.example' }],
      transfers: [transfer({ card_slugs: ['bank-b-air'], ratio_points: 1, ratio_miles: 2 })],
    })
    const m = model([bank(), other])
    expect(m.banks.map((b) => b.name)).toEqual(['Bank A', 'Bank B'])
    expect(transfersForProgram(m, 'air-india-maharaja-club').map((t) => t.cardSlug)).toEqual(['bank-b-air', 'bank-a-gold'])
  })

  it('sorts a programme best rate first, official before partly confirmed on a tie', () => {
    const m = model([bank({
      transfers: [
        transfer({ card_slugs: ['bank-a-gold'], ratio_points: 3, confidence: 'official_partial' }),
        transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 }),
      ],
    })])
    expect(transfersForProgram(m, 'air-india-maharaja-club').map((t) => t.cardSlug)).toEqual(['bank-a-black', 'bank-a-gold'])
  })

  it('lists a card airlines first, then hotels', () => {
    const m = model([bank({
      transfers: [
        transfer({ program: 'Marriott Bonvoy', program_kind: 'hotel', ratio_points: 1, ratio_miles: 5 }),
        transfer(),
      ],
    })])
    expect(transfersForCard(m, 'bank-a-gold').map((t) => t.programKind)).toEqual(['airline', 'hotel'])
    expect(bestTransfer(transfersForCard(m, 'bank-a-gold'))?.program).toBe('Marriott Bonvoy')
  })

  it('rejects a transfer that names an unknown card', () => {
    expect(() => model([bank({ transfers: [transfer({ card_slugs: ['nope'] })] })])).toThrow(/unknown card/)
  })

  it('rejects a programme listed as both airline and hotel', () => {
    expect(() => model([bank({ transfers: [transfer(), transfer({ card_slugs: ['bank-a-black'], program_kind: 'hotel' })] })])).toThrow(/both airline and hotel/)
  })

  it('records card art only when the file exists', () => {
    const m = model([bank()])
    expect(m.cards.find((c) => c.slug === 'bank-a-gold')?.art).toBe('/card-art/bank-a-gold.svg')
    expect(m.cards.find((c) => c.slug === 'bank-a-black')?.art).toBeNull()
  })
})

describe('third-party evidence and real-data shapes', () => {
  const reportedRow = (o: Partial<RawTransfer> = {}) => transfer({
    confidence: 'reported',
    source_url: 'https://tracker.example/article',
    source_quote: null,
    source_name: 'Live From A Lounge',
    source_date: '2026-11-02',
    corroborating_sources: [{ name: 'Other', url: 'https://other.example', date: null, quote: null }],
    ...o,
  })

  it('parses reported rows and requires the tracker name', () => {
    const parsed = parseBankFile('x.json', bank({ transfers: [reportedRow()] }))
    expect(parsed.transfers[0].source_name).toBe('Live From A Lounge')
    expect(() => parseBankFile('x.json', bank({ transfers: [reportedRow({ source_name: null })] }))).toThrow(/source_name/)
  })

  it('lets a disputed row have no ratio', () => {
    const parsed = parseBankFile('x.json', bank({ transfers: [reportedRow({ confidence: 'disputed', ratio_points: null as never, ratio_miles: null as never })] }))
    expect(parsed.transfers[0].confidence).toBe('disputed')
  })

  it('drops unverified rows at parse time, whatever they contain', () => {
    const parsed = parseBankFile('x.json', bank({ transfers: [transfer({ confidence: 'unverified', ratio_points: null as never, source_quote: null })] }))
    expect(parsed.transfers).toEqual([])
  })

  it('accepts a minimum written as the bank wrote it', () => {
    const parsed = parseBankFile('x.json', bank({ transfers: [transfer({ min_transfer: '300 EDGE Reward Points per request' })] }))
    expect(parsed.transfers[0].min_transfer).toBe('300 EDGE Reward Points per request')
  })

  it('uses program_slug to merge differently spelled programme names', () => {
    const m = model([bank({
      transfers: [
        transfer({ program: 'Accor Live Limitless (ALL)', program_slug: 'accor-live-limitless', program_kind: 'hotel' }),
        transfer({ card_slugs: ['bank-a-black'], program: 'Accor', program_slug: 'accor-live-limitless', program_kind: 'hotel' }),
      ],
    })])
    expect(m.programs.map((p) => p.slug)).toEqual(['accor-live-limitless'])
    expect(transfersForProgram(m, 'accor-live-limitless')).toHaveLength(2)
  })

  it('keeps two rows for the same card and programme (a standard rate and an offer)', () => {
    const m = model([bank({ transfers: [transfer(), transfer({ ratio_points: 5, ratio_miles: 4 })] })])
    expect(m.transfers.map((t) => t.id)).toEqual(['bank-a-gold--air-india-maharaja-club', 'bank-a-gold--air-india-maharaja-club--2'])
  })

  it('ranks bank-confirmed rows above reported ones, and disputed rows last', () => {
    const m = model([bank({
      transfers: [
        reportedRow({ card_slugs: ['bank-a-gold'], ratio_points: 1, ratio_miles: 5 }),
        transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 }),
        reportedRow({ card_slugs: ['bank-a-black'], confidence: 'disputed', ratio_points: 1, ratio_miles: 9 }),
      ],
    })])
    expect(transfersForProgram(m, 'air-india-maharaja-club').map((t) => t.confidence)).toEqual(['official', 'reported', 'disputed'])
  })

  it('never calls a reported or disputed row the best rate', () => {
    const m = model([bank({ transfers: [reportedRow({ ratio_points: 1, ratio_miles: 5 }), transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 })] })])
    expect(bestTransfer(transfersForProgram(m, 'air-india-maharaja-club'))?.confidence).toBe('official')
    expect(bestTransfer(transfersForCard(m, 'bank-a-gold'))).toBeNull()
  })

  it('gives disputed rows no worked example, and puts reported rows after confirmed ones', () => {
    const m = model([bank({
      transfers: [
        reportedRow({ program: 'Marriott Bonvoy', program_kind: 'hotel' }),
        reportedRow({ program: 'KrisFlyer', confidence: 'disputed' }),
        transfer(),
      ],
    })])
    expect(exampleTransfers(transfersForCard(m, 'bank-a-gold')).map((t) => t.confidence)).toEqual(['official', 'reported'])
  })

  it('ranks best_rate guides confirmed first and keeps the best-rate badge off reported picks', () => {
    const g = model(
      [bank({ transfers: [reportedRow({ ratio_points: 1, ratio_miles: 5 }), transfer({ card_slugs: ['bank-a-black'], ratio_points: 3 })] })],
      [guide({
        order: 'best_rate',
        picks: [
          { card: 'bank-a-gold', program: 'air-india-maharaja-club', label: 'A', body: 'a' },
          { card: 'bank-a-black', program: 'air-india-maharaja-club', label: 'B', body: 'b' },
        ],
      })],
    ).guides[0]
    expect(g.picks.map((p) => [p.card.slug, p.bestRatio])).toEqual([['bank-a-black', true], ['bank-a-gold', false]])
  })
})

describe('sample data and the preview ribbon', () => {
  const sampleBank = bank({ sample: true })

  it('flags the model when any sample record is loaded', () => {
    expect(model([sampleBank]).hasSample).toBe(true)
    expect(model([bank({ transfers: [transfer({ sample: true })] })]).hasSample).toBe(true)
  })

  it('clears the flag once no sample records remain', () => {
    expect(model([bank()]).hasSample).toBe(false)
  })

  it('lets real research replace sample records for the same card', () => {
    const m = model([sampleBank, bank({ cards: [bank().cards[0]] })])
    expect(m.cards.map((c) => [c.slug, c.sample])).toEqual([['bank-a-black', true], ['bank-a-gold', false]])
    expect(m.transfers.filter((t) => t.cardSlug === 'bank-a-gold').every((t) => !t.sample)).toBe(true)
  })

  it('turns the ribbon off when real data covers every sample card', () => {
    const real = bank()
    expect(model([bank({ sample: true }), real]).hasSample).toBe(false)
  })

  it('rejects the same real card in two files', () => {
    expect(() => model([bank(), bank()])).toThrow(/more than one bank file/)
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
  })

  it('ranks best_rate guides by the data, not the file', () => {
    const g = model([bankWithTwo], [guide({ picks, order: 'best_rate' })]).guides[0]
    expect(g.picks.map((p) => p.card.slug)).toEqual(['bank-a-black', 'bank-a-gold'])
  })

  it('drops picks whose transfer is unverified or missing', () => {
    const m = model(
      [bank({ transfers: [transfer(), transfer({ card_slugs: ['bank-a-black'], confidence: 'unverified' })] })],
      [guide({ picks })],
    )
    expect(m.guides[0].picks.map((p) => p.card.slug)).toEqual(['bank-a-gold'])
  })

  it('drops a guide with no picks left', () => {
    const m = model([bank()], [guide({ picks: [{ card: 'bank-a-black', program: 'marriott-bonvoy', label: 'x', body: 'y' }] })])
    expect(m.guides).toEqual([])
  })

  it('dates a guide by its latest checked transfer', () => {
    const later = bank({
      bank: 'Bank B',
      checked_on: '2026-12-09',
      cards: [{ slug: 'bank-b-air', name: 'Bank B Air', points_name: 'Miles', card_page_url: 'https://bank-b.example' }],
      transfers: [transfer({ card_slugs: ['bank-b-air'] })],
    })
    const g = model([bank(), later], [guide({ picks: [...picks.slice(0, 1), { card: 'bank-b-air', program: 'air-india-maharaja-club', label: 'z', body: 'z' }] })]).guides[0]
    expect(g.checkedOn).toBe('2026-12-09')
  })
})
