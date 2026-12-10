// The wallet: several cards (with optional balances) seen together. Reach per
// programme within every cap, the facts the wallet page shows (stat tiles,
// charts, "changing soon"), gap finding for suggestions, and goals.

import type { DataIndex } from './data'
import { daysBetween, perPoint } from './format'
import { pointsNeeded } from './reverse'
import { addToLedger, allowancesForCard, termsAt, transfer } from './transfer'
import type { Allowance, ClientCard, ClientNotice, ClientProgramme, Ledger, ProgrammeKind, Ratio, Tier, TransferResult, When } from './types'

export interface Holding {
  card: string
  /** Points on the card. Null or undefined: not entered (reach is still shown, without totals). */
  balance?: number | null
}

const TIER_RANK: Record<Tier, number> = { confirmed: 0, reported: 1, unconfirmed: 2 }

/** Keeps known cards once each, in the order given. */
export function cleanHoldings(index: DataIndex, holdings: Holding[]): Holding[] {
  const seen = new Set<string>()
  return holdings.filter((h) => {
    if (!index.card(h.card) || seen.has(h.card)) return false
    seen.add(h.card)
    return true
  })
}

const hasBalance = (h: Holding) => typeof h.balance === 'number' && Number.isFinite(h.balance) && h.balance > 0

// ---------------------------------------------------------------------------
// Reach per programme
// ---------------------------------------------------------------------------

export interface CardRoute {
  card: string
  tier: Tier
  /** Null for unconfirmed routes and after an unclear notice. */
  ratio: Ratio | null
  status: 'ok' | 'unconfirmed' | 'unclear'
  changed: boolean
}

export interface Contribution {
  card: string
  points: number
  miles: number
  result: TransferResult
}

export interface ProgrammeReach {
  programme: ClientProgramme
  /** Every wallet card with a route here, best rate first (confirmed first at equal rates). */
  routes: CardRoute[]
  /** The best computable route, or null when every route is unconfirmed or unclear. */
  best: CardRoute | null
  /** The tier of the best computable route; "unconfirmed" when there is none. */
  tier: Tier
  /** With balances: what all the cards together get here, within every cap. Null without balances. */
  miles: number | null
  /** Which card sends what, best rate first. Empty without balances. */
  contributions: Contribution[]
}

function rankRoutes(a: CardRoute, b: CardRoute, order: Map<string, number>): number {
  const ar = a.ratio ? perPoint(a.ratio) : -1
  const br = b.ratio ? perPoint(b.ratio) : -1
  return br - ar || TIER_RANK[a.tier] - TIER_RANK[b.tier] || (order.get(a.card) ?? 0) - (order.get(b.card) ?? 0)
}

/**
 * Every programme the wallet reaches. With balances, each programme's figure
 * assumes all the points go there: cards send in rate order, each within its
 * own allowances (left over after `ledger`), and allowances that span cards
 * (a programme's own yearly limit) are shared. Programmes are independent of
 * each other; to split points between programmes use allocateWallet().
 */
export function walletReach(index: DataIndex, holdings: Holding[], when: When = 'today', ledger: Ledger = {}): ProgrammeReach[] {
  const hs = cleanHoldings(index, holdings)
  const order = new Map(hs.map((h, i) => [h.card, i]))
  const withBalances = hs.some(hasBalance)
  const byProgramme = new Map<string, CardRoute[]>()
  for (const h of hs) {
    for (const route of index.routesForCard(h.card)) {
      const t = termsAt(index, route, when)
      const list = byProgramme.get(route.programme) ?? []
      list.push({ card: h.card, tier: route.tier, ratio: t.ratio, status: t.status, changed: t.changed })
      byProgramme.set(route.programme, list)
    }
  }
  const out: ProgrammeReach[] = []
  for (const programme of index.programmes) {
    const routes = byProgramme.get(programme.slug)
    if (!routes) continue
    routes.sort((a, b) => rankRoutes(a, b, order))
    const best = routes.find((r) => r.status === 'ok') ?? null
    let miles: number | null = null
    const contributions: Contribution[] = []
    if (withBalances) {
      miles = 0
      let current = ledger
      for (const r of routes) {
        if (r.status !== 'ok') continue
        const balance = hs.find((h) => h.card === r.card)?.balance ?? 0
        if (!(balance > 0)) continue
        const result = transfer(index, r.card, programme.slug, balance, when, { ledger: current })
        current = addToLedger(current, result.allowances)
        miles += result.miles
        contributions.push({ card: r.card, points: result.pointsUsed, miles: result.miles, result })
      }
    }
    out.push({ programme, routes, best, tier: best?.tier ?? 'unconfirmed', miles, contributions })
  }
  return out
}

