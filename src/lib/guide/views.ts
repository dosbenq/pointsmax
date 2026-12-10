// Page-level views over the engine: what a card list, a card page or a
// programme page shows. Pure; every number still comes from calc/.

import { termsAt, type DataIndex, type Ratio, type Route, type Tier, type When } from './calc'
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

/** Routes that show no number on this date: unconfirmed, or unclear after an announced change. */
export function unnumberedRoutes(index: DataIndex, card: string, when: When = 'today'): Route[] {
  return index.routesForCard(card).filter((r) => termsAt(index, r, when).status !== 'ok')
}
