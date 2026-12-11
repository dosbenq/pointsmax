// Announced changes, read from the client bundle: the notices (rates, fees,
// pooling) and the dated rates on routes. Pure, so /changes, the change
// guides and their tests share one reading. A new notice or a new dated rate
// in the data shows up here with no new code. Every figure is the engine's
// (src/lib/guide/calc).

import {
  allowancesFor, allowanceText, formatDate, perPoint, ratioText, termsAt, transfer,
  type Allowance, type ClientNotice, type DataIndex, type Group, type Ratio, type Route, type Tier, type TransferResult,
} from '@/lib/guide/calc'

/** Partners of one card that share today's rate, the rate after the change, and a group. */
export interface ChangeBand {
  key: string
  group: Group | null
  before: Ratio
  /** Null: the notice covers the group but does not clearly name these partners, so no new rate. */
  after: Ratio | null
  /** after / before in units per point (0.25: a quarter as many). Null when `after` is null. */
  factor: number | null
  tier: Tier
  programmes: string[]
}

/** One group's yearly or monthly allowance (card points), before and after the change. */
export interface AllowanceShift {
  key: string
  group: Group | null
  before: Allowance | null
  after: Allowance | null
}

export interface CardChange {
  card: string
  effective: string
  bands: ChangeBand[]
  allowances: AllowanceShift[]
}

export type ChangeKind = ClientNotice['kind']

export interface ChangeEvent {
  /** Stable anchor: "axis-atlas-2027-01-01-transfer". */
  id: string
  effective: string
  kind: ChangeKind
  cards: string[]
  /** The bank's notice in plain words (no figures computed from it). */
  text: string
  /** The computed before and after, for a rate change on one card. */
  transfer: CardChange | null
}

const KIND_ORDER: Record<ChangeKind, number> = { transfer: 0, pooling: 1, fee: 2 }

function cardPointsAllowance(index: DataIndex, r: Route, card: string, when: string): Allowance | null {
  const t = termsAt(index, r, when)
  return t.status === 'ok' ? allowancesFor(r, card, t.caps).find((a) => a.counts === 'card_points') ?? null : null
}

/** The computed before and after of a card's rate change on one date. */
export function cardChange(index: DataIndex, card: string, effective: string): CardChange | null {
  const routes = index.routesForCard(card).filter((r) => r.change && r.change.effective === effective)
  if (routes.length === 0) return null
  const bands = new Map<string, ChangeBand>()
  for (const r of routes) {
    const before = termsAt(index, r, 'today').ratio
    if (!before) continue
    const after = termsAt(index, r, effective).ratio
    const key = `${r.group ?? '-'}|${before.join(':')}|${after ? after.join(':') : 'unclear'}|${r.tier}`
    const band = bands.get(key) ?? { key, group: r.group, before, after, factor: after ? perPoint(after) / perPoint(before) : null, tier: r.tier, programmes: [] }
    band.programmes.push(r.programme)
    bands.set(key, band)
  }
  const name = (s: string) => index.programme(s)?.name.replace(/^the\s+/i, '') ?? s
  const bandList = [...bands.values()]
    .map((b) => ({ ...b, programmes: b.programmes.sort((x, y) => name(x).localeCompare(name(y))) }))
    // Group A first, then the partners cut most, then the ones with no new rate.
    .sort((a, b) => (a.group ?? 'Z').localeCompare(b.group ?? 'Z') || (a.factor ?? 2) - (b.factor ?? 2) || perPoint(b.before) - perPoint(a.before))

  const allowances = [...new Set(routes.map((r) => r.group))]
    .map((group): AllowanceShift => {
      const inGroup = routes.filter((r) => r.group === group)
      return {
        key: `group:${group ?? '-'}`,
        group,
        before: inGroup.map((r) => cardPointsAllowance(index, r, card, 'today')).find(Boolean) ?? null,
        after: inGroup.map((r) => cardPointsAllowance(index, r, card, effective)).find(Boolean) ?? null,
      }
    })
    .sort((a, b) => (a.group ?? 'Z').localeCompare(b.group ?? 'Z'))
  return { card, effective, bands: bandList, allowances }
}