// ---------------------------------------------------------------------------
// Several transfers across the wallet, in one period
// ---------------------------------------------------------------------------

export interface WalletSend {
  card: string
  programme: string
  points: number
}

/**
 * The reader's own plan: sends applied in order, each limited by what is left
 * of the card's balance (when entered) and of every allowance it shares.
 */
export function allocateWallet(index: DataIndex, holdings: Holding[], sends: WalletSend[], when: When = 'today', ledger: Ledger = {}): { results: TransferResult[]; ledger: Ledger; balances: Record<string, number | null> } {
  const balances: Record<string, number | null> = Object.fromEntries(cleanHoldings(index, holdings).map((h) => [h.card, hasBalance(h) ? Math.floor(h.balance as number) : null]))
  let current = ledger
  const results = sends.map((s) => {
    const left = balances[s.card]
    const asked = left === null || left === undefined ? s.points : Math.min(s.points, left)
    const r = transfer(index, s.card, s.programme, asked, when, { ledger: current })
    current = addToLedger(current, r.allowances)
    if (typeof left === 'number') balances[s.card] = left - r.pointsUsed
    return { ...r, asked: Math.max(0, Math.floor(s.points)) }
  })
  return { results, ledger: current, balances }
}

// ---------------------------------------------------------------------------
// Insights: the facts behind the wallet's tiles, charts and sentence
// ---------------------------------------------------------------------------

export type AllianceName = 'Star Alliance' | 'oneworld' | 'SkyTeam' | 'Unaligned'
export const ALLIANCES: AllianceName[] = ['Star Alliance', 'oneworld', 'SkyTeam', 'Unaligned']

export function allianceOf(p: ClientProgramme): AllianceName | null {
  if (p.kind !== 'airline') return null
  return p.alliance === 'Star Alliance' || p.alliance === 'oneworld' || p.alliance === 'SkyTeam' ? p.alliance : 'Unaligned'
}

export interface AllianceCoverage {
  alliance: AllianceName
  /** Airline programmes of this alliance the wallet reaches with a number (confirmed or reported). */
  reached: number
  /** Of these, reached at a confirmed rate. */
  confirmed: number
  /** Airline programmes of this alliance in the data. */
  total: number
  programmes: string[]
}

export interface ChangeSoon {
  card: string
  notice: ClientNotice
  daysUntil: number
}

