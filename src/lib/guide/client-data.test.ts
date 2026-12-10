import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { allowancesFor, changeDates, stepOf, nextInWallet, readWallet, termsAt, transfer, walletInsights } from './calc'
import { clientData, data, EXAMPLE_WALLET } from './client-data'
import { evidenceTokens } from '../../../scripts/evidence-tokens.mjs'
import keys from '@/data/guide/client-keys.json'
import { KNOWN_SLUGS } from './store/known-slugs'
import { loadGuideModel } from './load'
import { hasRatio } from './model'
import type { Transfer } from './types'

const model = loadGuideModel()

// An independent reference for the engine on one transfer: what `points` become
// at the row's rate within its caps (a per-transaction cap does not limit volume;
// a cap counted in programme units is converted back to card points).
function referenceMiles(t: Transfer, points: number): number {
  let limit = points
  for (const term of t.capTerms ?? []) {
    if (term.period === 'transaction') continue
    const allowed = term.counts === 'card_points' ? term.amount : Math.floor((term.amount * t.ratioPoints) / t.ratioMiles + 1e-9)
    limit = Math.min(limit, allowed)
  }
  return Math.floor((limit * t.ratioMiles) / t.ratioPoints + 1e-9)
}

describe('client.json against the full data', () => {
  it('has every card, in the site order, and every programme with a route', () => {
    expect(clientData.cards.map((c) => c.slug)).toEqual(model.cards.map((c) => c.slug))
    expect(new Set(clientData.programmes.map((p) => p.slug))).toEqual(new Set(model.programs.map((p) => p.slug)))
    expect(clientData.banks.map((b) => b.slug)).toEqual(model.banks.map((b) => b.slug))
    for (const c of model.cards) expect(data.card(c.slug)?.art).toBe(c.art !== null)
  })

  it('gives every card a unique short name no longer than its name', () => {
    const shorts = clientData.cards.map((c) => c.shortName)
    expect(new Set(shorts).size).toBe(shorts.length)
    for (const c of clientData.cards) {
      expect(c.shortName.length).toBeGreaterThan(2)
      expect(c.shortName.length).toBeLessThanOrEqual(Math.max(24, c.name.length))
      expect(c.shortName.length).toBeLessThanOrEqual(c.name.length)
    }
    expect(data.card('hdfc-infinia')?.shortName).toBe('HDFC Infinia')
    expect(data.card('axis-atlas')?.shortName).toBe('Axis Atlas')
  })

  it('client-keys.json lists exactly the card and programme slugs of the bundle (the wallet store checks against it)', () => {
    expect(keys.cards).toEqual(clientData.cards.map((c) => c.slug))
    expect(keys.programmes).toEqual(clientData.programmes.map((p) => p.slug))
    for (const c of clientData.cards) expect(KNOWN_SLUGS.card(c.slug)).toBeTruthy()
    for (const p of clientData.programmes) expect(KNOWN_SLUGS.programme(p.slug)).toBeTruthy()
    expect(KNOWN_SLUGS.card('not-a-card')).toBeFalsy()
    expect(KNOWN_SLUGS.programme(clientData.cards[0].slug)).toBeFalsy()
  })

  it('carries every shown transfer with its rate, folded tier and caps', () => {
    for (const t of model.transfers) {
      const r = data.route(t.cardSlug, t.programSlug)
      expect(r, t.id).toBeDefined()
      if (!r) continue
      const tier = !hasRatio(t) ? 'unconfirmed' : t.confidence === 'official' && !t.stale ? 'confirmed' : 'reported'
      expect(r.tier, t.id).toBe(tier)
      if (tier === 'unconfirmed') {
        expect(r.ratio).toBeNull()
        expect(r.caps).toBeNull()
        continue
      }
      expect(r.ratio, t.id).toEqual([t.ratioPoints, t.ratioMiles])
      expect(data.capTerms(r.caps), t.id).toEqual(t.capTerms)
      expect(r.change?.effective ?? null).toBe(t.upcoming?.effective ?? null)
    }
    const pairs = new Set(model.transfers.map((t) => `${t.cardSlug}>${t.programSlug}`))
    expect(clientData.routes.reduce((n, r) => n + r.cards.length, 0)).toBe(pairs.size)
  })

  it('gives each allowance one amount per card and date', () => {
    for (const card of clientData.cards) {
      for (const when of ['today', ...changeDates(data, [card.slug])]) {
        const seen = new Map<string, number>()
        for (const route of data.routesForCard(card.slug)) {
          for (const a of allowancesFor(route, card.slug, termsAt(data, route, when).caps)) {
            if (seen.has(a.id)) expect(seen.get(a.id), `${card.slug} ${a.id} ${when}`).toBe(a.amount)
            seen.set(a.id, a.amount)
          }
        }
      }
    }
  })

  it('agrees with an independent reference calculation for one lakh points on every real route', () => {
    let compared = 0
    for (const t of model.transfers) {
      if (!hasRatio(t)) continue
      const r = data.route(t.cardSlug, t.programSlug)
      if (!r?.ratio || 100_000 % stepOf(r.ratio, r.min) !== 0) continue
      expect(transfer(data, t.cardSlug, t.programSlug, 100_000).miles, t.id).toBe(referenceMiles(t, 100_000))
      compared++
    }
    expect(compared).toBeGreaterThan(300)
  })
})

