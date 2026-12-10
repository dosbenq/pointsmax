// Small helpers the wallet page needs on top of the engine. Pure, tested
// (model.test.ts). They only select, order and group what the engine
// computed; every figure still comes from src/lib/guide/calc.

import { allowanceScope, allowanceText, formatNumber, perPoint, termsAt, transfer, walletReach, type Allowance, type ClientProgramme, type Contribution, type GoalResult, type Holding, type ProgrammeReach, type Ratio, type Tier, type When } from '@/lib/guide/calc'
import type { DataIndex } from '@/lib/guide/calc/data'
import { accentGroup, type AccentGroup } from '@/lib/guide/accents'

export const REACH_GROUPS: AccentGroup[] = ['Star Alliance', 'oneworld', 'SkyTeam', 'Unaligned', 'Hotels']

/** "1 programme", "21 programmes". */
export function programmesText(n: number): string {
  return `${formatNumber(n)} ${n === 1 ? 'programme' : 'programmes'}`
}

/** Programmes each card reaches with a number (confirmed or reported), for the picker and the contents list. */
export function cardReachCounts(index: DataIndex, when: When = 'today'): Map<string, number> {
  return new Map(index.cards.map((c) => [c.slug, walletReach(index, [{ card: c.slug }], when).filter((r) => r.best).length]))
}

const TIER_ORDER: Record<Tier, number> = { confirmed: 0, reported: 1, unconfirmed: 2 }

/**
 * Programmes in reach, best first: by miles that arrive when balances are
 * entered, otherwise by the best rate; confirmed before reported at equal
 * value; then by name. Rows with no computable route come last.
 */
export function rankReach(reach: ProgrammeReach[]): ProgrammeReach[] {
  const value = (r: ProgrammeReach) => (r.best?.ratio ? perPoint(r.best.ratio) : -1)
  return [...reach].sort((a, b) => {
    if (!a.best !== !b.best) return a.best ? -1 : 1
    const miles = (b.miles ?? 0) - (a.miles ?? 0)
    return miles || value(b) - value(a) || TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.programme.name.localeCompare(b.programme.name)
  })
}

export interface ReachGroup {
  group: AccentGroup
  /** Programmes reached with a number, best first. */
  reached: ProgrammeReach[]
  /** Programmes the wallet has a route to, but none it can put a number on (unconfirmed or unclear). */
  unconfirmed: ProgrammeReach[]
  /** Programmes of the group the wallet has no route to at all. */
  missing: ClientProgramme[]
  total: number
}

/** The 36 programmes by alliance (and hotels), each group best first, with what is out of reach. */
export function groupReach(index: DataIndex, reach: ProgrammeReach[]): ReachGroup[] {
  const ranked = rankReach(reach)
  return REACH_GROUPS.map((group) => {
    const all = index.programmes.filter((p) => accentGroup(p) === group)
    const mine = ranked.filter((r) => accentGroup(r.programme) === group)
    const has = new Set(mine.map((r) => r.programme.slug))
    return {
      group,
      reached: mine.filter((r) => r.best),
      unconfirmed: mine.filter((r) => !r.best),
      missing: all.filter((p) => !has.has(p.slug)),
      total: all.length,
    }
  })
}

/** Why a contribution was cut by a cap, in words ("30,000 EDGE Miles a year, shared by all Group A partners"), or null. */
export function capNote(index: DataIndex, c: Contribution): { allowance: Allowance; text: string; scope: string } | null {
  const limit = c.result.limits.find((l) => l.kind === 'allowance')
  if (!limit || limit.kind !== 'allowance') return null
  const state = c.result.allowances.find((s) => s.allowance.id === limit.allowanceId)
  if (!state) return null
  const pointsName = index.card(c.card)?.pointsName ?? 'points'
  return { allowance: state.allowance, text: allowanceText(state.allowance, pointsName), scope: allowanceScope(state.allowance) }
}

