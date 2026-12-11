// A card's review in numbers: what it earns per Rs 100, the miles that becomes,
// what the bank says a point is worth, and a year at a given monthly spend.
// Pure; every transfer goes through transfer(), so limits, steps and minimums apply.
// Rupee values come only from the bank's own stated point values: we never
// put a rupee value on a mile.

import type { DataIndex } from './data'
import type { CardFacts, EarnRate, Milestone, PointValue } from './facts'
import { formatDate, formatLakh, formatNumber, ratioText } from './format'
import { addToLedger, allowancesFor, changeDates, termsAt, transfer } from './transfer'
import type { Allowance, ClientProgramme, Ledger, Ratio, Tier, When } from './types'
import { allianceOf, type AllianceName } from './wallet'

// ---------------------------------------------------------------------------
// Earning
// ---------------------------------------------------------------------------

/** Points per Rs 100 at a stated rate ("5 per Rs 150" -> 3.33), or null when the bank states no points rate. */
export function pointsPer100(rate: EarnRate | null | undefined): number | null {
  if (!rate || rate.points === null || rate.perRupees === null) return null
  return (rate.points / rate.perRupees) * 100
}

/** The base rate, when the facts let us use it: an earn block that is not unconfirmed, with points per rupee. */
export function baseRate(facts: CardFacts | null): EarnRate | null {
  if (!facts?.earn || facts.earn.tier === 'unconfirmed') return null
  return pointsPer100(facts.earn.base) === null ? null : facts.earn.base
}

/** "3.3": one decimal, a whole number without one. */
export function oneDecimal(n: number): string {
  const r = Math.round(n * 10) / 10
  return Number.isInteger(r) ? String(r) : r.toFixed(1)
}

/** "0.67": two significant decimals below 1, one above. */
export function perHundredText(n: number): string {
  if (n > 0 && n < 1) return String(Math.round(n * 100) / 100)
  return oneDecimal(n)
}

// ---------------------------------------------------------------------------
// Miles per Rs 100
// ---------------------------------------------------------------------------

export type ReviewGroup = AllianceName | 'Hotels'
export const REVIEW_GROUPS: ReviewGroup[] = ['Star Alliance', 'oneworld', 'SkyTeam', 'Unaligned', 'Hotels']

export function groupOf(p: ClientProgramme): ReviewGroup {
  return p.kind === 'hotel' ? 'Hotels' : (allianceOf(p) ?? 'Unaligned')
}

export interface ProgrammeRate {
  programme: ClientProgramme
  group: ReviewGroup
  /** Null for a card that earns the programme's own currency. */
  ratio: Ratio | null
  /** The route's tier, or the earn block's for a card that earns the programme's currency. */
  tier: Tier
  /** Miles (or hotel points) per Rs 100 of ordinary spend, before any limit. */
  perHundred: number
  /** True when the rate comes from an announced change. */
  changed: boolean
  direct: boolean
}

const tierRank = (t: Tier) => (t === 'confirmed' ? 0 : t === 'reported' ? 1 : 2)

/** Most per Rs 100 first; at the same figure a confirmed route before a reported one; then by name. */
export function byRate(a: ProgrammeRate, b: ProgrammeRate): number {
  return b.perHundred - a.perHundred || tierRank(a.tier) - tierRank(b.tier) || a.programme.name.localeCompare(b.programme.name)
}

/** The worse of two tiers. */
export function worseTier(a: Tier, b: Tier): Tier {
  return tierRank(a) >= tierRank(b) ? a : b
}

/**
 * Every programme the card's ordinary spend reaches with a figure, best first:
 * the base rate carried through each route's rate in force under `when`.
 * Unconfirmed routes, and routes an announced change leaves unclear, give none.
 */
export function programmeRates(index: DataIndex, facts: CardFacts | null, card: string, when: When = 'today'): ProgrammeRate[] {
  const rate = baseRate(facts)
  const per100 = pointsPer100(rate)
  if (per100 === null || !facts?.earn) return []
  const earnTier = facts.earn.tier
  const out: ProgrammeRate[] = []
  if (facts.direct) {
    const p = index.programme(facts.direct)
    if (p) out.push({ programme: p, group: groupOf(p), ratio: null, tier: earnTier, perHundred: per100, changed: false, direct: true })
  }
  for (const route of index.routesForCard(card)) {
    const t = termsAt(index, route, when)
    if (t.status !== 'ok' || !t.ratio) continue
    const p = index.programme(route.programme)
    if (!p) continue
    out.push({ programme: p, group: groupOf(p), ratio: t.ratio, tier: worseTier(route.tier, earnTier), perHundred: (per100 * t.ratio[1]) / t.ratio[0], changed: t.changed, direct: false })
  }
  return out.sort(byRate)
}