export interface WalletInsights {
  cards: ClientCard[]
  /** Programmes reached with a number (any computable route), by kind, and the totals in the data. */
  programmes: { reached: number; airlines: number; hotels: number; /** Reached, but an announced change leaves them without a stated rate on this date (not counted in `reached`; never lost reach). */ unstated: number; total: number; totalAirlines: number; totalHotels: number }
  reach: ProgrammeReach[]
  alliances: AllianceCoverage[]
  /** Banks by number of cards, most first (ties in data order). */
  banks: { bank: string; name: string; cards: string[] }[]
  /** The bank with the most cards, when one leads (two cards or more, no tie); otherwise null. */
  signatureBank: { bank: string; name: string; cards: number } | null
  /** The card that reaches the most programmes with a number. */
  workhorse: { card: string; programmes: number } | null
  /** The best confirmed rate anywhere in the wallet (airlines first; hotels when no airline route). */
  strongestRoute: { card: string; programme: string; ratio: Ratio; kind: ProgrammeKind } | null
  /** The allowance that lets the fewest programme units through in a year, at its best partner's rate. */
  tightestCap: { card: string; allowance: Allowance; programmes: string[]; yearlyUnits: number } | null
  /** Points entered, per card, and their sum (different currencies: a count, not a value). */
  balances: { card: string; points: number }[]
  totalPoints: number | null
  /** Announced changes for wallet cards still ahead of `today`, soonest first. */
  changes: ChangeSoon[]
  gaps: Gap[]
  /**
   * What the totals are counted over, for honest captions ("4 of 5 cards
   * have a published cap", "21 of 26 routes confirmed by the bank").
   */
  coverage: { cards: number; cardsWithRoutes: number; cardsWithCap: number; routes: number; confirmed: number; reported: number; unconfirmed: number }
}

export type Gap =
  /**
   * An alliance the wallet does not reach ("none") or reaches thinly ("thin":
   * under THIN_SHARE of its programmes). `reached` and `total` are the evidence for the wording.
   */
  | { kind: 'alliance'; alliance: Exclude<AllianceName, 'Unaligned'>; level: 'none' | 'thin'; reached: number; total: number; fillers: Filler[] }
  /** A programme the wallet cannot reach with a number, or reaches only at a poor rate. */
  | { kind: 'programme'; programme: string; reason: 'unreached' | 'poor-rate'; current: Ratio | null; fillers: Filler[] }
  /** The tightest cap, and cards with no stated maximum that reach the same programmes. */
  | { kind: 'cap'; card: string; allowance: Allowance; fillers: Filler[] }

export interface Filler {
  card: string
  /** Programmes it adds (alliance and cap gaps) or the programme it fills. */
  programmes: string[]
  /** Its rate to the programme, for programme gaps. */
  ratio: Ratio | null
  tier: Tier
}

/** A poor airline rate: under one mile for every two points. */
export const POOR_RATE = 0.5
/** An alliance is a gap when the wallet reaches under this share of its programmes. */
export const THIN_SHARE = 1 / 3

export interface InsightOptions {
  when?: When
  /** ISO date for "changing soon" countdowns. Pass the data's checkedOn when prerendering, the real date after hydration. */
  today: string
  ledger?: Ledger
}