describe('the engine on real routes', () => {
  it('Atlas to Aeroplan: one lakh EDGE Miles move only 30,000 a year', () => {
    const r = transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100_000)
    expect(r).toMatchObject({ pointsUsed: 30_000, miles: 60_000, tier: 'confirmed' })
    const later = transfer(data, 'axis-atlas', 'air-canada-aeroplan', 100_000, '2027-01-01')
    expect(later).toMatchObject({ pointsUsed: 30_000, miles: 15_000, changed: true })
  })

  it('Infinia draws on one monthly allowance across SmartBuy partners', () => {
    const r = transfer(data, 'hdfc-infinia', 'air-india-maharaja-club', 200_000)
    expect(r.pointsUsed).toBe(150_000)
    expect(r.allowances[0].allowance).toMatchObject({ period: 'month', amount: 150_000 })
  })
})

describe('the example wallet', () => {
  it('uses real cards and reads sensibly', () => {
    for (const slug of EXAMPLE_WALLET) expect(data.card(slug)).toBeDefined()
    const ins = walletInsights(data, EXAMPLE_WALLET.map((card) => ({ card })), { today: clientData.checkedOn })
    const read = readWallet(data, ins)
    expect(read.headline).not.toMatch(/\d/)
    expect(read.headline.length).toBeGreaterThan(10)
    expect(ins.programmes.reached).toBeGreaterThan(20)
    expect(ins.changes.some((c) => c.card === 'axis-atlas')).toBe(true)
    for (const s of nextInWallet(ins.gaps)) expect(data.card(s.card)?.availability).not.toBe('closed')
  })

  it('never starts a generated sentence with "oneworld" or capitalises it, for any wallet of one or two cards', () => {
    const slugs = clientData.cards.map((c) => c.slug)
    const wallets = [...slugs.map((a) => [a]), ...slugs.flatMap((a, i) => slugs.slice(i + 1, i + 6).map((b) => [a, b]))]
    for (const w of wallets) {
      const ins = walletInsights(data, w.map((card) => ({ card })), { today: clientData.checkedOn })
      const read = readWallet(data, ins)
      for (const line of [read.headline, read.gap, ...read.gap.split('; ')]) {
        expect(line, w.join('+')).not.toMatch(/Oneworld|^oneworld/)
      }
    }
  })
})

describe('no evidence in the client bundle', () => {
  it('contains no source URL, tracker name, quote or research detail', () => {
    const text = readFileSync(path.join(process.cwd(), 'src', 'data', 'guide', 'client.json'), 'utf8')
    const tokens = evidenceTokens()
    expect(tokens.length).toBeGreaterThan(200)
    const leaks = tokens.filter((t) => text.includes(t))
    expect(leaks).toEqual([])
    expect(text).not.toMatch(/https?:\/\//)
    for (const key of ['source', 'quote', 'details', 'conditions', 'notes', 'summary', 'corroborating', 'dispute', 'url']) {
      expect(text, key).not.toMatch(new RegExp(`"${key}[a-z_]*"\\s*:`, 'i'))
    }
  })
})