export interface MilesPer100 {
  /** Best alliance airline (Star Alliance, oneworld, SkyTeam); another airline only when there is none. */
  airline: ProgrammeRate | null
  /** Best hotel programme. */
  hotel: ProgrammeRate | null
  /** Best in each group that has a figure, in REVIEW_GROUPS order. */
  groups: ProgrammeRate[]
}

export function milesPer100(index: DataIndex, facts: CardFacts | null, card: string, when: When = 'today'): MilesPer100 {
  const rates = programmeRates(index, facts, card, when)
  const groups = REVIEW_GROUPS.flatMap((g) => rates.filter((r) => r.group === g).slice(0, 1))
  // Miles are read in the alliances' programmes first, so every card is compared in like units;
  // an airline outside the alliances only when the card reaches none of them.
  const alliance = rates.find((r) => r.group === 'Star Alliance' || r.group === 'oneworld' || r.group === 'SkyTeam')
  return { airline: alliance ?? rates.find((r) => r.programme.kind === 'airline') ?? null, hotel: rates.find((r) => r.programme.kind === 'hotel') ?? null, groups }
}

// ---------------------------------------------------------------------------
// The bank's own point values
// ---------------------------------------------------------------------------

export interface ValueBack extends PointValue {
  /** Percentage of spend back at this value, on the base rate: 3.33 for 1 point per Rs 30 at Rs 1 a point. */
  percent: number
}

/** "3.3% back as SmartBuy flights, by the bank's own value": only from values the bank states. */
export function bankValues(facts: CardFacts | null): ValueBack[] {
  const per100 = pointsPer100(baseRate(facts))
  if (per100 === null || !facts?.earn) return []
  return facts.earn.values
    // Points per Rs 100 times rupees per point is rupees back per Rs 100: a percentage.
    .map((v) => ({ ...v, percent: per100 * v.rupeesPerPoint }))
    .sort((a, b) => b.percent - a.percent)
}

// ---------------------------------------------------------------------------
// A year at a monthly spend
// ---------------------------------------------------------------------------

/** The example monthly spend the yearly picture starts with (labelled as an example on the page). */
export const EXAMPLE_MONTHLY_SPEND = 1_00_000

export interface MilestoneReached {
  milestone: Milestone
  /** Times it is reached in the year (1 for a yearly one, up to 4 or 12). 0 when not reached. */
  times: number
  /** Points it adds in the year (bonusPoints x times), 0 when it gives no points or is not reached. */
  points: number
  /** Not counted: a welcome or other one-off benefit, or a rule we do not model. */
  counted: boolean
}

export interface YearRow {
  rate: ProgrammeRate
  /** Card points that move in the year. */
  pointsUsed: number
  /** Miles or hotel points that arrive. */
  miles: number
  /** The yearly or monthly allowance that cut it short, if one did. */
  limitedBy: Allowance | null
}

export interface YearPicture {
  monthly: number
  annual: number
  /** Points at the base rate in the year. */
  basePoints: number
  milestones: MilestoneReached[]
  bonusPoints: number
  totalPoints: number
  /** The best programme in each group, by what arrives in the year within every limit. */
  rows: YearRow[]
  fee: FeeAtSpend | null
}

export interface FeeAtSpend {
  annual: number
  waiverSpend: number | null
  waived: boolean
  tier: Tier
}

/** Each milestone, and how often a monthly spend reaches it in a year (spend spread evenly over the year). */
export function milestonesAt(facts: CardFacts | null, monthly: number): MilestoneReached[] {
  return (facts?.milestones ?? []).map((m) => {
    const counted = m.period === 'year' || m.period === 'quarter' || m.period === 'month'
    let times = 0
    if (counted && m.spend !== null) {
      if (m.period === 'year') times = monthly * 12 >= m.spend ? 1 : 0
      if (m.period === 'quarter') times = monthly * 3 >= m.spend ? 4 : 0
      if (m.period === 'month') times = monthly >= m.spend ? 12 : 0
    }
    return { milestone: m, times, points: (m.bonusPoints ?? 0) * times, counted }
  })
}

/** The annual fee and whether `annual` spend waives it, when the fee is known. */
export function feeAt(facts: CardFacts | null, annual: number): FeeAtSpend | null {
  const f = facts?.fees
  if (!f || f.tier === 'unconfirmed' || !f.annual) return null
  const w = f.waiver?.spend ?? null
  return { annual: f.annual.amount, waiverSpend: w, waived: f.annual.amount === 0 || (w !== null && annual >= w), tier: f.waiver && w !== null ? worseTier(f.tier, f.waiver.tier) : f.tier }
}

