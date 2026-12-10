// The ranked picks of the guides, chosen, labelled and given their one-line
// verdicts from the engine's facts only (rate, cap, tier, dates). Nothing here
// knows what a mile is worth or what a seat costs. Pure and tested: the same
// function renders the page's default state on the server and re-ranks it in
// the browser when the reader changes the target or the date.

import {
  allowancesFor, allowancesForCard, bankShortName, reachCount, reachPhrase, pointsNeeded, reachTarget, termsAt, transfer, maxDays,
  type Allowance, type ClientCard, type DataIndex, type Need, type Ratio, type Route, type Tier, type When,
} from '@/lib/guide/calc'
import { fractionWords } from './changes'
import { allowanceText, formatDate, perPoint, periodCount, ratioText, unitWord } from '@/lib/guide/calc/format'

/** Cards that stand for "every other card of the bank": listed in tables, never picked. */
export function isCatchAll(slug: string): boolean {
  return slug.endsWith('-other-eligible-cards')
}

export type JobId =
  | 'fewest' | 'tied' | 'no-max' | 'changes' | 'fastest' | 'bank-best' | 'bank-also'
  | 'most-miles' | 'biggest-allowance' | 'widest-reach' | 'best-rate' | 'rate'

export interface Job {
  id: JobId
  /** Set in caps in the band: "Fewest points", "Best from SBI Card". */
  label: string
}

// ---------------------------------------------------------------------------
// Reach a programme
// ---------------------------------------------------------------------------

export interface ReachPick {
  rank: number
  need: Need
  route: Route
  /** Every card on this route (same terms), the pick's card first. */
  cards: string[]
  job: Job
  verdict: string
}

export interface ReachOptions {
  /** Most picks. */
  max?: number
  /** Most picks from one bank. */
  perBank?: number
  /** The date the page is read on (build date on the server): decides "changes on" versus a past change. */
  asOf: string
}

/** Every route into the programme for the target, one row per route (cards with the same terms together), in the engine's order. */
export function reachRows(index: DataIndex, programme: string, target: number, when: When) {
  const needs = reachTarget(index, programme, target, when)
  const rows: { need: Need; route: Route; cards: string[] }[] = []
  const byRoute = new Map<string, { need: Need; route: Route; cards: string[] }>()
  for (const n of needs) {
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
  // A catch-all card never leads its row.
  for (const r of rows) r.cards.sort((a, b) => Number(isCatchAll(a)) - Number(isCatchAll(b)))
  return rows.filter((r) => !(r.cards.length === 1 && isCatchAll(r.cards[0])))
}

function changeAhead(route: Route, when: When, asOf: string): boolean {
  return when === 'today' && route.change !== null && route.change.effective > asOf
}

/**
 * The guide's picks for reaching `target` units in a programme: the engine's
 * ranking (fewest points, confirmed before reported, fewer periods), one pick
 * per route, at most `perBank` from one bank. Each pick gets a job that is
 * true of it (and of no earlier pick) and a verdict built from its terms.
 */
export function reachPicks(index: DataIndex, programme: string, target: number, when: When, options: ReachOptions): ReachPick[] {
  const { max = 5, perBank = 2, asOf } = options
  const rows = reachRows(index, programme, target, when).filter((r) => r.need.status === 'ok' && r.need.reachable)
  const chosen: typeof rows = []
  const perBankCount = new Map<string, number>()
  for (const r of rows) {
    if (chosen.length >= max) break
    const n = perBankCount.get(r.route.bank) ?? 0
    if (n >= perBank) continue
    perBankCount.set(r.route.bank, n + 1)
    chosen.push(r)
  }
  const fastest = Math.min(...chosen.map((r) => maxDays(r.route.time) ?? Number.POSITIVE_INFINITY))
  const used = new Set<JobId>()
  const banksSeen = new Set<string>()
  return chosen.map((r, i) => {
    const job = reachJob(index, r, i, { when, asOf, used, banksSeen, fastest })
    used.add(job.id)
    banksSeen.add(r.route.bank)
    return { rank: i + 1, ...r, job, verdict: reachVerdict(index, r.need, r.route, r.cards[0], { when, asOf, job: job.id }) }
  })
}

function bankWord(index: DataIndex, bank: string): string {
  return bankShortName(index.bank(bank)?.name ?? bank)
}

function reachJob(index: DataIndex, r: { need: Need; route: Route }, i: number, ctx: { when: When; asOf: string; used: Set<JobId>; banksSeen: Set<string>; fastest: number }): Job {
  const { need, route } = r
  if (i === 0 && need.best) return { id: 'fewest', label: 'Fewest points' }
  if (need.best) return { id: 'tied', label: 'As few points' }
  const terms = termsAt(index, route, ctx.when)
  if (!ctx.used.has('no-max') && terms.caps && terms.caps.length === 0) return { id: 'no-max', label: 'No maximum' }
  if (!ctx.used.has('changes') && changeAhead(route, ctx.when, ctx.asOf)) return { id: 'changes', label: `Rate changes ${formatDate(route.change!.effective)}` }
  const days = maxDays(route.time)
  if (!ctx.used.has('fastest') && days !== null && days <= 1 && days === ctx.fastest) return { id: 'fastest', label: 'Arrives within a day' }
  const bank = bankWord(index, route.bank)
  return ctx.banksSeen.has(route.bank) ? { id: 'bank-also', label: `Also from ${bank}` } : { id: 'bank-best', label: `Best from ${bank}` }
}

function lower(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1)
}

