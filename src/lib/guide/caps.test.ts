import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  capAmountText,
  capInCardPoints,
  capScopeText,
  exampleFor,
  parseBankFile,
  parseCapTerms,
  rateLadder,
  upcomingExample,
  workedExample,
} from './model'
import type { CapTerm, RawCapTerm, Transfer } from './types'

const groupA: CapTerm = { amount: 30000, unit: 'EDGE Miles', counts: 'card_points', period: 'year', per: 'customer ID, calendar year', shared: true, sharedWith: 'all Group A partners', group: 'A' }
const groupB: CapTerm = { ...groupA, amount: 120000, sharedWith: 'all Group B partners', group: 'B' }
const monthly: CapTerm = { amount: 50000, unit: 'points', counts: 'card_points', period: 'month', per: null, shared: true, sharedWith: 'all SmartBuy airline and hotel partners', group: null }
const perTransfer: CapTerm = { amount: 900000, unit: 'points', counts: 'card_points', period: 'transaction', per: null, shared: false, sharedWith: null, group: null }
const milesCap: CapTerm = { amount: 200000, unit: 'miles', counts: 'programme_units', period: 'year', per: null, shared: false, sharedWith: null, group: null }

function row(o: Partial<Transfer>): Transfer {
  return {
    id: 'x', rowId: 'axis#0', cardSlug: 'axis-atlas', bankSlug: 'axis', programSlug: 'singapore-krisflyer', program: 'KrisFlyer',
    programKind: 'airline', programNameInSource: null, ratioPoints: 1, ratioMiles: 2, minTransfer: null, cap: null, capTerms: null,
    fee: null, transferTime: null, conditions: null, sourceUrl: 'https://x.example', sourceQuote: 'q', confidence: 'official',
    sourceName: 'Axis Bank', sourceDate: null, corroborating: [], stale: false, details: null, offer: null, group: null,
    upcoming: null, checkedOn: '2026-12-10', sample: false, ...o,
  }
}

describe('cap-aware worked examples', () => {
  it('uses what a yearly cap allows when one lakh points is more than the cap', () => {
    const ex = workedExample({ ratioPoints: 1, ratioMiles: 2 }, [groupA])
    expect(ex).toMatchObject({ points: 30000, out: 60000, asked: 100000 })
    expect(ex.cap).toBe(groupA)
  })

  it('keeps the plain example when it fits within the cap', () => {
    const ex = workedExample({ ratioPoints: 1, ratioMiles: 2 }, [groupB])
    expect(ex).toMatchObject({ points: 100000, out: 200000, cap: null })
  })

  it('keeps the plain example when no cap is stated, or there is no maximum', () => {
    expect(workedExample({ ratioPoints: 2, ratioMiles: 1 }, null)).toMatchObject({ points: 100000, out: 50000, cap: null })
    expect(workedExample({ ratioPoints: 2, ratioMiles: 1 }, [])).toMatchObject({ points: 100000, out: 50000, cap: null })
  })

  it('applies monthly caps, and ignores per-transaction caps (another transfer is allowed)', () => {
    expect(workedExample({ ratioPoints: 3, ratioMiles: 1 }, [monthly])).toMatchObject({ points: 50000, out: 16666, cap: monthly })
    expect(workedExample({ ratioPoints: 1, ratioMiles: 1 }, [perTransfer, { ...perTransfer, amount: 1000 }])).toMatchObject({ points: 100000, cap: null })
  })

  it('reads "per transaction or calendar year" as a yearly limit', () => {
    const either: CapTerm = { ...perTransfer, amount: 50000, period: 'transaction_or_year' }
    expect(workedExample({ ratioPoints: 1, ratioMiles: 1 }, [either])).toMatchObject({ points: 50000, out: 50000 })
    expect(capScopeText(either)).toMatch(/yearly limit/)
  })

  it('converts a cap counted in programme miles back to card points, and takes the tighter of two caps', () => {
    expect(capInCardPoints(milesCap, { ratioPoints: 1, ratioMiles: 4 })).toBe(50000)
    const ex = workedExample({ ratioPoints: 1, ratioMiles: 4 }, [groupB, milesCap])
    expect(ex).toMatchObject({ points: 50000, out: 200000, cap: milesCap })
  })

  it('works out the announced rate with the caps that apply from then', () => {
    const t = row({ capTerms: [groupA], upcoming: { effective: '2027-01-01', ratioPoints: 2, ratioMiles: 1, cap: null, capTerms: [groupA], note: null, sourceName: 'n', sourceUrl: 'https://x.example', sourceQuote: 'q' } })
    expect(exampleFor(t)).toMatchObject({ points: 30000, out: 60000 })
    expect(upcomingExample(t)).toMatchObject({ points: 30000, out: 15000 })
    // A new, tighter cap from the change date is used for the announced figure.
    const tighter = row({ ratioPoints: 5, ratioMiles: 4, capTerms: [{ ...groupA, amount: 200000, unit: 'EDGE Reward Points' }], upcoming: { effective: '2027-01-01', ratioPoints: 5, ratioMiles: 2, cap: '50,000', capTerms: [{ ...groupA, amount: 50000 }], note: null, sourceName: 'n', sourceUrl: 'https://x.example', sourceQuote: 'q' } })
    expect(exampleFor(tighter)).toMatchObject({ points: 100000, out: 80000, cap: null })
    expect(upcomingExample(tighter)).toMatchObject({ points: 50000, out: 20000 })
  })

  it('words the cap with its period and who shares it', () => {
    expect(capAmountText(groupA, 'EDGE Miles')).toBe('Up to 30,000 EDGE Miles a year')
    expect(capAmountText(monthly, 'Reward Points')).toBe('Up to 50,000 Reward Points a month')
    expect(capScopeText(groupA)).toBe('Group A cap, shared by all Group A partners')
  })

  it('splits the rate ladder by cap, and puts what the cap allows on the capped step', () => {
    const ladder = rateLadder([
      row({ programSlug: 'singapore-krisflyer', capTerms: [groupA] }),
      row({ programSlug: 'air-india-maharaja-club', capTerms: [groupA] }),
      row({ programSlug: 'spicejet-spiceclub', capTerms: [groupB] }),
    ])
    expect(ladder.map((s) => [s.out, s.points, s.cap?.group ?? null, s.transfers.length])).toEqual([
      [200000, 100000, null, 1],
      [60000, 30000, 'A', 2],
    ])
  })
})

