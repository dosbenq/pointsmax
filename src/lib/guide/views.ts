// Page-level views over the engine: what a card list, a card page or a
// programme page shows. Pure; every number still comes from calc/.

import { changeDates, termsAt, transfer, type DataIndex, type Ratio, type Route, type Tier, type TransferResult, type When } from './calc'
import { perPoint } from './calc/format'

const TIER_RANK: Record<Tier, number> = { confirmed: 0, reported: 1, unconfirmed: 2 }

/** Routes best first: computable before not, then units per point, confirmed before reported at the same rate. */
export function compareRoutes(index: DataIndex, when: When, nameOf: (r: Route) => string = (r) => r.programme) {
  return (a: Route, b: Route): number => {
    const ta = termsAt(index, a, when)
    const tb = termsAt(index, b, when)
    const ra = ta.ratio ? perPoint(ta.ratio) : -1
    const rb = tb.ratio ? perPoint(tb.ratio) : -1
    return Number(ra < 0) - Number(rb < 0) || rb - ra || TIER_RANK[a.tier] - TIER_RANK[b.tier] || nameOf(a).localeCompare(nameOf(b))
  }
}

export interface BestRate {
  ratio: Ratio
  tier: Tier
  programme: string
  kind: 'airline' | 'hotel'
}

/**
 * The best rate among routes: airlines first (a mile and a hotel point are
 * different things), confirmed before reported at the same rate. Reported
 * routes may lead only with a strictly better rate.
 */
export function bestRate(index: DataIndex, routes: Route[], when: When = 'today'): BestRate | null {
  for (const kind of ['airline', 'hotel'] as const) {
    const list = routes.filter((r) => r.kind === kind && termsAt(index, r, when).ratio).sort(compareRoutes(index, when))
    const top = list[0]
    const t = top ? termsAt(index, top, when) : null
    if (top && t?.ratio) return { ratio: t.ratio, tier: top.tier, programme: top.programme, kind }
  }
  return null
}

export interface CardSummary {
  slug: string
  programmes: number
  airlines: number
  hotels: number
  best: BestRate | null
  /** The first announced transfer change for the card, if any. */
  change: string | null
}

export function cardSummary(index: DataIndex, card: string): CardSummary {
  const routes = index.routesForCard(card)
  const progs = new Set(routes.map((r) => r.programme))
  return {
    slug: card,
    programmes: progs.size,
    airlines: new Set(routes.filter((r) => r.kind === 'airline').map((r) => r.programme)).size,
    hotels: new Set(routes.filter((r) => r.kind === 'hotel').map((r) => r.programme)).size,
    best: bestRate(index, routes),
    change: changeDates(index, [card])[0] ?? null,
  }
}

export interface ProgrammeSummary {
  slug: string
  cards: number
  banks: number
  best: (BestRate & { cards: string[] }) | null
}

export function programmeSummary(index: DataIndex, programme: string): ProgrammeSummary {
  const routes = index.routesForProgramme(programme)
  const best = bestRate(index, routes)
  const bestCards = best ? routes.filter((r) => r.tier === best.tier && r.ratio && r.ratio[0] === best.ratio[0] && r.ratio[1] === best.ratio[1]).flatMap((r) => r.cards) : []
  return {
    slug: programme,
    cards: new Set(routes.flatMap((r) => r.cards)).size,
    banks: new Set(routes.map((r) => r.bank)).size,
    best: best ? { ...best, cards: bestCards } : null,
  }
}

export interface LadderStep {
  /** What `points` become within the caps. */
  result: TransferResult
  kind: 'airline' | 'hotel'
  tier: Tier
  ratio: Ratio
  /** The programmes on this step, in name order. */
  programmes: string[]
}

/**
 * A card's partners grouped by what `points` become within each route's caps
 * (and the date's rates), best first. Routes share a step only when they give
 * the same figure at the same rate, tier and limiting allowance. Routes with
 * no number (unconfirmed, or unclear after a change) are left out; list them
 * separately with unnumberedRoutes().
 */
export function rateLadder(index: DataIndex, card: string, points: number, when: When = 'today'): LadderStep[] {
  const steps = new Map<string, LadderStep>()
  for (const route of index.routesForCard(card)) {
    const r = transfer(index, card, route.programme, points, when)
    if (r.status !== 'ok' || !r.ratio) continue
    const binding = r.limits.find((l) => l.kind === 'allowance')
    const key = `${route.kind}|${r.ratio.join(':')}|${route.tier}|${r.miles}|${binding && binding.kind === 'allowance' ? binding.allowanceId : '-'}`
    const step = steps.get(key) ?? { result: r, kind: route.kind, tier: route.tier, ratio: r.ratio, programmes: [] }
    step.programmes.push(route.programme)
    steps.set(key, step)
  }
  const name = (s: string) => index.programme(s)?.name.replace(/^the\s+/i, '') ?? s
  return [...steps.values()]
    .map((s) => ({ ...s, programmes: s.programmes.sort((a, b) => name(a).localeCompare(name(b))) }))
    .sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || (a.kind === b.kind ? 0 : a.kind === 'airline' ? -1 : 1) || b.result.miles - a.result.miles || perPoint(b.ratio) - perPoint(a.ratio))
}

/** Routes that show no number on this date: unconfirmed, or unclear after an announced change. */
export function unnumberedRoutes(index: DataIndex, card: string, when: When = 'today'): Route[] {
  return index.routesForCard(card).filter((r) => termsAt(index, r, when).status !== 'ok')
}