/** The one-line verdict for a route to a target, from its terms only. */
export function reachVerdict(index: DataIndex, need: Need, route: Route, card: string, ctx: { when: When; asOf: string; job: JobId }): string {
  const c = index.card(card)
  const p = index.programme(route.programme)
  const ratio = need.ratio ? ratioText(need.ratio) : ''
  const unit = p ? unitWord(p.kind) : 'miles'
  const bank = bankWord(index, route.bank)
  const terms = termsAt(index, route, ctx.when)
  const allowances = allowancesFor(route, card, terms.caps)
  const shared = allowances.find((a) => a.shared && a.counts === 'card_points')
  if (!need.fitsInOnePeriod && need.binding) {
    return `${ratio} is a strong rate, but the ${allowanceText(need.binding, c?.pointsName ?? 'points')} allowance spreads this target over ${periodCount(need.periods, need.binding.period, /calendar/i.test(need.binding.per ?? ''))}.`
  }
  if (changeAhead(route, ctx.when, ctx.asOf)) {
    const after = termsAt(index, route, route.change!.effective)
    if (!after.ratio) return `${ratio} until ${formatDate(route.change!.effective)}; ${bank}'s notice does not say what this partner gets after that.`
    const words = fractionWords(perPoint(after.ratio) / perPoint(need.ratio as Ratio))
    return `${ratio} until ${formatDate(route.change!.effective)}, then ${ratioText(after.ratio)}${words ? `: ${words} ${unit} per point` : ''}.`
  }
  if (ctx.job === 'fewest' && route.tier === 'confirmed') {
    return shared
      ? `The fewest points of any card, from an allowance of ${allowanceText(shared, c?.pointsName ?? 'points')} that other partners share.`
      : `The fewest points of any card${terms.caps && terms.caps.length === 0 ? ', with no maximum' : ''}.`
  }
  if (terms.caps && terms.caps.length === 0) {
    return route.time ? `${ratio} with no maximum; ${bank} allows ${lower(route.time)} for it to arrive.` : `${ratio} with no maximum on what you move.`
  }
  if (shared) {
    return shared.period === 'month'
      ? `${ratio}, within ${allowanceText(shared, c?.pointsName ?? 'points')} that resets every month.`
      : `${ratio}, from ${allowanceText(shared, c?.pointsName ?? 'points')} that other partners on the card draw on too.`
  }
  if (route.tier === 'reported') return `${ratio} as trackers report it; ${bank} does not publish this rate where we can read it.`
  if (allowances.length) return `${ratio}, within ${allowanceText(allowances[0], c?.pointsName ?? 'points')} for this partner.`
  return `${ratio}, and ${bank} states no cap for it.`
}

// ---------------------------------------------------------------------------
// A bank's family of cards
// ---------------------------------------------------------------------------