/** Everything the wallet page says about a set of cards, computed from the data alone. */
export function walletInsights(index: DataIndex, holdings: Holding[], options: InsightOptions): WalletInsights {
  const when = options.when ?? 'today'
  const hs = cleanHoldings(index, holdings)
  const cards = hs.map((h) => index.card(h.card) as ClientCard)
  const reach = walletReach(index, hs, when, options.ledger)
  const numeric = reach.filter((r) => r.best)
  const totalAirlines = index.programmes.filter((p) => p.kind === 'airline').length

  const alliances: AllianceCoverage[] = ALLIANCES.map((alliance) => {
    const all = index.programmes.filter((p) => allianceOf(p) === alliance)
    const hit = numeric.filter((r) => allianceOf(r.programme) === alliance)
    return { alliance, reached: hit.length, confirmed: hit.filter((r) => r.tier === 'confirmed').length, total: all.length, programmes: hit.map((r) => r.programme.slug) }
  })

  const bankOrder = new Map(index.banks.map((b, i) => [b.slug, i]))
  const bankMap = new Map<string, string[]>()
  for (const c of cards) bankMap.set(c.bank, [...(bankMap.get(c.bank) ?? []), c.slug])
  const banks = [...bankMap.entries()]
    .map(([bank, list]) => ({ bank, name: index.bank(bank)?.name ?? bank, cards: list }))
    .sort((a, b) => b.cards.length - a.cards.length || (bankOrder.get(a.bank) ?? 0) - (bankOrder.get(b.bank) ?? 0))
  const lead = banks[0]
  const signatureBank = lead && lead.cards.length >= 2 && (banks[1]?.cards.length ?? 0) < lead.cards.length
    ? { bank: lead.bank, name: lead.name, cards: lead.cards.length }
    : null

  let workhorse: WalletInsights['workhorse'] = null
  for (const c of cards) {
    const n = numeric.filter((r) => r.routes.some((x) => x.card === c.slug && x.status === 'ok')).length
    if (n > 0 && (!workhorse || n > workhorse.programmes)) workhorse = { card: c.slug, programmes: n }
  }

  let strongestRoute: WalletInsights['strongestRoute'] = null
  for (const kind of ['airline', 'hotel'] as const) {
    for (const r of numeric) {
      if (r.programme.kind !== kind) continue
      for (const x of r.routes) {
        if (x.status !== 'ok' || x.tier !== 'confirmed' || !x.ratio) continue
        if (!strongestRoute || perPoint(x.ratio) > perPoint(strongestRoute.ratio)) strongestRoute = { card: x.card, programme: r.programme.slug, ratio: x.ratio, kind }
      }
    }
    if (strongestRoute) break
  }

  let tightestCap: WalletInsights['tightestCap'] = null
  for (const c of cards) {
    for (const entry of allowancesForCard(index, c.slug, when)) {
      const rates = entry.programmes.flatMap((p) => {
        const route = index.route(c.slug, p)
        const t = route ? termsAt(index, route, when) : null
        return t?.ratio ? [perPoint(t.ratio)] : []
      })
      if (rates.length === 0) continue
      const a = entry.allowance
      const perYear = a.amount * (a.period === 'month' ? 12 : 1)
      const yearlyUnits = Math.floor(a.counts === 'card_points' ? perYear * Math.max(...rates) : perYear)
      if (!tightestCap || yearlyUnits < tightestCap.yearlyUnits) tightestCap = { card: c.slug, allowance: a, programmes: entry.programmes, yearlyUnits }
    }
  }

  const balances = hs.filter(hasBalance).map((h) => ({ card: h.card, points: Math.floor(h.balance as number) }))
  const changes: ChangeSoon[] = cards
    .flatMap((c) => index.notices(c.slug).map((notice) => ({ card: c.slug, notice, daysUntil: daysBetween(options.today, notice.effective) })))
    .filter((x) => x.daysUntil > 0)
    .sort((a, b) => a.daysUntil - b.daysUntil || a.card.localeCompare(b.card))

  const insights: WalletInsights = {
    cards,
    programmes: {
      reached: numeric.length,
      airlines: numeric.filter((r) => r.programme.kind === 'airline').length,
      hotels: numeric.filter((r) => r.programme.kind === 'hotel').length,
      unstated: reach.filter((r) => !r.best && r.routes.some((x) => x.status === 'unclear')).length,
      total: index.programmes.length,
      totalAirlines,
      totalHotels: index.programmes.length - totalAirlines,
    },
    reach,
    alliances,
    banks,
    signatureBank,
    workhorse,
    strongestRoute,
    tightestCap,
    balances,
    totalPoints: balances.length ? balances.reduce((s, b) => s + b.points, 0) : null,
    changes,
    gaps: [],
    coverage: (() => {
      const routes = cards.flatMap((c) => index.routesForCard(c.slug).map((r) => ({ c: c.slug, r })))
      return {
        cards: cards.length,
        cardsWithRoutes: new Set(routes.map((x) => x.c)).size,
        cardsWithCap: new Set(routes.filter((x) => x.r.caps && x.r.caps.length > 0).map((x) => x.c)).size,
        routes: routes.length,
        confirmed: routes.filter((x) => x.r.tier === 'confirmed').length,
        reported: routes.filter((x) => x.r.tier === 'reported').length,
        unconfirmed: routes.filter((x) => x.r.tier === 'unconfirmed').length,
      }
    })(),
  }
  insights.gaps = findGaps(index, insights, when)
  return insights
}