/**
 * A year of transfers to one programme, `points` earned evenly over twelve
 * months: a monthly allowance is applied month by month (what one month cannot
 * move waits for the next), a yearly one across the year.
 */
export function yearOfTransfers(index: DataIndex, card: string, rate: ProgrammeRate, points: number, when: When = 'today'): YearRow {
  if (rate.direct) return { rate, pointsUsed: points, miles: points, limitedBy: null }
  const route = index.route(card, rate.programme.slug)
  const terms = route ? termsAt(index, route, when) : null
  const allowances = route && terms ? allowancesFor(route, card, terms.caps) : []
  const monthly = allowances.some((a) => a.period === 'month')
  const limitOf = (r: ReturnType<typeof transfer>) => {
    const hit = r.limits.find((l) => l.kind === 'allowance')
    return hit && hit.kind === 'allowance' ? r.allowances.find((s) => s.allowance.id === hit.allowanceId)?.allowance ?? null : null
  }
  if (!monthly) {
    const r = transfer(index, card, rate.programme.slug, points, when)
    return { rate, pointsUsed: r.pointsUsed, miles: r.miles, limitedBy: limitOf(r) }
  }
  let ledger: Ledger = {}
  let waiting = 0
  let used = 0
  let miles = 0
  let limitedBy: Allowance | null = null
  const perMonth = Math.floor(points / 12)
  for (let m = 0; m < 12; m++) {
    waiting += perMonth + (m === 11 ? points - perMonth * 12 : 0)
    const r = transfer(index, card, rate.programme.slug, waiting, when, { ledger })
    waiting -= r.pointsUsed
    used += r.pointsUsed
    miles += r.miles
    limitedBy = limitedBy ?? (m === 11 && waiting > 0 ? limitOf(r) : null)
    // Yearly use carries over; a monthly allowance starts again next month.
    ledger = addToLedger(ledger, r.allowances.filter((s) => s.allowance.period === 'year'))
  }
  return { rate, pointsUsed: used, miles, limitedBy }
}

/** Points at the base rate for a year's spend: whole blocks of the bank's "per Rs" amount, month by month. */
export function basePointsFor(rate: EarnRate, monthly: number): number {
  if (rate.points === null || rate.perRupees === null) return 0
  return Math.floor(monthly / rate.perRupees) * rate.points * 12
}

/** The yearly picture for a monthly spend. Null when the base rate is not known. */
export function yearPicture(index: DataIndex, facts: CardFacts | null, card: string, monthly: number, when: When = 'today'): YearPicture | null {
  const rate = baseRate(facts)
  if (!rate) return null
  const m = Math.max(0, Math.floor(Number.isFinite(monthly) ? monthly : 0))
  const basePoints = basePointsFor(rate, m)
  const milestones = milestonesAt(facts, m)
  const bonusPoints = milestones.reduce((n, x) => n + x.points, 0)
  const totalPoints = basePoints + bonusPoints
  const rows: YearRow[] = []
  const all = programmeRates(index, facts, card, when).map((r) => yearOfTransfers(index, card, r, totalPoints, when))
  for (const g of REVIEW_GROUPS) {
    const best = all.filter((r) => r.rate.group === g).sort((a, b) => b.miles - a.miles || byRate(a.rate, b.rate))[0]
    if (best) rows.push(best)
  }
  return { monthly: m, annual: m * 12, basePoints, milestones, bonusPoints, totalPoints, rows, fee: feeAt(facts, m * 12) }
}

// ---------------------------------------------------------------------------
// "Good for" and "Watch out for"
// ---------------------------------------------------------------------------

export interface Statement {
  text: string
  tier: Tier
}

/** Below this many miles per Rs 100, a route is not called a strength. */
export const GOOD_PER_HUNDRED = 1
/** A spend-based waiver at or below this is called a strength. */
export const GOOD_WAIVER = 10_00_000
/** A foreign-currency markup at or below this (per cent) is called a strength. */
export const GOOD_FOREX = 2

function rupees(n: number): string {
  return n >= 1_00_000 ? `Rs ${formatLakh(n)}` : `Rs ${formatNumber(n)}`
}

/**
 * At most four plain statements, each true by construction from the data:
 * the best airline route (when it gives at least one mile per Rs 100), the best
 * hotel route, all three alliances, an easy fee waiver, a low markup and
 * unlimited domestic lounges.
 */