export interface FamilyRow {
  card: ClientCard
  /** Programmes the card reaches (an announced change that leaves a partner unstated does not remove it). */
  programmes: number
  /** Of those, programmes an announced change leaves without a stated rate on this date. */
  unstated: number
  /** Airline and hotel programmes with a number on this date. */
  airlines: number
  hotels: number
  /** 'A' when the card's partners come in groups and the comparison is on Group A airlines. */
  group: 'A' | null
  /** The best airline rate (on Group A when grouped) and its programme. */
  best: { ratio: Ratio; programme: string; tier: Tier } | null
  /** The card's yearly allowances on this date (card points), Group A first. */
  allowances: Allowance[]
  /** The yearly or monthly allowance the best airline rate draws on. */
  bestAllowance: Allowance | null
  /** Airline units a full allowance becomes at the best airline rate (the allowance that rate draws on). */
  fullYear: number | null
  /** What `points` become at the best airline rate, within the caps. */
  fromPoints: number
  change: string | null
}

export interface FamilyPick extends FamilyRow {
  rank: number
  job: Job
  verdict: string
}

/** One row per card: reach, best airline rate, allowances and what a year's allowance yields. */
export function familyRows(index: DataIndex, cards: string[], when: When, points: number): FamilyRow[] {
  return cards.flatMap((slug) => {
    const card = index.card(slug)
    if (!card) return []
    const routes = index.routesForCard(slug).filter((r) => termsAt(index, r, when).status === 'ok')
    const airAll = routes.filter((r) => r.kind === 'airline')
    // Cards with partner groups compare on Group A, where the long-haul airlines are, the same set on every card of the bank.
    const grouped = airAll.some((r) => r.group === 'A')
    const air = grouped ? airAll.filter((r) => r.group === 'A') : airAll
    air.sort((a, b) => perPoint(termsAt(index, b, when).ratio!) - perPoint(termsAt(index, a, when).ratio!) || Number(a.tier !== 'confirmed') - Number(b.tier !== 'confirmed'))
    const top = air[0]
    const allowances = allowancesForCard(index, slug, when).map((x) => x.allowance).filter((a) => a.counts === 'card_points')
      .sort((a, b) => (a.group ?? 'Z').localeCompare(b.group ?? 'Z'))
    const onTop = top ? allowancesFor(top, slug, termsAt(index, top, when).caps).find((a) => a.counts === 'card_points') ?? null : null
    const change = index.routesForCard(slug).map((r) => r.change?.effective).filter((d): d is string => Boolean(d)).sort()[0] ?? null
    const reach = reachCount(index, slug, when)
    return [{
      card,
      programmes: reach.programmes,
      unstated: reach.unstated,
      airlines: airAll.length,
      group: grouped ? 'A' : null,
      hotels: routes.filter((r) => r.kind === 'hotel').length,
      best: top ? { ratio: termsAt(index, top, when).ratio!, programme: top.programme, tier: top.tier } : null,
      allowances,
      bestAllowance: onTop,
      fullYear: top && onTop ? transfer(index, slug, top.programme, onTop.amount, when).miles : null,
      fromPoints: top ? transfer(index, slug, top.programme, points, when).miles : 0,
      change,
    }]
  })
}

/**
 * The family ranked by the airline miles one year's allowance can make at
 * the card's best airline rate (the cap and the rate together), then by
 * reach. Roles are true of the card and of no earlier pick.
 */
export function familyPicks(index: DataIndex, cards: string[], when: When, points: number, asOf: string): FamilyPick[] {
  const rows = familyRows(index, cards, when, points)
  rows.sort((a, b) => (b.fullYear ?? -1) - (a.fullYear ?? -1) || b.programmes - a.programmes)
  const reach = rows.map((r) => r.programmes)
  const maxReach = Math.max(...reach)
  const uniqueReach = reach.filter((n) => n === maxReach).length === 1
  const used = new Set<JobId>()
  return rows.map((r, i) => {
    const job = familyJob(r, i, { when, asOf, used, maxReach: uniqueReach ? maxReach : -1, rows })
    used.add(job.id)
    return { ...r, rank: i + 1, job, verdict: familyVerdict(index, r, { when, asOf, job: job.id }) }
  })
}

