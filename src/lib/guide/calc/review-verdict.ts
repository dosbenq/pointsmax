// A card's verdict in words: who it suits ("Our take"), why you would want it,
// what holds it back, and how to get the most from it. Each line is built by a
// rule from the facts and the engine's figures, or written per card in
// research/card-verdicts.json, where every figure is a token filled here and
// every claim names the fact it rests on (research/card_verdicts.py checks
// them, so a changed fact fails the data build instead of leaving a stale line).
// Pure: no data is imported; the index, the facts and the written content are passed in.

import type { DataIndex } from './data'
import type { CardFacts, EarnRate, Milestone } from './facts'
import { formatDate, formatLakh, formatNumber, numberWord, ratioText } from './format'
import {
  HEAVY_MONTHLY_SPEND, bankValues, baseRate, feeAt, milesPer100, oneDecimal, perHundredText, pointsPer100, programmeRates, yearPicture,
  type ProgrammeRate,
} from './review'
import { changeDates, termsAt } from './transfer'
import type { Ratio } from './types'

// ---------------------------------------------------------------------------
// Written content: the shape research/card_verdicts.py writes
// ---------------------------------------------------------------------------

/** One card's written lines, with tokens ({{fees.annual}}) still in them. */
export interface WrittenVerdict {
  bestFor?: string
  take?: string[]
  pros?: string[]
  cons?: string[]
  tips?: string[]
  /** Rule lines (by id) this card's writer replaced or found beside the point. */
  omit?: string[]
}

export interface WrittenVerdictFile {
  schema: 1
  cards: Record<string, WrittenVerdict>
}

export class VerdictError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'VerdictError'
  }
}

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

export const VERDICT_TOKEN = /\{\{([a-zA-Z0-9.\-]+)\}\}/g

function rupees(n: number): string {
  return n >= 1_00_000 ? `Rs ${formatLakh(n)}` : `Rs ${formatNumber(n)}`
}

/** "5 Reward Points per Rs 150", "up to 50 per Rs 150". */
export function earnRateText(r: EarnRate, pointsName?: string): string | null {
  if (r.points === null || r.perRupees === null) return null
  const name = pointsName && r.points === 1 && pointsName.endsWith('s') ? pointsName.slice(0, -1) : pointsName
  return `${r.upTo ? 'up to ' : ''}${formatNumber(r.points)}${name ? ` ${name}` : ''} per Rs ${formatNumber(r.perRupees)}`
}

/** Today's ratio of the card's route to a programme (or after its announced change). */
function routeRatio(index: DataIndex, card: string, programme: string, after: boolean): Ratio | null {
  const route = index.route(card, programme)
  if (!route) return null
  if (after) return route.change?.ratio ?? null
  const t = termsAt(index, route, 'today')
  return t.status === 'ok' ? t.ratio : null
}

/**
 * The value of one token for one card, formatted for a sentence.
 *   fees.annual / fees.joining      "Rs 12,500 + GST"
 *   fees.waiver.spend               "Rs 10 lakh"
 *   earn.base, earn.accelerated.N   "5 Reward Points per Rs 150"
 *   earn.accelerated.N.where/.limit the bank's category and limit, in our words
 *   earn.values.N                   "Rs 1"
 *   milestones.N.spend / .bonusPoints / .reward
 *   perks.forexMarkup               "2%"
 *   perks.loungeDomestic / .loungeInternational
 *   route.P / route.P.after         "1 : 2"
 *   programme.P                     the programme's name
 *   miles.P                         miles per Rs 100 of ordinary spend in P today ("3.3")
 *   points                          the card's points name
 *   notice.KIND.date                the date of the card's announced change of that kind ("1 Jan 2027")
 * Null when the card has no such fact.
 */
