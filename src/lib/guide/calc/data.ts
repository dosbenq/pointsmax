// Checks the client bundle and builds the lookups the engine and pages use.
// Pure: the bundle is passed in (see ../client-data.ts for the real one).

import type { CapTerm, ClientBank, ClientCard, ClientData, ClientNotice, ClientProgramme, Route } from './types'

export class ClientDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ClientDataError'
  }
}

function fail(message: string): never {
  throw new ClientDataError(`client.json: ${message}`)
}

const TIERS = new Set(['confirmed', 'reported', 'unconfirmed'])
const PERIODS = new Set(['year', 'month', 'transaction', 'transaction_or_year'])

function isRatio(v: unknown): v is [number, number] {
  return Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && (n as number) > 0)
}

/**
 * Validates the shape the engine relies on. Cheap enough to run once at load;
 * it throws on anything that would make a number wrong rather than missing.
 */
export function parseClientData(raw: unknown): ClientData {
  const d = raw as ClientData
  if (!d || typeof d !== 'object' || d.schema !== 1) fail('unknown schema')
  if (!Array.isArray(d.cards) || !Array.isArray(d.routes) || !Array.isArray(d.capTerms)) fail('missing lists')
  const cards = new Set(d.cards.map((c) => c.slug))
  const programmes = new Set(d.programmes.map((p) => p.slug))
  for (const t of d.capTerms) {
    if (!(Number.isInteger(t.amount) && t.amount > 0)) fail(`cap amount ${t.amount}`)
    if (!PERIODS.has(t.period)) fail(`cap period ${t.period}`)
  }
  const capOk = (caps: number[] | null) => caps === null || caps.every((i) => Number.isInteger(i) && i >= 0 && i < d.capTerms.length)
  const seen = new Set<string>()
  for (const r of d.routes) {
    if (!TIERS.has(r.tier)) fail(`${r.id}: tier ${r.tier}`)
    if ((r.tier === 'unconfirmed') !== (r.ratio === null)) fail(`${r.id}: a ratio exactly when the route is not unconfirmed`)
    if (r.ratio !== null && !isRatio(r.ratio)) fail(`${r.id}: bad ratio`)
    if (r.offer !== null && !isRatio(r.offer)) fail(`${r.id}: bad offer`)
    if (!programmes.has(r.programme)) fail(`${r.id}: unknown programme ${r.programme}`)
    if (!capOk(r.caps) || (r.change && !capOk(r.change.caps))) fail(`${r.id}: bad cap reference`)
    if (r.change?.ratio && !isRatio(r.change.ratio)) fail(`${r.id}: bad change ratio`)
    for (const c of r.cards) {
      if (!cards.has(c)) fail(`${r.id}: unknown card ${c}`)
      const key = `${c}>${r.programme}`
      if (seen.has(key)) fail(`two routes for ${key}`)
      seen.add(key)
    }
  }
  return d
}

export interface DataIndex {
  data: ClientData
  cards: ClientCard[]
  programmes: ClientProgramme[]
  banks: ClientBank[]
  card(slug: string): ClientCard | undefined
  programme(slug: string): ClientProgramme | undefined
  bank(slug: string): ClientBank | undefined
  /** The route from a card to a programme (there is at most one). */
  route(card: string, programme: string): Route | undefined
  /** Every route a card has, in data order. */
  routesForCard(card: string): Route[]
  /** Every route into a programme, with the cards on it. */
  routesForProgramme(programme: string): Route[]
  capTerms(indexes: number[] | null): CapTerm[] | null
  /** Announced changes for a card (rates, fees, pooling), soonest first. */
  notices(card: string): ClientNotice[]
}

/** Builds lookups over the bundle. Build it once (module scope) and share it. */
export function createIndex(data: ClientData): DataIndex {
  const cardMap = new Map(data.cards.map((c) => [c.slug, c]))
  const progMap = new Map(data.programmes.map((p) => [p.slug, p]))
  const bankMap = new Map(data.banks.map((b) => [b.slug, b]))
  const byCard = new Map<string, Route[]>()
  const byProg = new Map<string, Route[]>()
  const byPair = new Map<string, Route>()
  for (const r of data.routes) {
    byProg.set(r.programme, [...(byProg.get(r.programme) ?? []), r])
    for (const c of r.cards) {
      byCard.set(c, [...(byCard.get(c) ?? []), r])
      byPair.set(`${c}>${r.programme}`, r)
    }
  }
  return {
    data,
    cards: data.cards,
    programmes: data.programmes,
    banks: data.banks,
    card: (s) => cardMap.get(s),
    programme: (s) => progMap.get(s),
    bank: (s) => bankMap.get(s),
    route: (c, p) => byPair.get(`${c}>${p}`),
    routesForCard: (c) => byCard.get(c) ?? [],
    routesForProgramme: (p) => byProg.get(p) ?? [],
    capTerms: (ix) => (ix === null ? null : ix.map((i) => data.capTerms[i])),
    notices: (c) => data.notices.filter((n) => n.cards.includes(c)),
  }
}
