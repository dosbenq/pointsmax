// The reverse calculation: a target in a programme -> the card points it takes,
// whether one period's allowance is enough, and if not, how many periods.

import type { DataIndex } from './data'
import { allowancesFor, milesFor, roomInPoints, stepOf, termsAt } from './transfer'
import type { Allowance, Ledger, Ratio, Route, Tier, When } from './types'

export interface Need {
  status: 'ok' | 'no-route' | 'unconfirmed' | 'unclear'
  card: string
  programme: string
  route: Route | null
  tier: Tier | null
  changed: boolean
  ratio: Ratio | null
  /** Programme units asked for. */
  target: number
  /** Card points to move: whole steps, at least the minimum. */
  pointsNeeded: number
  /** What those points become (at least the target, more when steps round up). */
  milesArriving: number
  /** False when no number of periods gets there (an allowance smaller than the minimum transfer). */
  reachable: boolean
  /** Periods needed: 1 when the first period's room is enough. */
  periods: number
  fitsInOnePeriod: boolean
  /** The period of the allowance that limits it, when one does. */
  period: 'year' | 'month' | null
  /** Most card points the first period still lets through (Infinity: no cap), and a full later period. */
  roomNow: number
  roomPerPeriod: number
  /** The allowance that sets the number of periods (the tightest one). */
  binding: Allowance | null
  /** Set on the top result(s) of reachTarget(). */
  best: boolean
}

function emptyNeed(card: string, programme: string, target: number, route: Route | null, status: Need['status'], changed = false): Need {
  return {
    status, card, programme, route, tier: route?.tier ?? null, changed, ratio: null, target, pointsNeeded: 0, milesArriving: 0,
    reachable: false, periods: 0, fitsInOnePeriod: false, period: null, roomNow: 0, roomPerPeriod: 0, binding: null, best: false,
  }
}

/**
 * The card points that get at least `target` units into the programme from
 * this card, and over how many periods its allowances spread that.
 * `ledger` holds what is already used this period (see allocate()).
 */
export function pointsNeeded(index: DataIndex, card: string, programme: string, target: number, when: When = 'today', ledger: Ledger = {}): Need {
  const goal = Math.max(0, Math.ceil(Number.isFinite(target) ? target : 0))
  const route = index.route(card, programme)
  if (!route) return emptyNeed(card, programme, goal, null, 'no-route')
  const terms = termsAt(index, route, when)
  if (terms.status !== 'ok' || !terms.ratio) return emptyNeed(card, programme, goal, route, terms.status, terms.changed)
  const ratio = terms.ratio
  const step = stepOf(ratio, route.min)
  const unitsPerStep = (step / ratio[0]) * ratio[1]

  let steps = Math.ceil(goal / unitsPerStep)
  const min = route.min
  if (goal > 0 && min) {
    if (min.points !== null) steps = Math.max(steps, Math.ceil(min.points / step))
    if (min.programmeUnits !== null) steps = Math.max(steps, Math.ceil(min.programmeUnits / unitsPerStep))
  }
  const points = steps * step
  const miles = milesFor(points, ratio)
  const minPoints = Math.max(min?.points ?? 0, min?.programmeUnits ? Math.ceil(min.programmeUnits / unitsPerStep) * step : 0)

  let roomNow = Number.POSITIVE_INFINITY
  let roomPerPeriod = Number.POSITIVE_INFINITY
  let binding: Allowance | null = null
  for (const a of allowancesFor(route, card, terms.caps)) {
    const now = roomInPoints(a, a.amount - (ledger[a.id] ?? 0), ratio, step)
    const full = roomInPoints(a, a.amount, ratio, step)
    if (full < roomPerPeriod || (full === roomPerPeriod && now < roomNow)) binding = a
    roomNow = Math.min(roomNow, now)
    roomPerPeriod = Math.min(roomPerPeriod, full)
  }

  let periods = 1
  let reachable = true
  if (points > roomNow) {
    // A period whose room is below the minimum moves nothing.
    const first = roomNow >= minPoints ? roomNow : 0
    if (roomPerPeriod < Math.max(minPoints, step)) {
      reachable = false
      periods = 0
    } else {
      periods = 1 + Math.ceil((points - first) / roomPerPeriod)
    }
  }
  return {
    status: 'ok', card, programme, route, tier: route.tier, changed: terms.changed, ratio, target: goal,
    pointsNeeded: points, milesArriving: miles, reachable, periods, fitsInOnePeriod: reachable && periods === 1,
    period: binding?.period ?? null, roomNow, roomPerPeriod, binding: points > roomNow ? binding : null, best: false,
  }
}

export interface ReachOptions {
  /** Only these cards (a wallet). Default: every card with a route. */
  cards?: string[]
  ledger?: Ledger
}

const TIER_RANK: Record<Tier, number> = { confirmed: 0, reported: 1, unconfirmed: 2 }

/**
 * Every card that reaches the programme, ranked: fewest points first, then
 * confirmed before reported at the same number, then fewer periods, then
 * card order in the data. Routes after an unclear notice, and unconfirmed
 * routes, follow with no numbers. The first result (and any tied with it at
 * the same tier) is marked `best`, so a reported route never wins over a
 * confirmed one at the same rate.
 */
export function reachTarget(index: DataIndex, programme: string, target: number, when: When = 'today', options: ReachOptions = {}): Need[] {
  const order = new Map(index.cards.map((c, i) => [c.slug, i]))
  const wanted = options.cards ? new Set(options.cards) : null
  const cards = index.routesForProgramme(programme).flatMap((r) => r.cards).filter((c) => !wanted || wanted.has(c))
  const needs = cards.map((c) => pointsNeeded(index, c, programme, target, when, options.ledger))
  const rank = (n: Need) => (n.status === 'ok' ? (n.reachable ? 0 : 1) : n.status === 'unclear' ? 2 : 3)
  needs.sort((a, b) =>
    rank(a) - rank(b)
    || (a.status === 'ok' && b.status === 'ok' ? a.pointsNeeded - b.pointsNeeded : 0)
    || TIER_RANK[a.tier ?? 'unconfirmed'] - TIER_RANK[b.tier ?? 'unconfirmed']
    || a.periods - b.periods
    || (order.get(a.card) ?? 0) - (order.get(b.card) ?? 0))
  const top = needs[0]
  if (top && top.status === 'ok' && top.reachable) {
    for (const n of needs) {
      if (n.status === 'ok' && n.reachable && n.pointsNeeded === top.pointsNeeded && n.tier === top.tier) n.best = true
    }
  }
  return needs
}