export function tokenValue(index: DataIndex, facts: CardFacts | null, card: string, path: string): string | null {
  const c = index.card(card)
  if (!c) return null
  const p = path.split('.')
  const num = (s: string | undefined) => (s !== undefined && /^\d+$/.test(s) ? Number(s) : -1)
  if (path === 'points') return c.pointsName
  if (p[0] === 'programme') return index.programme(p.slice(1).join('.'))?.name ?? null
  if (p[0] === 'route') {
    const after = p[p.length - 1] === 'after'
    const prog = p.slice(1, after ? -1 : undefined).join('.')
    const r = routeRatio(index, card, prog, after)
    return r ? ratioText(r) : null
  }
  if (p[0] === 'miles') {
    const prog = p.slice(1).join('.')
    const r = programmeRates(index, facts, card).find((x) => x.programme.slug === prog)
    return r ? perHundredText(r.perHundred) : null
  }
  if (p[0] === 'notice' && p[2] === 'date') {
    const n = index.notices(card).find((x) => x.kind === p[1])
    return n ? formatDate(n.effective) : null
  }
  if (!facts) return null
  if (p[0] === 'fees') {
    const f = facts.fees
    if (!f || f.tier === 'unconfirmed') return null
    if (path === 'fees.annual' || path === 'fees.joining') {
      const fee = path === 'fees.annual' ? f.annual : f.joining
      if (!fee) return null
      return fee.amount === 0 ? 'no fee' : `${rupees(fee.amount)}${fee.plusGst ? ' + GST' : ''}`
    }
    if (path === 'fees.waiver.spend') return f.waiver?.spend != null ? rupees(f.waiver.spend) : null
    return null
  }
  if (p[0] === 'earn') {
    const e = facts.earn
    if (!e || e.tier === 'unconfirmed') return null
    if (path === 'earn.base') return e.base ? earnRateText(e.base, c.pointsName) : null
    if (p[1] === 'accelerated') {
      const a = e.accelerated[num(p[2])]
      if (!a) return null
      if (p.length === 3) return earnRateText(a, c.pointsName)
      if (p[3] === 'where') return a.where
      if (p[3] === 'limit') return a.limit
      return null
    }
    if (p[1] === 'values') {
      const v = e.values[num(p[2])]
      return v ? `Rs ${String(v.rupeesPerPoint)}` : null
    }
    return null
  }
  if (p[0] === 'milestones') {
    const m = facts.milestones[num(p[1])]
    if (!m) return null
    if (p[2] === 'spend') return m.spend !== null ? rupees(m.spend) : null
    if (p[2] === 'bonusPoints') return m.bonusPoints !== null ? formatNumber(m.bonusPoints) : null
    if (p[2] === 'reward') return m.reward
    return null
  }
  if (p[0] === 'perks') {
    const k = facts.perks
    if (!k || k.tier === 'unconfirmed') return null
    if (path === 'perks.forexMarkup') return k.forexMarkup !== null ? `${String(k.forexMarkup)}%` : null
    if (path === 'perks.loungeDomestic') return k.loungeDomestic
    if (path === 'perks.loungeInternational') return k.loungeInternational
    return null
  }
  return null
}

/** Fills every token; throws when one has no value, so a page never prints a gap. */
export function fillVerdict(index: DataIndex, facts: CardFacts | null, card: string, text: string): string {
  return text.replace(VERDICT_TOKEN, (token, path: string) => {
    const v = tokenValue(index, facts, card, path)
    if (v === null) throw new VerdictError(`${card}: ${token} has no value`)
    return v
  })
}

/** True when text has a digit outside tokens: written prose takes its figures from tokens. */
export function verdictHasLooseDigits(text: string): boolean {
  return /\d/.test(text.replace(VERDICT_TOKEN, '').replace(/per Rs 100/g, 'per Rs'))
}

// ---------------------------------------------------------------------------
// Rule lines
// ---------------------------------------------------------------------------

export interface VerdictLine {
  /** A stable id for a rule line ("best-airline"); "written" for a writer's line. */
  id: string
  text: string
}

export interface CardVerdict {
  /** One line for the cards index and the page head. Null when nothing can be said. */
  bestFor: string | null
  /** "Our take": two or three sentences. */
  take: string[]
  pros: VerdictLine[]
  cons: VerdictLine[]
  tips: VerdictLine[]
}

/** Below this many miles per Rs 100 at best, ordinary spend is called weak in miles. */
export const WEAK_PER_HUNDRED = 1
/** A fee at or above this, with no waiver a Rs 1 lakh a month spender reaches, is called a cost. */
export const HIGH_FEE = 10_000
/** A fee at or above this that Rs 1 lakh a month does not waive is called a cost. */
export const LOW_FEE = 3_000
/** A markup at or above this (per cent) is called a cost. */
export const HIGH_FOREX = 3.5
/** An accelerated rate is called out when it is at least this many times the base rate. */
export const ACCELERATED_MULTIPLE = 1.5
/** Words that make a lounge benefit depend on spend. */
const LOUNGE_CONDITION = /\b(only if|after Rs|needs Rs|spend of|spends? of|previous quarter|quarter before|prior \d+ months|previous \d+)\b/i
/** The monthly spend the tips measure milestones and waivers against. */
export const TIP_MONTHLY = 1_00_000