export function goodFor(index: DataIndex, facts: CardFacts | null, card: string): Statement[] {
  const out: Statement[] = []
  const { airline, hotel, groups } = milesPer100(index, facts, card)
  if (airline && airline.perHundred >= GOOD_PER_HUNDRED) {
    const who = airline.group === 'Unaligned' ? airline.programme.name : `${airline.group} miles: ${airline.programme.name}`
    out.push({ text: airline.direct ? `Earns ${airline.programme.name} miles directly` : `${who} at ${ratioText(airline.ratio!)}`, tier: airline.tier })
  }
  if (hotel && hotel.perHundred >= GOOD_PER_HUNDRED) {
    out.push({ text: hotel.direct ? `Earns ${hotel.programme.name} points directly` : `Hotel points: ${hotel.programme.name} at ${ratioText(hotel.ratio!)}`, tier: hotel.tier })
  }
  const alliances = groups.filter((g) => g.group === 'Star Alliance' || g.group === 'oneworld' || g.group === 'SkyTeam')
  if (alliances.length === 3) out.push({ text: 'Reaches all three airline alliances', tier: alliances.reduce<Tier>((t, g) => worseTier(t, g.tier), 'confirmed') })
  const fees = facts?.fees
  if (fees && fees.tier !== 'unconfirmed' && fees.annual) {
    if (fees.annual.amount === 0) out.push({ text: 'No annual fee', tier: fees.tier })
    else if (fees.waiver?.spend != null && fees.waiver.spend <= GOOD_WAIVER) out.push({ text: `Fee waived at ${rupees(fees.waiver.spend)} a year`, tier: worseTier(fees.tier, fees.waiver.tier) })
  }
  const perks = facts?.perks
  if (perks && perks.tier !== 'unconfirmed') {
    if (perks.forexMarkup !== null && perks.forexMarkup <= GOOD_FOREX) out.push({ text: `Foreign spends: ${perks.forexMarkup}% markup`, tier: perks.tier })
    if (perks.loungeDomestic && /^unlimited\b/i.test(perks.loungeDomestic)) out.push({ text: 'Unlimited domestic lounge visits', tier: perks.tier })
  }
  return out.slice(0, 4)
}

/** The monthly spend a "heavy spender" puts on a card, for the limit check here and in the rating. */
export const HEAVY_MONTHLY_SPEND = 3_00_000

/**
 * One line, the most important that applies: an announced cut in transfer
 * rates, closed to new applicants, new applications paused, a cut in earning, a fee
 * rise, a condition for keeping the card, a yearly limit that stops a heavy
 * spender, or no transfer partner the bank confirms.
 */
export function watchOut(index: DataIndex, facts: CardFacts | null, card: string): Statement | null {
  const c = index.card(card)
  if (!c) return null
  const dates = changeDates(index, [card])
  if (dates.length) {
    const now = milesPer100(index, facts, card).airline
    const later = milesPer100(index, facts, card, dates[dates.length - 1]).airline
    if (now && later && later.perHundred < now.perHundred) {
      return { text: `Transfer rates fall from ${formatDate(dates[0])}: the best airline rate becomes ${later.programme.name} at ${ratioText(later.ratio!)}.`, tier: later.tier }
    }
  }
  if (c.availability === 'closed') return { text: 'Closed to new applicants.', tier: c.availabilityTier }
  const paused = facts?.cautions.find((x) => x.kind === 'paused')
  if (paused) return { text: paused.text, tier: paused.tier }
  const earnChange = facts?.cautions.find((x) => x.kind === 'earn-change')
  if (earnChange) return { text: earnChange.text, tier: earnChange.tier }
  const fee = index.notices(card).find((n) => n.kind === 'fee')
  if (fee) return { text: `From ${formatDate(fee.effective)}: ${fee.text.charAt(0).toLowerCase()}${fee.text.slice(1)}`, tier: 'confirmed' }
  const keep = facts?.cautions.find((x) => x.kind === 'keep')
  if (keep) return { text: keep.text, tier: keep.tier }
  const picture = yearPicture(index, facts, card, HEAVY_MONTHLY_SPEND)
  const top = picture?.rows.filter((r) => r.rate.programme.kind === 'airline').sort((a, b) => b.miles - a.miles)[0]
  if (top?.limitedBy) {
    const a = top.limitedBy
    const who = a.group ? `Group ${a.group} partners` : a.counts === 'programme_units' ? top.rate.programme.name : 'transfers'
    return { text: `A limit of ${formatNumber(a.amount)} ${a.counts === 'programme_units' ? a.unit : c.pointsName} ${a.period === 'month' ? 'a month' : 'a year'} on ${who} stops a heavy spender moving every point.`, tier: top.rate.tier }
  }
  const rates = programmeRates(index, facts, card)
  if (rates.length && rates.every((r) => r.tier !== 'confirmed')) return { text: 'The bank publishes none of its transfer rates; every route here is reported.', tier: 'confirmed' }
  return null
}
