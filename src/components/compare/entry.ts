// What the compare tool knows about each card beyond the client bundle: the
// fee and its waiver, the base earning rate, the milestones a year counts, who
// can get the card, the rating, lounges (already read as levels) and the
// foreign-currency markup. The server page packs one entry per card from the
// card facts (server-only data) and passes them all as props; the browser
// unpacks the few facts the engine's yearly picture needs. Packed small on
// purpose: about 2 KB gzipped for every card. A plain module, shared by the
// server page and the client tool. Tested in compare.test.ts.

import { loungeLevel, RATING_PART_KEYS, type CardFacts, type LoungeLevel, type MilestonePeriod, type Rating, type Tier } from '@/lib/guide/calc'

/** A lounge level in a few characters: 0 none, 12 (a year), "12?" with a condition, "U" unlimited, "U?" with a condition, any other text an unclear label. */
export type PackedLounge = number | string

export interface CompareEntry {
  /** Annual fee: amount, plus GST (1), waiver spend, the waiver in words when it is not spend-based. Absent when not known. */
  fee?: { a: number; g?: 1; w?: number; wt?: string; t?: 'r' }
  /** Base rate: points per rupees. `t: 'r'` when the bank's figure is only reported. Absent when not known. */
  earn?: { p: number; r: number; t?: 'r' }
  /** The programme whose own currency the card earns. */
  direct?: string
  /** Milestones the yearly picture counts: spend, period, bonus points, reward. */
  ms?: [number | null, 'y' | 'q' | 'm', number | null, string | null][]
  /** Who can get it: by invitation, salaried income a year, self-employed income a year, age from and to. */
  el?: { inv?: 1; sal?: number; self?: number; age?: [number | null, number | null] }
  /** Rating: score then the four parts (RATING_PART_KEYS order), or why it is not rated. */
  rt: number[] | string
  /** Lounges in India, then abroad. */
  lg?: [PackedLounge, PackedLounge]
  /** Foreign-currency markup, per cent. */
  fx?: number
}

const PERIOD: Record<string, 'y' | 'q' | 'm'> = { year: 'y', quarter: 'q', month: 'm' }
const UNPERIOD: Record<'y' | 'q' | 'm', MilestonePeriod> = { y: 'year', q: 'quarter', m: 'month' }
const round2 = (n: number) => Math.round(n * 100) / 100

export function packLounge(l: LoungeLevel): PackedLounge {
  if (l.kind === 'none') return 0
  if (l.kind === 'unlimited') return l.condition ? 'U?' : 'U'
  if (l.kind === 'count') return l.condition ? `${l.perYear}?` : l.perYear!
  return l.label ?? 'Terms not stated'
}

export function unpackLounge(p: PackedLounge): LoungeLevel {
  if (p === 0) return { kind: 'none', perYear: 0, condition: false, label: null }
  if (typeof p === 'number') return { kind: 'count', perYear: p, condition: false, label: null }
  if (p === 'U' || p === 'U?') return { kind: 'unlimited', perYear: null, condition: p === 'U?', label: null }
  if (/^\d+\?$/.test(p)) return { kind: 'count', perYear: Number(p.slice(0, -1)), condition: true, label: null }
  return { kind: 'unclear', perYear: null, condition: false, label: p }
}

/** One card's entry, packed. Unconfirmed blocks carry nothing. */
export function toEntry(facts: CardFacts | null, rating: Rating | undefined): CompareEntry {
  const e: CompareEntry = {
    rt: rating?.status === 'rated'
      ? [rating.score, ...RATING_PART_KEYS.map((k) => round2(rating.parts.find((p) => p.key === k)?.score ?? 0))]
      : rating?.status === 'not-rated' ? rating.reason : 'We have no facts for this card.',
  }
  if (!facts) return e
  const f = facts.fees
  if (f && f.tier !== 'unconfirmed' && f.annual) {
    e.fee = { a: f.annual.amount }
    if (f.annual.plusGst) e.fee.g = 1
    if (f.waiver && f.waiver.tier !== 'unconfirmed') {
      if (f.waiver.spend !== null) e.fee.w = f.waiver.spend
      else if (f.waiver.text) e.fee.wt = f.waiver.text
    }
    if (f.tier === 'reported' || (f.waiver?.spend != null && f.waiver.tier === 'reported')) e.fee.t = 'r'
  }
  const b = facts.earn?.base
  if (facts.earn && facts.earn.tier !== 'unconfirmed' && b && b.points !== null && b.perRupees !== null) {
    e.earn = { p: b.points, r: b.perRupees }
    if (facts.earn.tier === 'reported') e.earn.t = 'r'
  }
  if (facts.direct) e.direct = facts.direct
  const ms = facts.milestones.filter((m) => m.tier !== 'unconfirmed' && PERIOD[m.period]).map((m): [number | null, 'y' | 'q' | 'm', number | null, string | null] => [m.spend, PERIOD[m.period], m.bonusPoints, m.reward])
  if (ms.length) e.ms = ms
  const el = facts.eligibility
  if (el && el.tier !== 'unconfirmed') {
    const x: NonNullable<CompareEntry['el']> = {}
    if (el.inviteOnly) x.inv = 1
    const sal = el.income?.salariedAnnual ?? (el.income?.salariedMonthly != null ? el.income.salariedMonthly * 12 : null)
    const self = el.income?.selfEmployedItr ?? el.income?.selfEmployedNet ?? null
    if (sal !== null) x.sal = sal
    if (self !== null) x.self = self
    if (el.age && (el.age.min !== null || el.age.max !== null)) x.age = [el.age.min, el.age.max]
    if (Object.keys(x).length) e.el = x
  }
  const perks = facts.perks
  if (perks && perks.tier !== 'unconfirmed') {
    e.lg = [packLounge(loungeLevel(perks.loungeDomestic)), packLounge(loungeLevel(perks.loungeInternational))]
    if (perks.forexMarkup !== null) e.fx = perks.forexMarkup
  }
  return e
}

/** The facts the engine needs (yearPicture, feeAt, milesPer100), rebuilt from an entry. */
export function factsOf(card: string, e: CompareEntry | undefined): CardFacts | null {
  if (!e) return null
  const t = (r: 'r' | undefined): Tier => (r ? 'reported' : 'confirmed')
  return {
    card,
    fees: e.fee
      ? { tier: t(e.fee.t), joining: null, annual: { amount: e.fee.a, plusGst: e.fee.g ? true : null }, waiver: e.fee.w !== undefined || e.fee.wt ? { spend: e.fee.w ?? null, text: e.fee.wt ?? null, tier: t(e.fee.t) } : null }
      : null,
    earn: e.earn ? { tier: t(e.earn.t), base: { points: e.earn.p, perRupees: e.earn.r, percentBack: null, upTo: false }, accelerated: [], excluded: [], limits: null, values: [] } : null,
    milestones: (e.ms ?? []).map(([spend, p, bonusPoints, reward]) => ({ spend, period: UNPERIOD[p], bonusPoints, reward, tier: 'confirmed' as Tier })),
    eligibility: null,
    perks: null,
    direct: e.direct ?? null,
    cautions: [],
  }
}

/** The rating from an entry: score and parts, or the reason it is not rated. */
export function ratingOfEntry(e: CompareEntry | undefined): { score: number; parts: number[] } | { reason: string } {
  if (!e) return { reason: 'We have no facts for this card.' }
  return typeof e.rt === 'string' ? { reason: e.rt } : { score: e.rt[0], parts: e.rt.slice(1) }
}