const PERIOD_WORD: Record<Milestone['period'], string> = { year: 'a year', quarter: 'a quarter', month: 'a month', once: '', other: '' }

/** "1 mile", "3.3 miles". */
function milesText(n: number): string {
  const t = perHundredText(n)
  return `${t} ${t === '1' ? 'mile' : 'miles'}`
}

function timesText(x: number): string {
  const r = Math.round(x * 10) / 10
  if (Number.isInteger(r) && r >= 2 && r <= 12) return r === 2 ? 'twice' : `${numberWord(r)} times`
  return `${oneDecimal(r)} times`
}

function listText(items: string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** Ordinary words that open the banks' category names and notices; anything else (a brand, a programme) keeps its capital. */
const COMMON_FIRST = new Set([
  'Annual', 'Apparel', 'At', 'Bill', 'Business', 'Cash', 'Cashback', 'Dining', 'Earning', 'Eligible', 'Everyday', 'Exclusive', 'Flight', 'Flights', 'Fuel',
  'Grocery', 'Hotel', 'Hotels', 'Income', 'Insurance', 'International', 'Online', 'Points', 'Premium', 'Product', 'Products', 'Retail', 'Reward', 'Shopping',
  'Since', 'Spends', 'Statement', 'Transfer', 'Travel', 'Utility', 'Utilities', 'Weekend', 'Holders', 'Flights,', 'Each', 'Up', 'Maximum', 'Grocery,',
])

/** Lower-cases the first letter for use mid-sentence, when the first word is an ordinary word ("Cashback"), not a name ("Amazon", "SmartBuy"). */
export function lowerFirst(s: string): string {
  const word = s.split(/[\s,:;(]/)[0]
  return COMMON_FIRST.has(word) ? s.charAt(0).toLowerCase() + s.slice(1) : s
}

function isAlliance(r: ProgrammeRate): boolean {
  return r.group === 'Star Alliance' || r.group === 'oneworld' || r.group === 'SkyTeam'
}

/** The accelerated rates with a stated rate per rupee, at least ACCELERATED_MULTIPLE times the base, best first. */
export function acceleratedWorthIt(facts: CardFacts | null): { where: string; limit: string | null; rate: EarnRate; per100: number; times: number }[] {
  const base = pointsPer100(baseRate(facts))
  if (base === null || !facts?.earn) return []
  return facts.earn.accelerated
    .map((a) => ({ where: a.where, limit: a.limit, rate: a as EarnRate, per100: pointsPer100(a) }))
    .filter((a): a is { where: string; limit: string | null; rate: EarnRate; per100: number } => a.per100 !== null && a.per100 >= base * ACCELERATED_MULTIPLE)
    .map((a) => ({ ...a, times: a.per100 / base }))
    .sort((a, b) => b.per100 - a.per100)
}

/** Milestones that add the card's own points, with what they add per Rs 100 at the spend that reaches them. */
export function milestoneValues(facts: CardFacts | null): { m: Milestone; index: number; extraPer100: number }[] {
  if (!facts) return []
  return facts.milestones
    .map((m, index) => ({ m, index }))
    .filter(({ m }) => m.bonusPoints !== null && m.spend && (m.period === 'year' || m.period === 'quarter' || m.period === 'month'))
    .map(({ m, index }) => ({ m, index, extraPer100: (m.bonusPoints! / m.spend!) * 100 }))
}

/** The median foreign-currency markup across the cards that state one: the yardstick for "low". */
export function medianForex(all: (CardFacts | null)[]): number | null {
  const xs = all.map((f) => (f?.perks && f.perks.tier !== 'unconfirmed' ? f.perks.forexMarkup : null)).filter((x): x is number => x !== null).sort((a, b) => a - b)
  if (!xs.length) return null
  const mid = Math.floor(xs.length / 2)
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2
}

export interface VerdictContext {
  /** Every card's facts, for yardsticks such as the usual markup. */
  allFacts?: (CardFacts | null)[]
}

/** Why you would want it: rule lines, strongest first. */
export function prosByRule(index: DataIndex, facts: CardFacts | null, card: string, ctx: VerdictContext = {}): VerdictLine[] {
  const c = index.card(card)
  if (!c) return []
  const out: VerdictLine[] = []
  const rates = programmeRates(index, facts, card)
  const { airline, hotel } = milesPer100(index, facts, card)

  if (airline && airline.perHundred >= WEAK_PER_HUNDRED) {
    out.push({
      id: 'best-airline',
      text: airline.direct
        ? `Earns ${airline.programme.name} miles directly: ${perHundredText(airline.perHundred)} per Rs 100 of ordinary spend.`
        : `Ordinary spend becomes ${milesText(airline.perHundred)} per Rs 100 in ${airline.programme.name}, at ${ratioText(airline.ratio!)}.`,
    })
  }
  const accel = acceleratedWorthIt(facts)[0]
  if (accel) out.push({ id: 'accelerated', text: `${cap(accel.where)}: ${earnRateText(accel.rate, c.pointsName)}, ${timesText(accel.times)} the ordinary rate.` })

  const alliances = new Set(rates.filter(isAlliance).map((r) => r.group))
  const hotels = rates.filter((r) => r.group === 'Hotels').length
  if (alliances.size === 3) {
    out.push({ id: 'alliances', text: `Its points move to ${formatNumber(rates.length)} programmes, in all three airline alliances${hotels ? ` and ${hotels === 1 ? 'one hotel group' : `${numberWord(hotels)} hotel groups`}` : ''}.` })
  }
  if (hotel && hotel.perHundred >= WEAK_PER_HUNDRED && (!airline || hotel.programme.slug !== airline.programme.slug)) {
    out.push({ id: 'hotel', text: hotel.direct ? `Earns ${hotel.programme.name} points directly: ${perHundredText(hotel.perHundred)} per Rs 100.` : `Hotel points too: ${perHundredText(hotel.perHundred)} per Rs 100 in ${hotel.programme.name}.` })
  }

  const heavy = yearPicture(index, facts, card, HEAVY_MONTHLY_SPEND)
  const topMove = heavy?.rows.filter((r) => isAlliance(r.rate)).sort((a, b) => b.miles - a.miles)[0]
  if (topMove && !topMove.limitedBy && topMove.miles >= 1_00_000) {
    out.push({ id: 'room', text: `No limit gets in the way: at Rs 3 lakh a month, ${formatNumber(topMove.miles)} miles a year can go to ${topMove.rate.programme.name}.` })
  }

  const ref = yearPicture(index, facts, card, TIP_MONTHLY)
  if (ref && ref.bonusPoints > 0 && ref.basePoints > 0 && ref.bonusPoints / ref.basePoints >= 0.1) {
    out.push({ id: 'milestones', text: `Milestones add ${formatNumber(ref.bonusPoints)} ${c.pointsName} a year at Rs 1 lakh a month, on top of ${formatNumber(ref.basePoints)} from ordinary spend.` })
  }

  const value = bankValues(facts)[0]
  if (value && value.percent >= 3) {
    out.push({ id: 'bank-value', text: `At the bank’s own value of Rs ${String(value.rupeesPerPoint)} a point (${value.use}), ordinary spend returns ${oneDecimal(value.percent)}%.` })
  }

  const fees = facts?.fees
  if (fees && fees.tier !== 'unconfirmed' && fees.annual) {
    if (fees.annual.amount === 0) out.push({ id: 'fee', text: 'No annual fee.' })
    else if (fees.waiver?.spend != null && fees.waiver.spend <= 5_00_000) out.push({ id: 'fee', text: `The ${rupees(fees.annual.amount)} fee is waived once you spend ${rupees(fees.waiver.spend)} in a year.` })
  }

  const perks = facts?.perks
  if (perks && perks.tier !== 'unconfirmed') {
    const dom = perks.loungeDomestic && /^unlimited\b/i.test(perks.loungeDomestic) && !LOUNGE_CONDITION.test(perks.loungeDomestic)
    const intl = perks.loungeInternational && /^unlimited\b/i.test(perks.loungeInternational) && !LOUNGE_CONDITION.test(perks.loungeInternational)
    if (dom || intl) out.push({ id: 'lounges', text: dom && intl ? 'Unlimited airport lounge visits in India and abroad.' : dom ? 'Unlimited airport lounge visits in India.' : 'Unlimited airport lounge visits abroad.' })
    const median = medianForex(ctx.allFacts ?? [])
    if (perks.forexMarkup !== null && median !== null && perks.forexMarkup < median) {
      out.push({ id: 'forex', text: `A ${String(perks.forexMarkup)}% markup on foreign-currency spends, against ${oneDecimal(median)}% on the usual card we track.` })
    }
  }
  return out
}

/** What holds it back: rule lines, most important first. */
export function consByRule(index: DataIndex, facts: CardFacts | null, card: string): VerdictLine[] {
  const c = index.card(card)
  if (!c) return []
  const out: VerdictLine[] = []
  const rates = programmeRates(index, facts, card)
  const { airline } = milesPer100(index, facts, card)

  // An announced cut in transfer rates.
  const dates = changeDates(index, [card])
  if (dates.length && airline && !airline.direct) {
    const last = dates[dates.length - 1]
    const after = programmeRates(index, facts, card, last).find((r) => r.programme.slug === airline.programme.slug)
    if (after && after.perHundred < airline.perHundred) {
      out.push({ id: 'change', text: `From ${formatDate(dates[0])}, ${airline.programme.name} falls from ${ratioText(airline.ratio!)} to ${ratioText(after.ratio!)}: ${milesText(after.perHundred)} per Rs 100 instead of ${perHundredText(airline.perHundred)}.` })
    }
  }
  if (c.availability === 'closed') out.push({ id: 'closed', text: 'Closed to new applicants.' })
  for (const x of facts?.cautions ?? []) out.push({ id: x.kind, text: x.text })
  for (const n of index.notices(card)) {
    if (n.kind === 'fee') out.push({ id: 'fee-change', text: `From ${formatDate(n.effective)}: ${lowerFirst(n.text)}` })
    if (n.kind === 'pooling') out.push({ id: 'pooling', text: `From ${formatDate(n.effective)}: ${lowerFirst(n.text)}` })
  }
  if (c.availability === 'invitation') out.push({ id: 'invitation', text: 'By invitation only.' })

  if (!rates.length) {
    const routes = index.routesForCard(card)
    out.push({ id: 'no-route', text: routes.length ? 'None of its transfer routes has a rate we can confirm, so we show no miles for it.' : `${c.pointsName} do not move to any airline or hotel programme.` })
  } else if (airline && airline.perHundred < WEAK_PER_HUNDRED) {
    out.push({ id: 'weak-miles', text: `Ordinary spend earns few miles: ${perHundredText(airline.perHundred)} per Rs 100 at best, in ${airline.programme.name}.` })
  }
  if (rates.length && rates.length <= 2) {
    const names = rates.map((r) => r.programme.name)
    out.push({ id: 'narrow', text: `Its points move to ${rates.length === 1 ? 'one programme only' : 'two programmes only'}: ${listText(names)}.` })
  }

  const heavy = yearPicture(index, facts, card, HEAVY_MONTHLY_SPEND)
  const top = heavy?.rows.filter((r) => r.rate.programme.kind === 'airline').sort((a, b) => b.miles - a.miles)[0]
  if (top?.limitedBy) {
    const a = top.limitedBy
    const who = a.group ? `Group ${a.group} partners` : a.counts === 'programme_units' ? top.rate.programme.name : 'transfers'
    out.push({ id: 'limit', text: `A limit of ${formatNumber(a.amount)} ${a.counts === 'programme_units' ? a.unit : c.pointsName} ${a.period === 'month' ? 'a month' : 'a year'} on ${who} stops a heavy spender moving every point.` })
  }

  const ex = facts?.earn && facts.earn.tier !== 'unconfirmed' ? facts.earn.excluded : []
  if (ex.some((x) => /^international (spends|transactions)/i.test(x))) out.push({ id: 'no-foreign-earn', text: 'Spends abroad and in foreign currency earn nothing.' })
  const fee = feeAt(facts, TIP_MONTHLY * 12)
  if (fee && !fee.waived && fee.annual >= LOW_FEE) {
    out.push({ id: 'fee', text: `${rupees(fee.annual)} a year${fee.waiverSpend ? `, waived only at ${rupees(fee.waiverSpend)} of spend` : ', and the bank states no spend that waives it'}.` })
  }
  if (rates.length > 2 && !rates.some((r) => r.group === 'Hotels') && !facts?.direct) {
    out.push({ id: 'no-hotels', text: 'Its points move to airlines only: no hotel programme.' })
  }
  const earnLimits = facts?.earn && facts.earn.tier !== 'unconfirmed' ? facts.earn.limits : null
  if (earnLimits && /\bat most\b|\bcapped\b|\ba month\b|\bstatement cycle\b/i.test(earnLimits)) {
    out.push({ id: 'earn-limits', text: `Earning has limits: ${lowerFirst(earnLimits).replace(/\.$/, '')}.` })
  }
  const dom = facts?.perks && facts.perks.tier !== 'unconfirmed' ? facts.perks.loungeDomestic : null
  if (dom && LOUNGE_CONDITION.test(dom)) {
    out.push({ id: 'lounge-condition', text: `Lounge visits in India depend on spend: ${lowerFirst(dom).replace(/\.$/, '')}.` })
  }
  const routeFee = index.routesForCard(card).map((r) => r.fee).find((f): f is string => Boolean(f && /\bRs\b/.test(f)))
  if (routeFee && rates.length) out.push({ id: 'transfer-fee', text: `Each transfer to an airline or hotel costs ${lowerFirst(routeFee).replace(/ per (transfer|redemption)$/, '')}.` })
  const perks = facts?.perks
  if (perks && perks.tier !== 'unconfirmed' && perks.forexMarkup !== null && perks.forexMarkup >= HIGH_FOREX) {
    out.push({ id: 'forex', text: `A ${String(perks.forexMarkup)}% markup on foreign-currency spends.` })
  }
  if (facts?.earn && facts.earn.tier !== 'unconfirmed' && !baseRate(facts) && facts.earn.base?.percentBack != null) {
    out.push({ id: 'percent-back', text: 'The bank states its earning as a percentage back, so we cannot turn it into miles.' })
  }
  if (facts?.earn?.tier === 'unconfirmed') out.push({ id: 'earn-unclear', text: `The bank’s own figures for what it earns disagree, so we show none.` })
  return out
}

/** Getting the most from it: concrete, ordered steps. */
export function tipsByRule(index: DataIndex, facts: CardFacts | null, card: string): VerdictLine[] {
  const c = index.card(card)
  if (!c || !facts) return []
  const out: VerdictLine[] = []
  const base = pointsPer100(baseRate(facts))

  // 1. Where the bonus rate is, and its limit.
  for (const a of acceleratedWorthIt(facts).slice(0, 2)) {
    out.push({ id: 'accelerated', text: `Put ${lowerFirst(a.where)} on this card: ${earnRateText(a.rate, c.pointsName)}${a.rate.perRupees === 100 ? '' : ` (${perHundredText(a.per100)} per Rs 100)`}${a.limit ? `. Limit: ${a.limit.charAt(0).toLowerCase()}${a.limit.slice(1).replace(/\.$/, '')}` : ''}.` })
  }

  // 2. The milestone worth reaching: the one that adds most per Rs 100 at its own spend.
  const ms = milestoneValues(facts).sort((a, b) => b.extraPer100 - a.extraPer100)
  if (ms.length && base !== null) {
    const best = ms[0]
    const reachMonths = best.m.period === 'year' ? Math.ceil(best.m.spend! / TIP_MONTHLY) : null
    out.push({
      id: 'milestone',
      text: `Reach ${rupees(best.m.spend!)} of spend ${PERIOD_WORD[best.m.period]} for ${formatNumber(best.m.bonusPoints!)} more ${c.pointsName}: at that spend it lifts earning from ${perHundredText(base)} to ${perHundredText(base + best.extraPer100)} per Rs 100${reachMonths ? ` (${numberWord(reachMonths)} ${reachMonths === 1 ? 'month' : 'months'} at Rs 1 lakh a month)` : ''}.`,
    })
  }

  // 3. The spend that waives the fee.
  const f = facts.fees
  if (f && f.tier !== 'unconfirmed' && f.annual && f.annual.amount > 0 && f.waiver?.spend) {
    const months = Math.ceil(f.waiver.spend / TIP_MONTHLY)
    out.push({ id: 'waiver', text: `Spend ${rupees(f.waiver.spend)} in the card year and the ${rupees(f.annual.amount)} renewal fee is waived: ${months <= 12 ? `${numberWord(months)} ${months === 1 ? 'month' : 'months'} at Rs 1 lakh a month` : 'more than Rs 1 lakh a month'}.` })
  }

  // 4. Where to move the points: the best alliance airline, then the best in another alliance or a hotel.
  const rates = programmeRates(index, facts, card)
  const first = rates.find(isAlliance) ?? rates[0]
  if (first && !first.direct) {
    const second = rates.find((r) => r !== first && isAlliance(r) && r.group !== first.group) ?? rates.find((r) => r.group === 'Hotels')
    out.push({
      id: 'transfer',
      text: `Move points to ${first.programme.name} at ${ratioText(first.ratio!)} (${first.programme.kind === 'hotel' ? `${perHundredText(first.perHundred)} points` : milesText(first.perHundred)} per Rs 100)${second && second.ratio && second.perHundred >= WEAK_PER_HUNDRED / 2 ? `, or to ${second.programme.name} at ${ratioText(second.ratio)} for ${second.group === 'Hotels' ? 'hotel stays' : second.group}` : ''}.`,
    })
  }

  // 5. Move before an announced cut.
  const dates = changeDates(index, [card])
  if (dates.length && first && !first.direct) {
    const after = programmeRates(index, facts, card, dates[dates.length - 1]).find((r) => r.programme.slug === first.programme.slug)
    if (after && after.perHundred < first.perHundred) {
      out.push({ id: 'before-change', text: `Move the points you mean to use before ${formatDate(dates[0])}: after that ${first.programme.name} gives ${ratioText(after.ratio!)} instead of ${ratioText(first.ratio!)}.` })
    }
  }

  // 6. The bank's weakest use of points.
  const values = bankValues(facts)
  if (values.length >= 2) {
    const hi = values[0]
    const lo = values[values.length - 1]
    if (hi.rupeesPerPoint >= lo.rupeesPerPoint * 2) {
      out.push({ id: 'weak-use', text: `Skip ${lowerFirst(lo.use)}: ${lo.upTo ? 'up to ' : ''}Rs ${String(lo.rupeesPerPoint)} a point, against Rs ${String(hi.rupeesPerPoint)} for ${lowerFirst(hi.use)}.` })
    }
  }

  // 7. What earns nothing.
  const ex = facts.earn && facts.earn.tier !== 'unconfirmed' ? facts.earn.excluded : []
  if (ex.length) {
    out.push({ id: 'excluded', text: `Pay for these with another card, because they earn nothing here: ${ex.join('; ')}.` })
  }
  return out
}

/** Our take by rule, for a card no one has written one for: the first strength and the first drawback. */
function ruleTake(index: DataIndex, card: string, pros: VerdictLine[], cons: VerdictLine[]): string[] {
  const c = index.card(card)!
  const out: string[] = []
  if (pros[0]) out.push(`The ${c.shortName} at its best: ${lowerFirst(pros[0].text)}`)
  if (cons[0]) out.push(`What holds it back: ${lowerFirst(cons[0].text)}`)
  if (!out.length) out.push('We hold too few facts on this card to say more than the sections below.')
  return out
}

/**
 * The verdict for one card: written lines first (tokens filled), then the rule
 * lines the writer did not omit. Pros three to five, cons two to four where the
 * facts allow; tips in the order a holder would act on them.
 */
export function cardVerdict(index: DataIndex, facts: CardFacts | null, card: string, written: WrittenVerdict | null | undefined, ctx: VerdictContext = {}): CardVerdict {
  const w = written ?? {}
  const omit = new Set(w.omit ?? [])
  const fill = (t: string) => fillVerdict(index, facts, card, t)
  const merge = (mine: string[] | undefined, rules: VerdictLine[], max: number, rulesFirst = false) => {
    const written = (mine ?? []).map((t) => ({ id: 'written', text: fill(t) }))
    const kept = rules.filter((r) => !omit.has(r.id))
    return (rulesFirst ? [...kept.slice(0, max - written.length), ...written] : [...written, ...kept])
      .filter((x, i, all) => all.findIndex((y) => y.text === x.text) === i)
      .slice(0, max)
  }
  const rulePros = prosByRule(index, facts, card, ctx)
  const ruleConsList = consByRule(index, facts, card)
  const pros = merge(w.pros, rulePros, 5)
  const cons = merge(w.cons, ruleConsList, 4)
  // Tips keep the order a holder acts in; a writer's tip comes after the steps the rules give.
  const tips = merge(w.tips, tipsByRule(index, facts, card), 7, true)
  const take = w.take?.length ? w.take.map(fill) : ruleTake(index, card, pros, cons)
  return { bestFor: w.bestFor ? fill(w.bestFor) : null, take, pros, cons, tips }
}
