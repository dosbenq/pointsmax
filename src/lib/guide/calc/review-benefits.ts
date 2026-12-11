// A card's benefits as a holder would list them: lounges, the foreign-currency
// markup, milestones with what each is worth, welcome and renewal benefits and
// the other perks on record. Each is a short line with its condition; where
// the bank states nothing we say so. Pure: formats facts, computes only the
// milestone worth through the engine's own rates.

import type { DataIndex } from './data'
import type { CardFacts, Milestone } from './facts'
import { formatLakh, formatNumber } from './format'
import { milesPer100 } from './review'

export const NOT_STATED_BY_BANK = 'Not stated by the bank'

export interface BenefitLine {
  term: string
  text: string
  /** A second, quieter line: the condition or what it is worth. */
  note?: string
}

export interface CardBenefits {
  /** True when the bank states perks we can show. */
  stated: boolean
  lounges: BenefitLine[]
  forex: BenefitLine
  milestones: BenefitLine[]
  welcome: BenefitLine[]
  other: BenefitLine[]
}

const WELCOME = /\b(welcome|renewal|on fee|joining|activation|first year|first transaction|on card issuance)\b/i

function rupees(n: number): string {
  return n >= 1_00_000 ? `Rs ${formatLakh(n)}` : `Rs ${formatNumber(n)}`
}

const PERIOD: Record<Milestone['period'], string> = {
  year: 'in a card year', quarter: 'in a calendar quarter', month: 'in a month', once: 'once', other: '',
}

/** "Spend Rs 3 lakh in a card year" (or the bank's reward alone when no spend is stated). */
export function milestoneTerm(m: Milestone): string {
  if (m.spend === null || m.period === 'other') return m.period === 'once' ? 'Once' : 'Milestone'
  return `Spend ${rupees(m.spend)}${PERIOD[m.period] ? ` ${PERIOD[m.period]}` : ''}`
}

/** Drops a leading "Welcome:" and a trailing "(welcome ...)" that the heading already says. */
function cleanWelcome(s: string): string {
  const t = s.replace(/^welcome( and (annual|renewal))?( benefits?| gift)?:\s*/i, '').replace(/\s*\((welcome|welcome and renewal)( benefits?)?\)\s*$/i, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function cardBenefits(index: DataIndex, facts: CardFacts | null, card: string): CardBenefits {
  const c = index.card(card)
  const pointsName = c?.pointsName ?? 'points'
  const perks = facts?.perks && facts.perks.tier !== 'unconfirmed' ? facts.perks : null
  const lounges: BenefitLine[] = [
    { term: 'Lounges in India', text: perks?.loungeDomestic ?? NOT_STATED_BY_BANK },
    { term: 'Lounges abroad', text: perks?.loungeInternational ?? NOT_STATED_BY_BANK },
  ]
  const forex: BenefitLine = {
    term: 'Foreign-currency markup',
    text: perks?.forexMarkup === null || !perks ? NOT_STATED_BY_BANK : perks.forexMarkup === 0 ? 'None' : `${String(perks.forexMarkup)}% of each foreign-currency spend`,
  }

  // What a milestone's points become in the card's best programme, through the engine's rates.
  const best = milesPer100(index, facts, card)
  const top = best.airline ?? best.hotel
  const perPoint = top && top.ratio ? top.ratio[1] / top.ratio[0] : top?.direct ? 1 : null
  const milestones: BenefitLine[] = []
  const welcome: BenefitLine[] = []
  for (const m of facts?.milestones ?? []) {
    const worth = m.bonusPoints !== null
      ? `Worth ${formatNumber(m.bonusPoints)} ${pointsName}${perPoint && top && !top.direct ? `, ${formatNumber(Math.floor(m.bonusPoints * perPoint))} ${top.programme.kind === 'hotel' ? 'points' : 'miles'} in ${top.programme.name}` : ''}`
      : undefined
    const line = { term: milestoneTerm(m), text: cleanWelcome(m.reward ?? 'A reward the bank does not describe in full'), note: worth }
    if (m.period === 'once') welcome.push({ ...line, term: m.spend !== null ? `Spend ${rupees(m.spend)}` : 'Welcome' })
    else milestones.push(line)
  }
  const other: BenefitLine[] = []
  // A perk that repeats a milestone already listed is shown once.
  const words = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? [])
  const repeats = (o: string) => [...welcome, ...milestones].some((w) => {
    const a = words(w.text)
    const b = words(o)
    const shared = [...a].filter((x) => b.has(x)).length
    return a.size > 0 && shared / a.size >= 0.6
  })
  for (const o of perks?.other ?? []) {
    if (repeats(o)) continue
    if (WELCOME.test(o)) welcome.push({ term: /renewal/i.test(o) ? 'Welcome and renewal' : 'Welcome', text: cleanWelcome(o) })
    else other.push({ term: '', text: o })
  }
  return { stated: Boolean(perks), lounges, forex, milestones, welcome, other }
}
