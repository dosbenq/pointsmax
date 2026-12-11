// The compare page's verdict and rows, in words. Every figure and every
// "better" comes from the engine (calc/head-to-head.ts, calc/review.ts); this
// module only chooses the words, so the verdict is built from the very marks
// the rows show. Pure; tested in compare.test.ts.

import {
  ALLIANCE_KEYS, RATING, RATING_PART_KEYS, cardReach, cardYear, contest, formatDate, formatLakh, formatNumber, loungeValue, markBest,
  milesPer100, numberWord, perHundredText, pointsPer100, soleWinner,
  type CardReach, type CardYear, type ClientCard, type Contest, type DataIndex, type LoungeLevel, type Mark, type ProgrammeRate, type When,
} from '@/lib/guide/calc'
import { factsOf, ratingOfEntry, unpackLounge, type CompareEntry } from './entry'

/** The example monthly spend the page starts at (labelled as an example). */
export const EXAMPLE_SPEND = 1_00_000

/** Below this difference in rupees a year, the verdict calls the cost about the same (the row still marks the cheaper card). */
export const COST_NEAR = 500

export function rupees(n: number): string {
  return n >= 1_00_000 ? `Rs ${formatLakh(n)}` : `Rs ${formatNumber(n)}`
}

export interface Side {
  card: ClientCard
  entry: CompareEntry | undefined
  rating: { score: number; parts: number[] } | { reason: string }
  year: CardYear
  reach: CardReach
  /** The best alliance airline per Rs 100 today (any airline when none). */
  miles100: ProgrammeRate | null
  points100: number | null
  lounge: [LoungeLevel, LoungeLevel] | null
}

export interface Cell {
  text: string
  sub?: string | null
  /** 0 to 5: a bar under the figure (the rating and its parts). */
  bar?: number | null
}

export interface DiffRow {
  key: string
  label: string
  /** One line under the label. */
  hint?: string
  cells: Cell[]
  mark: Mark
  /** The figures are not in like units (each bank's own points): nothing is marked. */
  unlike?: boolean
  /** What the marked side has: "Lower", "More", for the pill's hidden label. */
  better?: string
}

export interface Verdict {
  headline: string
  sentences: string[]
}

export interface HeadToHead {
  sides: Side[]
  contest: Contest
  verdict: Verdict
  /** A year at the spend: points, the fee paid, the miles. */
  year: DiffRow[]
  /** The rating and its parts. */
  rating: DiffRow[]
  /** Fees, earning, lounges, markup, milestones, eligibility. */
  rows: DiffRow[]
  /** Programmes reached and the three alliances. */
  reach: DiffRow[]
  /** "Choose this card if": per card, the rows where it alone is better, in words. */
  choose: string[][]
}

export function sideOf(index: DataIndex, card: ClientCard, entry: CompareEntry | undefined, monthly: number, when: When): Side {
  const facts = factsOf(card.slug, entry)
  const m = milesPer100(index, facts, card.slug, when)
  return {
    card,
    entry,
    rating: ratingOfEntry(entry),
    year: cardYear(index, facts, card.slug, monthly, when),
    reach: cardReach(index, card.slug, when),
    miles100: m.airline,
    points100: pointsPer100(facts?.earn?.base),
    lounge: entry?.lg ? [unpackLounge(entry.lg[0]), unpackLounge(entry.lg[1])] : null,
  }
}

// ---------------------------------------------------------------------------
// The verdict
// ---------------------------------------------------------------------------