function familyJob(r: FamilyRow, i: number, ctx: { when: When; asOf: string; used: Set<JobId>; maxReach: number; rows: FamilyRow[] }): Job {
  if (i === 0 && r.fullYear !== null) return { id: 'most-miles', label: 'Most miles a year' }
  const rates = ctx.rows.map((x) => (x.best ? perPoint(x.best.ratio) : 0))
  const bestRate = Math.max(...rates)
  if (!ctx.used.has('best-rate') && r.best && perPoint(r.best.ratio) === bestRate && rates.filter((x) => x === bestRate).length === 1) return { id: 'best-rate', label: 'Best rate to airlines' }
  if (ctx.when === 'today' && r.change && r.change > ctx.asOf) return { id: 'changes', label: `Rates change ${formatDate(r.change)}` }
  if (!ctx.used.has('widest-reach') && r.programmes === ctx.maxReach) return { id: 'widest-reach', label: 'Widest reach' }
  const amounts = ctx.rows.map((x) => x.bestAllowance?.amount ?? -1)
  const most = Math.max(...amounts)
  if (!ctx.used.has('biggest-allowance') && r.bestAllowance && r.bestAllowance.amount === most && amounts.filter((x) => x === most).length === 1) return { id: 'biggest-allowance', label: 'Biggest allowance' }
  // Otherwise its place, which the verdict beside it explains (the rate is in the verdict, so the label does not repeat it).
  if (!r.best) return { id: 'rate', label: 'No airline rate' }
  const place = new Set(ctx.rows.map((x) => x.fullYear ?? -1).filter((v) => v > (r.fullYear ?? -1))).size + 1
  if (place === 1) return { id: 'rate', label: 'Also the most miles a year' }
  return { id: 'rate', label: `${PLACE[place] ?? 'Next'} most miles a year` }
}

const PLACE: Record<number, string> = { 2: 'Second', 3: 'Third', 4: 'Fourth', 5: 'Fifth', 6: 'Sixth', 7: 'Seventh', 8: 'Eighth' }

function familyVerdict(index: DataIndex, r: FamilyRow, ctx: { when: When; asOf: string; job: JobId }): string {
  const a = r.bestAllowance
  const unit = r.card.pointsName
  const rate = r.best ? ratioText(r.best.ratio) : null
  const airlines = r.group ? `Group ${r.group} airlines` : 'best airlines'
  if (!rate) return 'No airline transfer with a confirmed or reported rate on this date.'
  const capLine = a ? `${allowanceText(a, unit)}${a.group ? ` for Group ${a.group}` : ''}` : 'no stated cap'
  if (ctx.job === 'changes' && r.change) {
    const route = index.route(r.card.slug, r.best!.programme)
    const after = route?.change ? termsAt(index, route, route.change.effective).ratio : null
    return after ? `${rate} to its ${airlines} until ${formatDate(r.change)}, then ${ratioText(after)}, with ${capLine}.` : `${rate} to its ${airlines}, with a change announced for ${formatDate(r.change)}.`
  }
  if (ctx.job === 'most-miles') return `${rate} to its ${airlines} and ${capLine}: the most airline miles a year of any card here.`
  if (ctx.job === 'best-rate') return `${rate}, the best airline rate in the family, within ${capLine}.`
  if (ctx.job === 'widest-reach') return `Reaches ${reachPhrase(r)}, the most in the family, at ${rate} to its ${airlines}.`
  return `${rate} to its ${airlines}, within ${capLine}.`
}

// ---------------------------------------------------------------------------
// Caps, card by card
// ---------------------------------------------------------------------------

export type CapKind = 'no-max' | 'monthly' | 'two-groups' | 'programme-limit' | 'per-transfer' | 'single'

export interface CapProfile {
  card: ClientCard
  /** Yearly and monthly allowances on the card's confirmed or reported routes. */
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

/** How a card's transfers are limited: its allowances (with the partners on each), and what a full allowance yields at its best rate. */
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

/** The card that best shows each kind of limit, among `cards`: the one with the most partners on that kind. */
export function capExample(index: DataIndex, cards: string[], kind: CapKind): CapProfile | null {
  const profiles = cards.map((c) => capProfile(index, c)).filter((p): p is CapProfile => Boolean(p && p.kinds.includes(kind)))
  profiles.sort((a, b) => b.routes - a.routes)
  return profiles[0] ?? null
}

/** The points a target takes on a route, for tables (re-exported so pages stay free of engine calls). */
export function needFor(index: DataIndex, card: string, programme: string, target: number, when: When): Need {
  return pointsNeeded(index, card, programme, target, when)
}