describe('cap terms in bank files', () => {
  const raw: RawCapTerm = { amount: 30000, unit: 'EDGE Miles', counts: 'card_points', period: 'year', per: null, shared: true, shared_with: 'all Group A partners', group: 'A' }

  it('accepts structured caps and rejects malformed ones', () => {
    expect(parseCapTerms('f', 'w', [raw])).toEqual([raw])
    expect(parseCapTerms('f', 'w', null)).toBeNull()
    expect(parseCapTerms('f', 'w', [])).toEqual([])
    expect(() => parseCapTerms('f', 'w', [{ ...raw, period: 'week' }])).toThrow(/period/)
    expect(() => parseCapTerms('f', 'w', [{ ...raw, amount: 1.5 }])).toThrow(/whole number/)
    expect(() => parseCapTerms('f', 'w', [{ ...raw, shared_with: null }])).toThrow(/shared with/)
  })

  // The real data: every cap with a number in it has a structured form whose amount appears in the text.
  const dir = path.join(process.cwd(), 'src', 'data', 'guide', 'banks')
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'))
  it.each(files)('%s: every numeric cap is structured and matches its text', (f) => {
    const data = parseBankFile(f, JSON.parse(readFileSync(path.join(dir, f), 'utf8')))
    for (const t of data.transfers) {
      if (t.cap && /\d/.test(t.cap)) {
        expect(t.cap_terms, `${f} ${t.program_slug}: ${t.cap}`).toBeTruthy()
        const amounts = t.cap.match(/\d[\d,]*/g)?.map((n) => Number(n.replace(/,/g, ''))) ?? []
        for (const term of t.cap_terms ?? []) expect(amounts).toContain(term.amount)
      }
      if (t.cap === 'No maximum') expect(t.cap_terms).toEqual([])
    }
  })

  it('gives Axis Atlas its Group A and Group B caps, shared within each group', () => {
    const data = parseBankFile('axis.json', JSON.parse(readFileSync(path.join(dir, 'axis.json'), 'utf8')))
    const atlas = data.transfers.filter((t) => t.card_slugs.includes('axis-atlas'))
    const kris = atlas.find((t) => t.program_slug === 'singapore-krisflyer')
    expect(kris?.cap_terms).toEqual([expect.objectContaining({ amount: 30000, period: 'year', shared: true, group: 'A' })])
    const hilton = atlas.find((t) => t.program_slug === 'hilton-honors')
    expect(hilton?.cap_terms).toEqual([expect.objectContaining({ amount: 120000, group: 'B' })])
    // The notice keeps today's caps, so the announced rate is worked out within the same cap.
    expect(kris?.upcoming?.cap_terms).toEqual(kris?.cap_terms)
  })
})
