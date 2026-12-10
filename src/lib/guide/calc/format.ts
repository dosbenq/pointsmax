// Formatting beside the engine: Indian digit grouping, ratios, periods, units
// and dates. Pure, and identical on the server and in the browser (no
// locale-dependent APIs except Intl en-IN, which Node and browsers ship).

import type { Allowance, CapTerm, ProgrammeKind, Ratio, Tier } from './types'

const IN_NUMBER = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

/** Indian digit grouping: 150000 -> "1,50,000". Rounds to a whole number. */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '∞'
  return IN_NUMBER.format(Math.round(n))
}

/** Short Indian form for big figures: 150000 -> "1.5 lakh", 12000000 -> "1.2 crore", 30000 -> "30,000". */
export function formatLakh(n: number): string {
  const abs = Math.abs(n)
  const trim = (x: number) => String(Math.round(x * 10) / 10)
  if (abs >= 1_00_00_000) return `${trim(n / 1_00_00_000)} crore`
  if (abs >= 1_00_000) return `${trim(n / 1_00_000)} lakh`
  return formatNumber(n)
}

/**
 * Splits a number for display so each digit can roll on its own: "1,50,000"
 * -> ["1", ",", "5", "0", ",", "0", "0", "0"]. Used by NumberRoll.
 */
export function numberGlyphs(n: number): string[] {
  return [...formatNumber(n)]
}

/** "1 : 2". */
export function ratioText(r: Ratio): string {
  return `${formatNumber(r[0])} : ${formatNumber(r[1])}`
}

/** Programme units per card point (2 for 1 : 2). */
export function perPoint(r: Ratio): number {
  return r[1] / r[0]
}

/** "mile"/"miles" for airlines, "point"/"points" for hotels. */
export function unitWord(kind: ProgrammeKind, n = 2): string {
  const word = kind === 'airline' ? 'miles' : 'points'
  return n === 1 ? word.slice(0, -1) : word
}

function singular(name: string): string {
  return name.endsWith('s') ? name.slice(0, -1) : name
}

/** "2 Reward Points become 1 mile", "1 EDGE Mile becomes 2 miles". */
export function describeRatio(r: Ratio, pointsName: string, kind: ProgrammeKind): string {
  const pts = r[0] === 1 ? singular(pointsName) : pointsName
  return `${formatNumber(r[0])} ${pts} ${r[0] === 1 ? 'becomes' : 'become'} ${formatNumber(r[1])} ${unitWord(kind, r[1])}`
}

/** "a year", "a month", "per transfer". */
export function periodWord(period: CapTerm['period'] | Allowance['period']): string {
  if (period === 'month') return 'a month'
  if (period === 'transaction') return 'per transfer'
  return 'a year'
}

/** "1 year", "3 months", "2 calendar years". */
export function periodCount(n: number, period: 'year' | 'month', calendar = false): string {
  const word = period === 'month' ? 'month' : calendar ? 'calendar year' : 'year'
  return `${formatNumber(n)} ${n === 1 ? word : `${word}s`}`
}

/** "this year" / "this month". */
export function thisPeriod(period: 'year' | 'month'): string {
  return period === 'month' ? 'this month' : 'this year'
}

/** The cap's unit as the reader knows it: the card's own points name for "points". */
export function capUnit(unit: string, counts: CapTerm['counts'], pointsName: string): string {
  if (counts === 'programme_units') return unit
  return unit === 'points' ? pointsName : unit
}

/** "30,000 EDGE Miles a year". */
export function allowanceText(a: Pick<Allowance, 'amount' | 'unit' | 'counts' | 'period'>, pointsName: string): string {
  return `${formatNumber(a.amount)} ${capUnit(a.unit, a.counts, pointsName)} ${periodWord(a.period)}`
}

/** "Shared by all Group A partners", or "This programme's own yearly limit". */
export function allowanceScope(a: Allowance): string {
  if (a.counts === 'programme_units') return `The programme's own ${a.period === 'month' ? 'monthly' : 'yearly'} limit`
  if (a.shared && a.sharedWith) return `Shared by ${a.sharedWith}`
  return 'For this partner only'
}

/** The legend text for each marker. Confirmed has no marker. */
export const TIER_TEXT: Record<Exclude<Tier, 'confirmed'>, { label: string; legend: string }> = {
  reported: { label: 'Reported', legend: 'Not published by the bank; reported by independent trackers.' },
  unconfirmed: { label: 'Unconfirmed', legend: 'We could not confirm this route. Check your bank’s app before relying on it.' },
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-12-10" -> "10 Dec 2026" (no time zones involved). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** "2027-01-01" -> "1 January 2027". */
export function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`
}

/** Whole days from `from` to `to` (ISO dates, UTC midnight to midnight). Negative when past. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** Whether an ISO date is still ahead of `today`, is today, or has passed. */
export type ChangeStatus = 'ahead' | 'today' | 'past'
export function changeStatus(effective: string, today: string): ChangeStatus {
  return effective > today ? 'ahead' : effective === today ? 'today' : 'past'
}

/** "in 22 days", "tomorrow", "today", "22 days ago". */
export function daysText(days: number): string {
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  return days > 0 ? `in ${formatNumber(days)} days` : `${formatNumber(-days)} days ago`
}

/** Today as YYYY-MM-DD in UTC. Call only in the browser after hydration, or pass the build date. */
export function todayISO(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** "three" for 3; digits past twelve. */
export function numberWord(n: number): string {
  return WORDS[n] ?? formatNumber(n)
}
