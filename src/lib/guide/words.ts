// Plain words for what the engine computed: the terms of a route (limit,
// minimum, transfer time) and what held a transfer back. Pure and tested
// (words.test.ts). They only describe results from src/lib/guide/calc; no
// figure is computed here.

import {
  allowancesFor, capUnit, formatNumber, perPoint, periodWord, termsAt, unitWord,
  type Allowance, type DataIndex, type Need, type ProgrammeReach, type Route, type Tier, type TransferResult, type When,
} from './calc'
import { exactTimeNote, timePill } from './calc/labels'

const TIER_ORDER: Record<Tier, number> = { confirmed: 0, reported: 1, unconfirmed: 2 }

/**
 * The results list order: the most miles first; at equal miles the better
 * rate, then confirmed before reported, then the name. Programmes with no
 * computable route (unconfirmed, or no rate stated after a change) go last.
 */
export function rankReach(reach: ProgrammeReach[]): ProgrammeReach[] {
  const rate = (r: ProgrammeReach) => (r.best?.ratio ? perPoint(r.best.ratio) : -1)
  return [...reach].sort((a, b) => {
    if (!a.best !== !b.best) return a.best ? -1 : 1
    return (b.miles ?? 0) - (a.miles ?? 0) || rate(b) - rate(a) || TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.programme.name.localeCompare(b.programme.name)
  })
}

/** "Star Alliance", "oneworld", "Airline" (no alliance) or "Hotel". */
export function allianceLabel(p: { kind: 'airline' | 'hotel'; alliance: string | null }): string {
  return p.kind === 'hotel' ? 'Hotel' : p.alliance ?? 'Airline'
}

/** Who shares an allowance, for a sentence: "Group A partners", "partners on the card account", or the programme's name. */
function allowanceWho(a: Allowance, programmeName: string): string {
  if (a.shared && a.group) return `Group ${a.group} partners`
  if (a.shared && a.sharedWith) return a.sharedWith.replace(/^all\s+/i, '')
  return programmeName
}

const thisPeriod = (a: Allowance) => (a.period === 'month' ? 'this month' : 'this year')

/**
 * What held a transfer back, as sentences, or [] when nothing did:
 * "Only 30,000 of your 1,00,000 EDGE Miles can go to Group A partners this year."
 */
export function limitSentences(index: DataIndex, r: TransferResult): string[] {
  if (r.status !== 'ok') return []
  const card = index.card(r.card)
  const programme = index.programme(r.programme)
  const pointsName = card?.pointsName ?? 'points'
  const name = programme?.name ?? r.programme
  const out: string[] = []
  for (const l of r.limits) {
    if (l.kind === 'allowance') {
      const state = r.allowances.find((s) => s.allowance.id === l.allowanceId)
      if (!state) continue
      const a = state.allowance
      if (a.counts === 'programme_units') {
        const used = state.usedBefore > 0 ? `, and your other cards from the same bank used ${formatNumber(state.usedBefore)} of it` : ''
        out.push(`${name} takes at most ${formatNumber(a.amount)} ${a.unit} ${periodWord(a.period)} from this bank's cards${used}, so only ${formatNumber(l.allowed)} of your ${formatNumber(r.asked)} ${pointsName} can go ${thisPeriod(a)}.`)
      } else {
        out.push(`Only ${formatNumber(l.allowed)} of your ${formatNumber(r.asked)} ${pointsName} can go to ${allowanceWho(a, name)} ${thisPeriod(a)}.`)
      }
    } else if (l.kind === 'step') {
      out.push(`Points move in steps of ${formatNumber(l.step)}, so ${formatNumber(l.dropped)} stay on the card.`)
    } else if (l.kind === 'minimum') {
      out.push(l.points !== null
        ? `The smallest transfer is ${formatNumber(l.points)} ${pointsName}, so nothing moves.`
        : `${name} accepts at least ${formatNumber(l.programmeUnits ?? 0)} ${unitWord(programme?.kind ?? 'airline')} a transfer, so nothing moves.`)
    }
  }
  if (r.transactions > 1) out.push(`It takes ${formatNumber(r.transactions)} transfers: the bank caps each one.`)
  return out
}

/**
 * The limit on a route in plain words, for a table cell:
 * "30,000 EDGE Miles a year, shared by all Group A partners", "No limit",
 * "None stated". Null for routes with no rate.
 */
export function limitTerms(index: DataIndex, route: Route, card: string, when: When = 'today'): string | null {
  const t = termsAt(index, route, when)
  if (t.status !== 'ok') return null
  if (t.caps === null) return 'None stated'
  if (t.caps.length === 0) return 'No limit'
  const pointsName = index.card(card)?.pointsName ?? 'points'
  const parts = allowancesFor(route, card, t.caps).map((a) => {
    const amount = `${formatNumber(a.amount)} ${capUnit(a.unit, a.counts, pointsName)} ${periodWord(a.period)}`
    if (a.counts === 'programme_units') return `${amount} (the programme's own limit)`
    return a.shared && a.sharedWith ? `${amount}, shared by ${a.sharedWith}` : amount
  })
  for (const c of t.caps.filter((c) => c.period === 'transaction')) parts.push(`${formatNumber(c.amount)} ${capUnit(c.unit, c.counts, pointsName)} per transfer`)
  return parts.join('; ')
}

/** The smallest transfer, in plain words: "500 EDGE Miles", "500 EDGE Miles, and 3,000 miles at Miles & More". */
export function minimumTerms(index: DataIndex, route: Route, card: string): string {
  const min = route.min
  if (!min) return 'None stated'
  const pointsName = index.card(card)?.pointsName ?? 'points'
  const programme = index.programme(route.programme)
  const bits: string[] = []
  if (min.points !== null) bits.push(`${formatNumber(min.points)} ${pointsName}`)
  if (min.multipleOf && min.multipleOf > 1) bits.push(`in steps of ${formatNumber(min.multipleOf)}`)
  if (min.programmeUnits !== null) bits.push(`at least ${formatNumber(min.programmeUnits)} ${unitWord(programme?.kind ?? 'airline', min.programmeUnits)} at ${programme?.shortName ?? 'the programme'}`)
  return bits.length ? bits.join(', ') : 'None stated'
}

/**
 * How long a transfer takes, said once: the plain-language words ("Within a
 * day") and the bank's exact words only when they add something.
 */
export function arrivalText(time: string | null | undefined): string {
  if (!time) return 'Not stated'
  const pill = timePill(time)
  if (!pill) return time
  const exact = exactTimeNote(time)
  return exact ? `${pill.text} (${exact.charAt(0).toLowerCase()}${exact.slice(1)})` : pill.text
}

/** "Over 2 years" when a target needs more than one period's limit; null when it fits now. */
export function periodsText(n: Need): string | null {
  if (n.status !== 'ok' || !n.reachable || n.periods <= 1 || !n.period) return null
  return `Over ${formatNumber(n.periods)} ${n.period === 'month' ? 'months' : 'years'}`
}