// ---------------------------------------------------------------------------
// Gaps and the cards that would fill them
// ---------------------------------------------------------------------------

/** Cards a suggestion may name: not in the wallet and not closed to new applicants. */
function candidates(index: DataIndex, wallet: Set<string>): ClientCard[] {
  return index.cards.filter((c) => !wallet.has(c.slug) && c.availability !== 'closed')
}

/** A card's computable routes, by programme. */
function computable(index: DataIndex, card: string, when: When): Map<string, { ratio: Ratio; tier: Tier }> {
  const map = new Map<string, { ratio: Ratio; tier: Tier }>()
  for (const route of index.routesForCard(card)) {
    const t = termsAt(index, route, when)
    if (t.ratio) map.set(route.programme, { ratio: t.ratio, tier: route.tier })
  }
  return map
}

function hasNoMaximum(index: DataIndex, card: string, programme: string): boolean {
  const route = index.route(card, programme)
  return Boolean(route && route.caps && route.caps.length === 0)
}

/**
 * What the wallet lacks, most useful first, each with up to three cards from
 * the data that would fill it (confirmed routes before reported):
 * - alliances with no airline programme in reach;
 * - well-served programmes (reached by many cards in the data) the wallet
 *   cannot reach, or reaches only below POOR_RATE when another card does at least twice as well;
 * - the tightest cap, with cards that reach the same programmes with no stated maximum.
 */
export function findGaps(index: DataIndex, insights: Pick<WalletInsights, 'cards' | 'reach' | 'alliances' | 'tightestCap'>, when: When = 'today'): Gap[] {
  const wallet = new Set(insights.cards.map((c) => c.slug))
  if (wallet.size === 0) return []
  const pool = candidates(index, wallet).map((c) => ({ card: c, routes: computable(index, c.slug, when) }))
  const order = new Map(index.cards.map((c, i) => [c.slug, i]))
  const gaps: Gap[] = []

  const allianceGaps = insights.alliances
    .filter((cov) => cov.alliance !== 'Unaligned' && cov.total > 0 && cov.reached / cov.total < THIN_SHARE)
    .sort((a, b) => a.reached / a.total - b.reached / b.total)
  for (const cov of allianceGaps) {
    if (cov.alliance === 'Unaligned') continue
    const mine = new Set(cov.programmes)
    const members = index.programmes.filter((p) => allianceOf(p) === cov.alliance && !mine.has(p.slug)).map((p) => p.slug)
    const fillers = pool
      .map(({ card, routes }) => {
        const adds = members.filter((m) => routes.has(m))
        const confirmed = adds.filter((m) => routes.get(m)?.tier === 'confirmed').length
        return { card: card.slug, programmes: adds, ratio: null, tier: (confirmed > 0 ? 'confirmed' : 'reported') as Tier, confirmed }
      })
      .filter((f) => f.programmes.length > 0)
      .sort((a, b) => b.confirmed - a.confirmed || b.programmes.length - a.programmes.length || (order.get(a.card) ?? 0) - (order.get(b.card) ?? 0))
      .slice(0, 3)
      .map((f): Filler => ({ card: f.card, programmes: f.programmes, ratio: f.ratio, tier: f.tier }))
    if (fillers.length) gaps.push({ kind: 'alliance', alliance: cov.alliance, level: cov.reached === 0 ? 'none' : 'thin', reached: cov.reached, total: cov.total, fillers })
  }

  // Programmes that many cards reach are the ones people look for.
  const popularity = new Map(index.programmes.map((p) => [p.slug, index.routesForProgramme(p.slug).filter((r) => r.tier !== 'unconfirmed').reduce((n, r) => n + r.cards.length, 0)]))
  const reached = new Map(insights.reach.filter((r) => r.best).map((r) => [r.programme.slug, r]))
  const programmeGaps: Gap[] = []
  for (const p of [...index.programmes].sort((a, b) => (popularity.get(b.slug) ?? 0) - (popularity.get(a.slug) ?? 0))) {
    const mine = reached.get(p.slug)
    const current = mine?.best?.ratio ?? null
    const fillers = pool
      .flatMap(({ card, routes }) => {
        const r = routes.get(p.slug)
        return r ? [{ card: card.slug, programmes: [p.slug], ratio: r.ratio, tier: r.tier }] : []
      })
      .filter((f) => !current || perPoint(f.ratio) >= 2 * perPoint(current))
      .sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || perPoint(b.ratio) - perPoint(a.ratio) || (order.get(a.card) ?? 0) - (order.get(b.card) ?? 0))
      .slice(0, 3)
    if (fillers.length === 0) continue
    if (!mine) programmeGaps.push({ kind: 'programme', programme: p.slug, reason: 'unreached', current: null, fillers })
    else if (p.kind === 'airline' && current && perPoint(current) < POOR_RATE) programmeGaps.push({ kind: 'programme', programme: p.slug, reason: 'poor-rate', current, fillers })
  }
  gaps.push(...programmeGaps.slice(0, 5))

  const tight = insights.tightestCap
  if (tight) {
    const fillers = pool
      .map(({ card }) => ({ card: card.slug, programmes: tight.programmes.filter((p) => hasNoMaximum(index, card.slug, p)), ratio: null, tier: 'confirmed' as Tier }))
      .filter((f) => f.programmes.length > 0)
      .sort((a, b) => b.programmes.length - a.programmes.length || (order.get(a.card) ?? 0) - (order.get(b.card) ?? 0))
      .slice(0, 3)
    if (fillers.length) gaps.push({ kind: 'cap', card: tight.card, allowance: tight.allowance, fillers })
  }
  return gaps
}

