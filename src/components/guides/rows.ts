// The live tables of the guides, from the engine only (rates, caps, tiers,
// dates). Nothing here knows what a mile is worth or what a seat costs. Pure
// and tested (guides.test.ts): the same functions render a guide's default
// state on the server and re-rank it in the browser.

import {
  allowancesFor, allowancesForCard, perPoint, reachCount, reachTarget, termsAt, transfer,
  type Allowance, type ClientCard, type DataIndex, type Need, type Ratio, type Route, type Tier, type When,
} from '@/lib/guide/calc'

/** Cards that stand for "every other card of the bank": listed in tables, never named first. */
export function isCatchAll(slug: string): boolean {
  return slug.endsWith('-other-eligible-cards')
}

// ---------------------------------------------------------------------------
// Reach a programme: every route, ranked by the points a target takes
// ---------------------------------------------------------------------------

export interface ReachRow {
  need: Need
  route: Route
  /** Every card on this route (same terms), a named card first. */
  cards: string[]
}

/** Every route into the programme for the target, one row per route (cards with the same terms together), in the engine's order. */
export function reachRows(index: DataIndex, programme: string, target: number, when: When): ReachRow[] {
  const rows: ReachRow[] = []
  const byRoute = new Map<string, ReachRow>()
  for (const n of reachTarget(index, programme, target, when)) {
    if (!n.route) continue
    const row = byRoute.get(n.route.id)
    if (row) {
      row.cards.push(n.card)
      continue
    }
    const fresh = { need: n, route: n.route, cards: [n.card] }
    byRoute.set(n.route.id, fresh)
    rows.push(fresh)
  }
  for (const r of rows) r.cards.sort((a, b) => Number(isCatchAll(a)) - Number(isCatchAll(b)))
  return rows.filter((r) => !(r.cards.length === 1 && isCatchAll(r.cards[0])))
}

// ---------------------------------------------------------------------------
// A bank's family of cards, side by side
// ---------------------------------------------------------------------------

export interface FamilyRow {
  card: ClientCard
  /** Programmes the card reaches (an announced change that leaves a partner unstated does not remove it). */
  programmes: number
  /** 'A' when the card's partners come in groups and the comparison is on Group A airlines. */
  group: 'A' | null
  /** The best airline rate (on Group A when grouped) and its programme. */
  best: { ratio: Ratio; programme: string; tier: Tier } | null
  /** The yearly or monthly allowance the best airline rate draws on. */
  bestAllowance: Allowance | null
  /** Airline units a full allowance becomes at the best airline rate. */
  fullYear: number | null
}

/** One row per card on one date: reach, best airline rate, the allowance it draws on and what a full one yields. Sorted by `fullYear`, then reach. */
export function familyRows(index: DataIndex, cards: string[], when: When): FamilyRow[] {
  const rows = cards.flatMap((slug): FamilyRow[] => {
    const card = index.card(slug)
    if (!card) return []
    const air = index.routesForCard(slug).filter((r) => r.kind === 'airline' && termsAt(index, r, when).status === 'ok')
    // Cards with partner groups compare on Group A, where the long-haul airlines are, the same set on every card of the bank.
    const grouped = air.some((r) => r.group === 'A')
    const pool = (grouped ? air.filter((r) => r.group === 'A') : air)
      .sort((a, b) => perPoint(termsAt(index, b, when).ratio!) - perPoint(termsAt(index, a, when).ratio!) || Number(a.tier !== 'confirmed') - Number(b.tier !== 'confirmed'))
    const top = pool[0]
    const onTop = top ? allowancesFor(top, slug, termsAt(index, top, when).caps).find((a) => a.counts === 'card_points') ?? null : null
    return [{
      card,
      programmes: reachCount(index, slug, when).programmes,
      group: grouped ? 'A' : null,
      best: top ? { ratio: termsAt(index, top, when).ratio!, programme: top.programme, tier: top.tier } : null,
      bestAllowance: onTop,
      fullYear: top && onTop ? transfer(index, slug, top.programme, onTop.amount, when).miles : null,
    }]
  })
  return rows.sort((a, b) => (b.fullYear ?? -1) - (a.fullYear ?? -1) || b.programmes - a.programmes)
}

// ---------------------------------------------------------------------------
// Caps, card by card
// ---------------------------------------------------------------------------

export type CapKind = 'no-max' | 'monthly' | 'two-groups' | 'programme-limit' | 'per-transfer' | 'single'

export interface CapProfile {
  card: ClientCard
  /** Yearly and monthly allowances on the card's confirmed or reported routes, with the partners on each and what a full one yields at its best airline rate. */
  allowances: { allowance: Allowance; programmes: string[]; fullMiles: number | null; bestProgramme: string | null }[]
  /** Routes with a number whose bank states no maximum. */
  noMax: number
  /** Routes with a number and no cap stated. */
  noneStated: number
  /** Routes with a per-transfer limit. */
  perTransfer: number
  routes: number
  kinds: CapKind[]
}

/** How a card's transfers are limited. */
export function capProfile(index: DataIndex, slug: string, when: When = 'today'): CapProfile | null {
  const card = index.card(slug)
  if (!card) return null
  const routes = index.routesForCard(slug).filter((r) => termsAt(index, r, when).status === 'ok')
  const list = allowancesForCard(index, slug, when).map((x) => {
    let best: { programme: string; ratio: Ratio } | null = null
    for (const p of x.programmes) {
      const route = index.route(slug, p)
      const t = route ? termsAt(index, route, when) : null
      if (!t?.ratio || route?.kind !== 'airline') continue
      if (!best || perPoint(t.ratio) > perPoint(best.ratio)) best = { programme: p, ratio: t.ratio }
    }
    const fullMiles = best && x.allowance.counts === 'card_points' ? transfer(index, slug, best.programme, x.allowance.amount, when).miles : null
    return { allowance: x.allowance, programmes: x.programmes, fullMiles, bestProgramme: best?.programme ?? null }
  })
  const capsOf = (r: Route) => termsAt(index, r, when).caps
  const noMax = routes.filter((r) => capsOf(r)?.length === 0).length
  const noneStated = routes.filter((r) => capsOf(r) === null).length
  const perTransfer = routes.filter((r) => capsOf(r)?.some((c) => c.period === 'transaction')).length
  const kinds: CapKind[] = []
  if (routes.length && noMax === routes.length) kinds.push('no-max')
  if (list.some((a) => a.allowance.period === 'month')) kinds.push('monthly')
  if (new Set(list.map((a) => a.allowance.group).filter(Boolean)).size > 1) kinds.push('two-groups')
  if (list.some((a) => a.allowance.counts === 'programme_units')) kinds.push('programme-limit')
  if (perTransfer > 0) kinds.push('per-transfer')
  if (kinds.length === 0 && list.length === 1) kinds.push('single')
  return { card, allowances: list, noMax, noneStated, perTransfer, routes: routes.length, kinds }
}