/** "A", "A and B", "A, B and C". */
function list(xs: string[]): string {
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`
}

function against(values: string[], winner: number): string {
  const others = values.filter((_, i) => i !== winner)
  return `${values[winner]} against ${list(others)}`
}

type Dim = 'miles' | 'cost' | 'reach'

/**
 * The verdict at a monthly spend: a headline and one or two sentences, from
 * the contest's marks (only a card that is alone at the top wins a point).
 * Miles a year, then cost, then reach. When an announced change turns the
 * miles around, the headline counts the miles after the change (the answer
 * that lasts) and a sentence says what changes when.
 */
export function verdictOf(sides: Side[], c: Contest, monthly: number): Verdict {
  const name = (i: number) => sides[i].card.shortName
  const wins: Dim[][] = sides.map(() => [])
  const phrase = new Map<string, string>()
  const lasting = c.milesLater ? c.milesLater.mark : c.miles

  const mw = soleWinner(c.miles)
  if (mw !== null) {
    wins[mw].push('miles')
    phrase.set(`${mw}:miles`, `earns more miles${c.milesLater ? ' today' : ''} (${against(sides.map((s) => formatNumber(s.year.best?.miles ?? 0)), mw)} a year)`)
  }
  const cw = soleWinner(c.cost)
  const costs = sides.map((s) => s.year.feePaid)
  const near = cw !== null && costs.every((x) => x !== null && Math.abs(x - costs[cw]!) < COST_NEAR)
  if (cw !== null && !near) {
    wins[cw].push('cost')
    const y = sides[cw].year
    phrase.set(`${cw}:cost`, y.annualFee === 0 ? 'has no annual fee' : y.waived ? `costs nothing at ${rupees(monthly * 12)} a year` : `costs less (${against(costs.map((x) => rupees(x ?? 0)), cw)} a year)`)
  }
  const rw = soleWinner(c.reach)
  if (rw !== null) {
    wins[rw].push('reach')
    const al = sides.map((s) => s.reach.alliances.length)
    phrase.set(`${rw}:reach`, al.some((a) => a !== al[rw])
      ? al[rw] === 3 ? 'reaches all three airline alliances' : `reaches more airline alliances (${against(al.map(String), rw)})`
      : `reaches more programmes (${against(sides.map((s) => formatNumber(s.reach.programmes.length)), rw)})`)
  }

  const sentences: string[] = []
  const parts = wins.map((w, i) => (w.length ? `${name(i)} ${list(w.map((d) => phrase.get(`${i}:${d}`)!))}` : '')).filter(Boolean)
  if (parts.length) sentences.push(`${parts.join('; ')}.`)

  const level: string[] = []
  if (c.miles.same) level.push('earn the same miles')
  if (c.cost.same || near) level.push(c.cost.same ? (costs[0] === 0 ? 'cost nothing' : `cost the same (${rupees(costs[0] ?? 0)} a year)`) : 'cost about the same')
  if (c.reach.same) level.push('reach as far')
  if (level.length) sentences.push(`${sides.length === 2 ? 'Both' : `All ${numberWord(sides.length)}`} ${list(level)}${parts.length ? '' : ' at this spend'}.`)

  if (c.milesLater) {
    const changed = sides.filter((s) => s.year.change?.date === c.milesLater!.date).map((s) => s.card.shortName)
    const lw = soleWinner(c.milesLater.mark)
    const after = sides.map((s) => formatNumber((s.year.change ? s.year.change.best?.miles : s.year.best?.miles) ?? 0))
    sentences.push(`From ${formatDate(c.milesLater.date)}, when ${list(changed)} ${changed.length === 1 ? 'changes its' : 'change their'} transfer rates, ${lw !== null ? `${name(lw)} earns more (${against(after, lw)} a year)` : c.milesLater.mark.same ? 'they earn the same miles' : 'the miles even out'}.`)
  }
  const closed = sides.filter((s) => s.card.availability === 'closed').map((s) => s.card.shortName)
  if (closed.length) sentences.push(`${list(closed)} ${closed.length === 1 ? 'is' : 'are'} closed to new applicants.`)

  // The headline counts each card's points, with the miles that last.
  const score = sides.map((_, i) => wins[i].filter((d) => d !== 'miles').length + (soleWinner(lasting) === i ? 1 : 0))
  const decided = (soleWinner(lasting) !== null ? 1 : 0) + (cw !== null && !near ? 1 : 0) + (rw !== null ? 1 : 0)
  const top = Math.max(...score)
  const leaders = score.map((s, i) => (s === top ? i : -1)).filter((i) => i >= 0)
  let headline: string
  if (top === 0) headline = 'Too close to call'
  else if (leaders.length === 1 && top === decided && decided >= 2) headline = `${name(leaders[0])} wins on every count`
  else if (leaders.length === 1) headline = `${name(leaders[0])} comes out ahead`
  else headline = 'Each is better at something'
  return { headline, sentences }
}

// ---------------------------------------------------------------------------
// The rows
// ---------------------------------------------------------------------------

const NOT_STATED = 'Not stated'
const round1 = (n: number) => Math.round(n * 10) / 10

function loungeCell(l: LoungeLevel | null): Cell {
  if (!l) return { text: NOT_STATED }
  const sub = l.condition ? 'Needs spend or use' : null
  if (l.kind === 'unlimited') return { text: 'Unlimited', sub }
  if (l.kind === 'count') return { text: `${formatNumber(l.perYear!)} a year`, sub }
  if (l.kind === 'none') return { text: 'None free' }
  return { text: l.label ?? NOT_STATED, sub: 'Terms we cannot put a number on' }
}

function eligibility(e: CompareEntry | undefined): { cell: Cell; value: number | null } {
  const el = e?.el
  if (!el) return { cell: { text: 'Not published' }, value: null }
  if (el.inv) return { cell: { text: 'By invitation' }, value: Infinity }
  const lines: string[] = []
  if (el.sal !== undefined) lines.push(`Salaried: ${rupees(el.sal)} a year`)
  if (el.self !== undefined) lines.push(`Self-employed: ${rupees(el.self)} a year`)
  const age = el.age ? (el.age[1] === null ? `Age ${el.age[0]} or over` : `Age ${el.age[0] ?? 18} to ${el.age[1]}`) : null
  if (!lines.length) return { cell: { text: 'Open to apply', sub: age }, value: null }
  return { cell: { text: lines[0], sub: [lines[1], age].filter(Boolean).join('. ') || null }, value: el.sal ?? el.self ?? null }
}

function milestonesCell(s: Side): Cell {
  const ms = s.entry?.ms ?? []
  if (!ms.length) return { text: 'None' }
  const per = { y: 'a year', q: 'a quarter', m: 'a month' } as const
  const lines = ms.map(([spend, p, , reward]) => `${spend !== null ? `${rupees(spend)} ${per[p]}` : per[p]}: ${reward ?? 'a reward'}`)
  return { text: lines[0], sub: lines.slice(1).join('. ') || null }
}

export function headToHead(index: DataIndex, cards: string[], entries: Record<string, CompareEntry>, monthly: number, when: When): HeadToHead {
  const sides = cards.map((slug) => index.card(slug)).filter((c): c is ClientCard => !!c).map((c) => sideOf(index, c, entries[c.slug], monthly, when))
  const con = contest(sides.map((s) => s.year), sides.map((s) => s.reach))
  const verdict = verdictOf(sides, con, monthly)

  const year: DiffRow[] = [
    {
      key: 'miles', label: 'Miles in a year', hint: 'In the card’s best airline programme, within the bank’s limits',
      cells: sides.map((s) => {
        const b = s.year.best
        const later = s.year.change ? s.year.change.best : null
        const changeNote = s.year.change ? `From ${formatDate(s.year.change.date)}: ${formatNumber(later?.miles ?? 0)}${later && b && later.rate.programme.slug !== b.rate.programme.slug ? ` in ${later.rate.programme.name}` : ''}` : null
        return b ? { text: formatNumber(b.miles), sub: [`${b.rate.programme.name}${b.limitedBy ? ', held back by a limit' : ''}`, changeNote].filter(Boolean).join('. ') } : { text: 'None', sub: s.year.points === null ? 'We do not know its earning rate' : 'Its points reach no airline' }
      }),
      mark: con.miles, better: 'More miles',
    },
    {
      key: 'fee', label: 'Fee at this spend',
      cells: sides.map((s) => {
        const y = s.year
        if (y.annualFee === null) return { text: NOT_STATED }
        if (y.annualFee === 0) return { text: 'Nothing', sub: 'No annual fee' }
        if (y.waived) return { text: 'Nothing', sub: `${rupees(y.annualFee)} fee waived at ${rupees(y.waiverSpend!)} a year` }
        return { text: rupees(y.annualFee), sub: y.waiverSpend !== null ? `Waived only at ${rupees(y.waiverSpend)} a year` : 'No spend waives it' }
      }),
      mark: con.cost, better: 'Costs less',
    },
    {
      key: 'points', label: 'Points in a year', hint: 'In each bank’s own points',
      cells: sides.map((s) => (s.year.points === null ? { text: NOT_STATED } : { text: formatNumber(s.year.points), sub: `${s.card.pointsName}${s.year.bonusPoints ? `, ${formatNumber(s.year.bonusPoints)} of them from milestones` : ''}` })),
      mark: markBest(sides.map((s) => s.year.points), 'higher'), unlike: true,
    },
  ]

  const scores = sides.map((s) => ('score' in s.rating ? s.rating : null))
  const rating: DiffRow[] = [
    {
      key: 'rating', label: 'Our rating', hint: 'Out of 5, for turning spend into miles and hotel points',
      cells: sides.map((s, i) => (scores[i] ? { text: scores[i]!.score.toFixed(1), bar: scores[i]!.score } : { text: 'Not rated', sub: 'reason' in s.rating ? s.rating.reason : null })),
      mark: markBest(scores.map((x) => (x ? x.score : null)), 'higher'), better: 'Higher rating',
    },
    ...RATING_PART_KEYS.map((k, p): DiffRow => ({
      key: `rating-${k}`, label: RATING.parts[k].label,
      cells: scores.map((x) => (x ? { text: x.parts[p].toFixed(1), bar: x.parts[p] } : { text: '–' })),
      mark: markBest(scores.map((x) => (x ? round1(x.parts[p]) : null)), 'higher'), better: 'Higher',
    })),
  ]

  const fee = sides.map((s) => s.entry?.fee)
  const elig = sides.map((s) => eligibility(s.entry))
  const rows: DiffRow[] = [
    {
      key: 'annual-fee', label: 'Annual fee',
      cells: fee.map((f) => (f ? { text: f.a === 0 ? 'None' : `${rupees(f.a)}${f.g ? ' + GST' : ''}` } : { text: NOT_STATED })),
      mark: markBest(fee.map((f) => f?.a ?? null), 'lower'), better: 'Lower',
    },
    {
      key: 'waiver', label: 'Fee waived at',
      cells: fee.map((f) => (!f ? { text: NOT_STATED } : f.a === 0 ? { text: 'No fee to waive' } : f.w !== undefined ? { text: `${rupees(f.w)} a year` } : { text: f.wt ? 'Not by spend' : 'No waiver', sub: f.wt ?? null })),
      mark: markBest(fee.map((f) => (!f || f.a === 0 ? null : f.w ?? (f.wt ? null : Infinity))), 'lower'), better: 'Easier to waive',
    },
    {
      key: 'earn', label: 'Earns per Rs 100', hint: 'In each bank’s own points',
      cells: sides.map((s) => (s.points100 === null ? { text: NOT_STATED } : { text: perHundredText(s.points100), sub: s.card.pointsName })),
      mark: markBest(sides.map((s) => s.points100), 'higher'), unlike: true,
    },
    {
      key: 'miles100', label: 'Miles per Rs 100', hint: 'At the best airline rate, before any limit',
      cells: sides.map((s) => (s.miles100 ? { text: perHundredText(s.miles100.perHundred), sub: s.miles100.programme.name } : { text: 'None' })),
      mark: markBest(sides.map((s) => (s.miles100 ? Math.round(s.miles100.perHundred * 100) / 100 : s.points100 === null ? null : 0)), 'higher'), better: 'More',
    },
    {
      key: 'lounge-in', label: 'Lounges in India',
      cells: sides.map((s) => loungeCell(s.lounge?.[0] ?? null)),
      mark: markBest(sides.map((s) => (s.lounge ? loungeValue(s.lounge[0]) : null)), 'higher'), better: 'More',
    },
    {
      key: 'lounge-out', label: 'Lounges abroad',
      cells: sides.map((s) => loungeCell(s.lounge?.[1] ?? null)),
      mark: markBest(sides.map((s) => (s.lounge ? loungeValue(s.lounge[1]) : null)), 'higher'), better: 'More',
    },
    {
      key: 'forex', label: 'Foreign-currency markup',
      cells: sides.map((s) => (s.entry?.fx !== undefined ? { text: `${s.entry.fx}%` } : { text: NOT_STATED })),
      mark: markBest(sides.map((s) => s.entry?.fx ?? null), 'lower'), better: 'Lower',
    },
    {
      key: 'milestones', label: 'Milestones', hint: 'Rewards for spend in a year, quarter or month',
      cells: sides.map(milestonesCell),
      mark: sides.every((s) => !s.entry?.ms?.length) ? { best: [], same: true, open: false } : { best: [], same: false, open: true },
      unlike: sides.some((s) => s.entry?.ms?.length),
    },
    {
      key: 'who', label: 'Who can get it', hint: 'The lowest income the bank asks for',
      cells: elig.map((e) => e.cell),
      mark: markBest(elig.map((e) => e.value), 'lower'), better: 'Easier to get',
    },
  ]
  const reach: DiffRow[] = [
    {
      key: 'programmes', label: 'Programmes reached', hint: 'Airlines and hotels its points move to',
      cells: sides.map((s) => ({ text: formatNumber(s.reach.programmes.length), sub: `${formatNumber(s.reach.airlines)} ${s.reach.airlines === 1 ? 'airline' : 'airlines'}, ${formatNumber(s.reach.hotels)} ${s.reach.hotels === 1 ? 'hotel group' : 'hotel groups'}` })),
      mark: markBest(sides.map((s) => s.reach.programmes.length), 'higher'), better: 'More',
    },
    ...ALLIANCE_KEYS.map((a): DiffRow => ({
      key: `alliance-${a}`, label: a,
      cells: sides.map((s) => {
        const n = s.reach.programmes.filter((slug) => index.programme(slug)?.alliance === a).length
        return n ? { text: 'Reached', sub: `${formatNumber(n)} ${n === 1 ? 'programme' : 'programmes'}` } : { text: 'Not reached' }
      }),
      mark: markBest(sides.map((s) => (s.reach.alliances.includes(a) ? 1 : 0)), 'higher'), better: 'Reaches it',
    })),
  ]
  const h: HeadToHead = { sides, contest: con, verdict, year, rating, rows, reach, choose: [] }
  h.choose = chooseIf(h, monthly)
  return h
}

// ---------------------------------------------------------------------------
// Choose this card if
// ---------------------------------------------------------------------------

/** At most this many reasons per card. */
export const CHOOSE_MAX = 4

/**
 * "Choose HDFC Infinia if": for each card, the rows where it alone is better,
 * most telling first, each as a reason in the reader's terms with the figure
 * from the row. A card that is better nowhere gets no reasons.
 */
export function chooseIf(h: HeadToHead, monthly: number): string[][] {
  const all = [...h.year, ...h.rows, ...h.reach]
  const row = (k: string) => all.find((r) => r.key === k)
  const lounge = (l: LoungeLevel | undefined) => (l?.kind === 'unlimited' ? 'unlimited' : l?.kind === 'count' ? `${formatNumber(l.perYear!)} a year` : '')
  const reasons: [string, (i: number) => string | null][] = [
    ['miles', (i) => `you want the most miles from your spend: ${formatNumber(h.sides[i].year.best!.miles)} a year at ${rupees(monthly)} a month`],
    ['fee', (i) => {
      const y = h.sides[i].year
      if (y.annualFee === 0) return 'you want a card with no annual fee'
      if (y.waived) return `you spend ${rupees(y.waiverSpend!)} a year or more: that waives its ${rupees(y.annualFee!)} fee`
      return `you want the cheaper card: ${rupees(y.feePaid!)} a year at your spend`
    }],
    ['waiver', (i) => (soleWinner(h.contest.cost) === i ? null : `you could spend ${rupees(h.sides[i].entry!.fee!.w!)} a year: that waives its fee`)],
    ...ALLIANCE_KEYS.map((a): [string, (i: number) => string | null] => [`alliance-${a}`, () => `you fly ${a}: only it reaches that alliance`]),
    ['programmes', (i) => `you want your points to have more places to go: ${formatNumber(h.sides[i].reach.programmes.length)} programmes`],
    ['lounge-in', (i) => `you want more lounge visits in India: ${lounge(h.sides[i].lounge?.[0])}`],
    ['lounge-out', (i) => `you want more lounge visits abroad: ${lounge(h.sides[i].lounge?.[1])}`],
    ['forex', (i) => `you spend in foreign currency: its markup is ${h.sides[i].entry!.fx}%`],
    ['who', (i) => (h.sides[i].entry?.el?.inv ? null : `you want a card that is easier to get: ${row('who')!.cells[i].text.replace(/^Salaried: /, '')} for salaried applicants`)],
  ]
  return h.sides.map((_, i) => {
    const out: string[] = []
    for (const [key, say] of reasons) {
      const r = row(key)
      if (!r || r.unlike || soleWinner(r.mark) !== i) continue
      // The verdict counts miles that last: a lead an announced change takes away is not a reason to choose.
      if (key === 'miles' && h.contest.milesLater && soleWinner(h.contest.milesLater.mark) !== i) continue
      const text = say(i)
      if (text && !/: $/.test(text)) out.push(text)
      if (out.length >= CHOOSE_MAX) break
    }
    return out
  })
}

/** A short line for a match-up tile: who wins what at the example spend, without the figures. */
export function hookOf(h: HeadToHead): string {
  const c = h.contest
  const per = h.sides.map(() => [] as string[])
  const give = (i: number | null, text: string) => { if (i !== null) per[i].push(text) }
  give(soleWinner(c.milesLater ? c.milesLater.mark : c.miles), 'earns more miles')
  const cw = soleWinner(c.cost)
  const costs = h.sides.map((s) => s.year.feePaid)
  if (cw !== null && !costs.every((x) => x !== null && Math.abs(x - costs[cw]!) < COST_NEAR)) give(cw, 'costs less')
  give(soleWinner(c.reach), 'reaches further')
  const parts = per.map((w, i) => (w.length ? `${h.sides[i].card.shortName} ${list(w)}` : '')).filter(Boolean)
  return parts.length ? `${parts.join('; ')}.` : 'Too close to call.'
}