export interface ImpactRow {
  card: string
  programme: ClientProgramme
  before: { ratio: Ratio | null; miles: number | null }
  after: { ratio: Ratio | null; miles: number | null; status: 'ok' | 'unconfirmed' | 'unclear' }
  /** Miles lost (positive) or gained (negative) for the card's balance; null without a balance. */
  loss: number | null
}

/**
 * What an announced change on `date` does for one card of the wallet: each
 * of its routes that the change touches, today and after, as rates and (with
 * a balance) as the miles the card's own balance would get, within caps.
 * Biggest losses first, then the biggest rate drops.
 */
export function changeImpact(index: DataIndex, holding: Holding, date: string): ImpactRow[] {
  const balance = typeof holding.balance === 'number' && holding.balance > 0 ? holding.balance : null
  const rows: ImpactRow[] = []
  for (const route of index.routesForCard(holding.card)) {
    if (!route.change || route.change.effective !== date) continue
    const programme = index.programme(route.programme)
    if (!programme) continue
    const now = termsAt(index, route, 'today')
    const later = termsAt(index, route, date)
    if (!now.ratio) continue
    const milesNow = balance ? transfer(index, holding.card, route.programme, balance, 'today').miles : null
    const milesLater = balance && later.ratio ? transfer(index, holding.card, route.programme, balance, date).miles : balance ? 0 : null
    rows.push({
      card: holding.card,
      programme,
      before: { ratio: now.ratio, miles: milesNow },
      after: { ratio: later.ratio, miles: later.ratio ? milesLater : null, status: later.status },
      loss: milesNow !== null && milesLater !== null ? milesNow - milesLater : null,
    })
  }
  const drop = (r: ImpactRow) => (r.before.ratio ? perPoint(r.before.ratio) : 0) - (r.after.ratio ? perPoint(r.after.ratio) : 0)
  return rows.sort((a, b) => (b.loss ?? 0) - (a.loss ?? 0) || drop(b) - drop(a) || a.programme.name.localeCompare(b.programme.name))
}

export type GoalState =
  | { kind: 'no-route' }
  /** No balance entered for any card that reaches the programme: the plan shows the points it takes. */
  | { kind: 'plan-only'; fitsThisPeriod: boolean }
  | { kind: 'reached' }
  | { kind: 'short-balance'; shortfall: number }
  | { kind: 'short-cap'; shortfall: number }

/** The goal's situation in one word, from the engine's plan. */
export function goalState(g: GoalResult): GoalState {
  if (g.status === 'no-route') return { kind: 'no-route' }
  if (g.progress === null) return { kind: 'plan-only', fitsThisPeriod: !g.periodsAlone || g.periodsAlone.periods <= 1 }
  if (g.shortfall <= 0) return { kind: 'reached' }
  return g.limitedBy === 'cap' ? { kind: 'short-cap', shortfall: g.shortfall } : { kind: 'short-balance', shortfall: g.shortfall }
}

/** Progress as a whole percent, and what the next announced change does to the miles (positive: more). */
export function goalFigures(g: GoalResult): { percent: number | null; afterDelta: number | null } {
  return {
    percent: g.progress !== null ? Math.round(g.progress * 100) : null,
    afterDelta: g.afterChange && g.progress !== null ? g.afterChange.miles - g.miles : null,
  }
}

/** The programme that would receive the most, when balances are entered (for the "what they become" tile). */
/**
 * The programme the "What they become" tile leads with, by the same rule as
 * every headline figure (calc headlineRank): the alliance airline where the
 * most arrives, then any airline, then a hotel, so a regional airline at a
 * generous rate does not lead the wallet.
 */
export function topProgramme(reach: ProgrammeReach[]): ProgrammeReach | null {
  const moving = rankReach(reach).filter((r) => r.best && (r.miles ?? 0) > 0)
  const role = (r: ProgrammeReach) => (r.programme.kind === 'hotel' ? 2 : r.programme.alliance === 'Star Alliance' || r.programme.alliance === 'oneworld' || r.programme.alliance === 'SkyTeam' ? 0 : 1)
  const best = Math.min(...moving.map(role))
  return moving.find((r) => role(r) === best) ?? null
}
