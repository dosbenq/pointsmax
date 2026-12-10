import { describe, expect, it } from 'vitest'
import { formatNumber, ratioText, reachTarget } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { capWords, DEFAULT_TARGET, indexEntry, listNames, passJobs, possessive, programmeFacts, programmeFaq, programmeLine, roomFor, TARGET_PRESETS } from './facts'

describe('programmeFacts()', () => {
  it('builds facts for every programme, including thin and reported-only ones', () => {
    for (const p of data.programmes) {
      const f = programmeFacts(data, p.slug)
      expect(f, p.slug).not.toBeNull()
      expect(programmeLine(data, f!)).not.toMatch(/undefined|NaN/)
      for (const q of programmeFaq(data, f!)) expect(`${q.question} ${q.answer}`, p.slug).not.toMatch(/undefined|NaN|Infinity|∞/)
    }
  })

  it('uses the same ranking as the target block at the example target', () => {
    const f = programmeFacts(data, 'singapore-krisflyer')!
    expect(f.target).toBe(DEFAULT_TARGET)
    expect(f.ranking).toEqual(reachTarget(data, 'singapore-krisflyer', DEFAULT_TARGET))
  })

  it('answers the FAQ with the figures the ranking shows', () => {
    for (const slug of ['air-india-maharaja-club', 'marriott-bonvoy', 'miles-and-more', 'emirates-skywards', 'all-accor']) {
      const f = programmeFacts(data, slug)!
      const faq = programmeFaq(data, f)
      const top = f.ranking.find((n) => n.status === 'ok' && n.reachable)!
      const q = faq.find((x) => x.question.startsWith('How many card points'))!
      expect(q.answer).toContain(formatNumber(top.pointsNeeded))
      expect(q.answer).toContain(ratioText(top.ratio!))
      if (top.tier === 'reported') expect(q.answer).toContain('reported')
      expect(q.answer).toContain('not the price of an award')
    }
  })

  it('never puts a number on an unconfirmed route', () => {
    const f = programmeFacts(data, 'marriott-bonvoy')!
    expect(f.unconfirmedCards.length).toBeGreaterThan(0)
    for (const c of f.unconfirmedCards) {
      expect(f.numberedCards).not.toContain(c)
      expect(roomFor(data, c, 'marriott-bonvoy').kind).toBe('none')
    }
    const faq = programmeFaq(data, f).map((x) => x.answer).join(' ')
    expect(faq).toContain('could not confirm')
  })

  it('separates the best confirmed rate from a better reported one', () => {
    const f = programmeFacts(data, 'marriott-bonvoy')!
    expect(f.bestConfirmed).not.toBeNull()
    if (f.bestReported) expect(f.bestReported.ratio[1] / f.bestReported.ratio[0]).toBeGreaterThan(f.bestConfirmed!.ratio[1] / f.bestConfirmed!.ratio[0])
    const reportedOnly = programmeFacts(data, 'emirates-skywards')!
    expect(reportedOnly.bestConfirmed).toBeNull()
    expect(reportedOnly.bestReported).not.toBeNull()
    expect(indexEntry(data, data.programme('emirates-skywards')!).bestLabel).toBe('Best reported')
  })

  it('reads a programme-side yearly cap as shared by the bank (Miles & More)', () => {
    const big = reachTarget(data, 'miles-and-more', 10_00_000).find((n) => n.status === 'ok' && n.periods > 1)
    expect(big).toBeDefined()
    const words = capWords(data, big!)
    expect(words.short).toMatch(/^Over /)
    const room = roomFor(data, big!.card, 'miles-and-more')
    expect(room.kind).toBe('capped')
  })
})

describe('words', () => {
  it('joins names and possessives', () => {
    expect(listNames(['A'])).toBe('A')
    expect(listNames(['A', 'B'])).toBe('A and B')
    expect(listNames(['A', 'B', 'C', 'D', 'E'], 3)).toBe('A, B and 3 more')
    expect(possessive('Emirates')).toBe("Emirates'")
    expect(possessive('Air India')).toBe("Air India's")
  })

  it('offers round presets only', () => {
    for (const p of TARGET_PRESETS) expect(p % 5_000).toBe(0)
  })
})

describe('passJobs()', () => {
  it('never falls back to "Option N", and every label is true of its card', () => {
    for (const p of data.programmes) {
      const ranked = reachTarget(data, p.slug, DEFAULT_TARGET)
      const numbered = ranked.filter((n) => n.status === 'ok')
      const jobs = passJobs(data, ranked, 4)
      expect(jobs.length).toBe(Math.min(4, numbered.length))
      jobs.forEach((job, i) => {
        expect(job).not.toMatch(/^Option/)
        const n = numbered[i]
        if (job === 'No stated maximum') expect(roomFor(data, n.card, n.programme).kind).toBe('no-maximum')
        if (job === 'Fewest points at a confirmed rate') expect(n.tier).toBe('confirmed')
        if (job.startsWith('Best from ')) expect(numbered.slice(0, i).every((x) => data.card(x.card)?.bank !== data.card(n.card)?.bank)).toBe(true)
      })
    }
    expect(passJobs(data, reachTarget(data, 'air-canada-aeroplan', DEFAULT_TARGET), 4)[0]).toBe('Fewest points')
  })
})