/** Every announced change, soonest first: rate changes with their computed before and after, then pooling and fees. */
export function announcedChanges(index: DataIndex): ChangeEvent[] {
  const events: ChangeEvent[] = []
  const seen = new Set<string>()
  for (const n of index.data.notices) {
    for (const card of n.kind === 'transfer' ? n.cards : [n.cards.join('+')]) {
      const cards = n.kind === 'transfer' ? [card] : n.cards
      const id = `${cards.join('-')}-${n.effective}-${n.kind}`
      if (seen.has(id)) continue
      seen.add(id)
      events.push({ id, effective: n.effective, kind: n.kind, cards, text: n.text, transfer: n.kind === 'transfer' ? cardChange(index, card, n.effective) : null })
    }
  }
  // Dated rates with no notice text still count as a change.
  for (const r of index.data.routes) {
    if (!r.change) continue
    for (const card of r.cards) {
      const id = `${card}-${r.change.effective}-transfer`
      if (seen.has(id)) continue
      seen.add(id)
      events.push({ id, effective: r.change.effective, kind: 'transfer', cards: [card], text: '', transfer: cardChange(index, card, r.change.effective) })
    }
  }
  const order = new Map(index.cards.map((c, i) => [c.slug, i]))
  return events.sort((a, b) => a.effective.localeCompare(b.effective) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (order.get(a.cards[0]) ?? 0) - (order.get(b.cards[0]) ?? 0))
}

/**
 * The reader's own changes first: events that touch a card in `held` (and are
 * not yet past), soonest first, then the rest in their order. Stable.
 */
export function heldFirst(events: ChangeEvent[], held: string[], today: string): ChangeEvent[] {
  const mine = (e: ChangeEvent) => e.effective >= today && e.cards.some((c) => held.includes(c))
  return [...events.filter(mine), ...events.filter((e) => !mine(e))]
}

/** "a quarter as many", "half as many", "three quarters as many". Null for no change or no number. */
export function fractionWords(factor: number | null): string | null {
  if (factor === null || factor === 1) return null
  const known: [number, string][] = [[1 / 4, 'a quarter as many'], [1 / 3, 'a third as many'], [1 / 2, 'half as many'], [2 / 3, 'two thirds as many'], [3 / 4, 'three quarters as many'], [2, 'twice as many']]
  for (const [v, w] of known) if (Math.abs(v - factor) < 1e-9) return w
  return `${Math.round(factor * 100)} per cent as many`
}

const KIND_WORDS: Record<ChangeKind, string> = { transfer: 'transfer rates', pooling: 'rules for combining points', fee: 'annual fee' }

/** "Axis Atlas transfer rates", "Axis Magnus for Burgundy annual fee". */
export function eventLabel(index: DataIndex, e: ChangeEvent): string {
  return `${e.cards.map((c) => index.card(c)?.name ?? c).join(' and ')} ${KIND_WORDS[e.kind]}`
}

/** One band's row in the before-and-after table: the rates, and what `points` become on its first partner on each side of the date. */
export interface BandRow {
  band: ChangeBand
  /** The partner the figures are worked out for (the band's first, by name). */
  programme: string
  today: TransferResult | null
  after: TransferResult | null
}

/** The before-and-after rows of a card's change, with `points` worked out within the limits on each date (null points: rates only). */
export function bandRows(index: DataIndex, change: CardChange, points: number | null): BandRow[] {
  return change.bands.map((band) => {
    const programme = band.programmes[0]
    return {
      band,
      programme,
      today: points ? transfer(index, change.card, programme, points, 'today') : null,
      after: points && band.after ? transfer(index, change.card, programme, points, change.effective) : null,
    }
  })
}

/** "Group A", "Group B" or "Partners". */
export function groupName(group: Group | null): string {
  return group ? `Group ${group}` : 'Partners'
}

/**
 * What the change does to each allowance, in one sentence each:
 * "Group A limit: 30,000 EDGE Miles a year, unchanged."
 * "Group A limit falls from 3,00,000 to 1,50,000 EDGE Reward Points a year."
 */
export function allowanceSentences(index: DataIndex, change: CardChange): string[] {
  const pointsName = index.card(change.card)?.pointsName ?? 'points'
  const when = formatDate(change.effective)
  return change.allowances.flatMap((s) => {
    const who = `${groupName(s.group)} limit`
    if (!s.before && !s.after) return []
    if (s.before && s.after) {
      const b = allowanceText(s.before, pointsName)
      const a = allowanceText(s.after, pointsName)
      if (b === a) return [`${who}: ${b}, unchanged.`]
      return [`${who} ${s.after.amount < s.before.amount ? 'falls' : 'rises'} from ${b} to ${a} on ${when}.`]
    }
    if (s.before) return [`${who}: ${allowanceText(s.before, pointsName)} today; the notice states none from ${when}.`]
    return [`${who}: none stated today; ${allowanceText(s.after!, pointsName)} from ${when}.`]
  })
}

/** "1 : 2 to 2 : 1". */
export function rateChangeText(band: ChangeBand): string {
  return band.after ? `${ratioText(band.before)} to ${ratioText(band.after)}` : `${ratioText(band.before)}, no new rate stated`
}
