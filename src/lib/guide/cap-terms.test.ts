import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseBankFile, parseCapTerms } from './model'
import type { RawCapTerm } from './types'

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