export interface Suggestion {
  kind: 'alliance' | 'programme' | 'cap'
  card: string
  gap: Gap
}

/**
 * "Next in the wallet": up to three suggestions, one per kind where possible
 * (fills an alliance, fills a programme, lifts a cap), never the same card
 * twice. About reach, not advice to apply.
 */
export function nextInWallet(gaps: Gap[], limit = 3): Suggestion[] {
  const out: Suggestion[] = []
  const used = new Set<string>()
  const pick = (g: Gap) => {
    const f = g.fillers.find((x) => !used.has(x.card))
    if (!f || out.length >= limit) return false
    used.add(f.card)
    out.push({ kind: g.kind, card: f.card, gap: g })
    return true
  }
  for (const kind of ['alliance', 'programme', 'cap'] as const) {
    for (const g of gaps.filter((x) => x.kind === kind)) if (pick(g)) break
  }
  for (const g of gaps) {
    if (out.length >= limit) break
    if (!out.some((s) => s.gap === g)) pick(g)
  }
  return out
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

export interface Goal {
  programme: string
  target: number
}

export interface GoalPlan {
  goal: Goal
  status: 'ok' | 'no-route'
  /** Programme units the plan gets this period, within caps and balances. */
  miles: number
  /** 0..1. Null when no balance is entered for any card that reaches the programme. */
  progress: number | null
  /** Which card sends what, best rate first. */
  plan: Contribution[]
  shortfall: number
  /** What stops it: balances run out, or a cap does this period. */
  limitedBy: 'balance' | 'cap' | null
  /** Periods the best card's caps need for the whole target on its own (from reverse()). */
  periodsAlone: { card: string; periods: number; period: 'year' | 'month' | null } | null
}

export interface GoalResult extends GoalPlan {
  /** The same goal after the wallet's next announced change, when one affects it. */
  afterChange: (GoalPlan & { date: string }) | null
}

function planGoal(index: DataIndex, hs: Holding[], goal: Goal, when: When, ledger: Ledger, balances: Map<string, number | null>): { plan: GoalPlan; ledger: Ledger } {
  const order = new Map(hs.map((h, i) => [h.card, i]))
  const routes: CardRoute[] = hs.flatMap((h) => {
    const route = index.route(h.card, goal.programme)
    if (!route) return []
    const t = termsAt(index, route, when)
    return t.status === 'ok' && t.ratio ? [{ card: h.card, tier: route.tier, ratio: t.ratio, status: 'ok' as const, changed: t.changed }] : []
  }).sort((a, b) => rankRoutes(a, b, order))
  const empty: GoalPlan = { goal, status: 'no-route', miles: 0, progress: null, plan: [], shortfall: goal.target, limitedBy: null, periodsAlone: null }
  if (routes.length === 0) return { plan: empty, ledger }

  const anyBalance = routes.some((r) => typeof balances.get(r.card) === 'number')
  const alone = pointsNeeded(index, routes[0].card, goal.programme, goal.target, when, ledger)
  let current = ledger
  let miles = 0
  let limitedBy: GoalPlan['limitedBy'] = null
  const plan: Contribution[] = []
  for (const r of routes) {
    const remaining = goal.target - miles
    if (remaining <= 0) break
    const need = pointsNeeded(index, r.card, goal.programme, remaining, when, current).pointsNeeded
    const balance = balances.get(r.card)
    if (anyBalance && typeof balance !== 'number') continue
    const ask = typeof balance === 'number' ? Math.min(need, balance) : need
    if (ask <= 0) {
      limitedBy = 'balance'
      continue
    }
    const result = transfer(index, r.card, goal.programme, ask, when, { ledger: current })
    if (result.pointsUsed === 0) {
      limitedBy = result.limits.some((l) => l.kind === 'allowance') ? 'cap' : limitedBy ?? 'balance'
      continue
    }
    current = addToLedger(current, result.allowances)
    miles += result.miles
    if (typeof balance === 'number') balances.set(r.card, balance - result.pointsUsed)
    if (result.limits.some((l) => l.kind === 'allowance')) limitedBy = 'cap'
    else if (typeof balance === 'number' && ask < need) limitedBy = 'balance'
    plan.push({ card: r.card, points: result.pointsUsed, miles: result.miles, result })
    // Without balances one card is enough to show the points it takes; with them, keep filling.
    if (!anyBalance) break
  }
  const shortfall = Math.max(0, goal.target - miles)
  return {
    plan: {
      goal, status: 'ok', miles, progress: anyBalance ? Math.min(1, goal.target > 0 ? miles / goal.target : 1) : null, plan, shortfall,
      limitedBy: shortfall > 0 ? limitedBy : null,
      periodsAlone: alone.status === 'ok' ? { card: alone.card, periods: alone.periods, period: alone.period } : null,
    },
    ledger: current,
  }
}

/**
 * Goals in order, sharing the wallet's balances and allowances (a point sent
 * to the first goal is not there for the second). For each: progress this
 * period, the plan (which card sends what), what stops it, and the same goal
 * after the wallet's next announced change when that change affects it.
 */
export function planGoals(index: DataIndex, holdings: Holding[], goals: Goal[], when: When = 'today', ledger: Ledger = {}): GoalResult[] {
  const hs = cleanHoldings(index, holdings)
  const run = (w: When) => {
    const balances = new Map(hs.map((h) => [h.card, hasBalance(h) ? Math.floor(h.balance as number) : null]))
    let current = ledger
    return goals.map((g) => {
      const { plan, ledger: next } = planGoal(index, hs, g, w, current, balances)
      current = next
      return plan
    })
  }
  const now = run(when)
  const dates = [...new Set(hs.flatMap((h) => index.routesForCard(h.card)).flatMap((r) => (r.change ? [r.change.effective] : [])))]
    .filter((d) => when === 'today' || d > when)
    .sort()
  const next = dates[0]
  const later = next ? run(next) : null
  return now.map((p, i) => {
    const after = later?.[i]
    const affected = after && (after.miles !== p.miles || after.status !== p.status || after.plan.some((c) => c.result.changed))
    return { ...p, afterChange: affected && next ? { ...after, date: next } : null }
  })
}
