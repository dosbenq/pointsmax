// How cards relate to each other and what a bank or programme page can say:
// route overlap ("reaches the same programmes"), computed stats, and FAQ
// entries answered from the data.

import type { DataIndex } from './data'
import { formatDate, formatNumber, perPoint, ratioText, unitWord } from './format'
import { pointsNeeded } from './reverse'
import { termsAt, transfer } from './transfer'
import type { Ratio, Tier, When } from './types'

function numbered(index: DataIndex, card: string, when: When): Map<string, { ratio: Ratio; tier: Tier }> {
  const map = new Map<string, { ratio: Ratio; tier: Tier }>()
  for (const r of index.routesForCard(card)) {
    const t = termsAt(index, r, when)
    if (t.ratio) map.set(r.programme, { ratio: t.ratio, tier: r.tier })
  }
  return map
}

/** Share of a card's programmes another card also reaches, for the overlap grades. */
export const OVERLAP_NEAR = 0.9
export const OVERLAP_CLOSE = 0.66
export const OVERLAP_PARTIAL = 0.33

export interface Overlap {
  card: string
  other: string
  /** Programmes both reach with a number. */
  shared: string[]
  /** Share of `card`'s programmes that `other` reaches too. */
  share: number
  grade: 'Near-identical reach' | 'Close' | 'Partial' | null
  /** Shared programmes where `other` has a better rate, confirmed (or reported against reported). */
  better: string[]
  /** Programmes only `other` reaches. */
  adds: string[]
}

export function overlap(index: DataIndex, card: string, other: string, when: When = 'today'): Overlap {
  const a = numbered(index, card, when)
  const b = numbered(index, other, when)
  const shared = [...a.keys()].filter((p) => b.has(p))
  const share = a.size ? shared.length / a.size : 0
  const grade = share >= OVERLAP_NEAR ? 'Near-identical reach' : share >= OVERLAP_CLOSE ? 'Close' : share >= OVERLAP_PARTIAL ? 'Partial' : null
  const better = shared.filter((p) => {
    const x = a.get(p)
    const y = b.get(p)
    if (!x || !y) return false
    // A reported rate is never called better than a confirmed one.
    if (y.tier === 'reported' && x.tier === 'confirmed') return false
    return perPoint(y.ratio) > perPoint(x.ratio)
  })
  return { card, other, shared, share, grade, better, adds: [...b.keys()].filter((p) => !a.has(p)) }
}

/** Other cards ranked by how much of this card's reach they share (graded ones only). */
export function similarCards(index: DataIndex, card: string, when: When = 'today', limit = 6): Overlap[] {
  return index.cards
    .filter((c) => c.slug !== card)
    .map((c) => overlap(index, card, c.slug, when))
    .filter((o) => o.grade)
    .sort((x, y) => y.share - x.share || y.better.length - x.better.length || y.shared.length - x.shared.length)
    .slice(0, limit)
}

export interface BankStats {
  bank: string
  cards: number
  cardsThatTransfer: number
  programmes: number
  airlines: number
  hotels: number
  routes: number
  confirmed: number
  reported: number
  unconfirmed: number
  /** Card-to-programme routes with a yearly or monthly cap. */
  capped: number
  changes: number
}

export function bankStats(index: DataIndex, bank: string): BankStats {
  const cards = index.cards.filter((c) => c.bank === bank)
  const routes = index.data.routes.filter((r) => r.bank === bank)
  const pairs = routes.flatMap((r) => r.cards.map(() => r))
  const progs = new Set(routes.filter((r) => r.tier !== 'unconfirmed').map((r) => r.programme))
  return {
    bank,
    cards: cards.length,
    cardsThatTransfer: cards.filter((c) => index.routesForCard(c.slug).length > 0).length,
    programmes: progs.size,
    airlines: [...progs].filter((p) => index.programme(p)?.kind === 'airline').length,
    hotels: [...progs].filter((p) => index.programme(p)?.kind === 'hotel').length,
    routes: pairs.length,
    confirmed: pairs.filter((r) => r.tier === 'confirmed').length,
    reported: pairs.filter((r) => r.tier === 'reported').length,
    unconfirmed: pairs.filter((r) => r.tier === 'unconfirmed').length,
    capped: pairs.filter((r) => (index.capTerms(r.caps) ?? []).some((c) => c.period !== 'transaction')).length,
    changes: index.data.notices.filter((n) => n.cards.some((c) => cards.some((x) => x.slug === c))).length,
  }
}

export interface ProgrammeStats {
  programme: string
  cards: number
  banks: number
  confirmedCards: number
  /** Cards whose route states no maximum. */
  noMaximum: number
  /** The fewest points that get `target` units in, and from which card. */
  cheapest: { card: string; points: number; tier: Tier } | null
}

export function programmeStats(index: DataIndex, programme: string, target: number, when: When = 'today'): ProgrammeStats {
  const routes = index.routesForProgramme(programme)
  const cards = routes.flatMap((r) => r.cards.map((c) => ({ c, r })))
  let cheapest: ProgrammeStats['cheapest'] = null
  for (const { c, r } of cards) {
    const n = pointsNeeded(index, c, programme, target, when)
    if (n.status !== 'ok' || !n.reachable) continue
    if (!cheapest || n.pointsNeeded < cheapest.points || (n.pointsNeeded === cheapest.points && r.tier === 'confirmed' && cheapest.tier !== 'confirmed')) cheapest = { card: c, points: n.pointsNeeded, tier: r.tier }
  }
  return {
    programme,
    cards: cards.length,
    banks: new Set(routes.map((r) => r.bank)).size,
    confirmedCards: cards.filter((x) => x.r.tier === 'confirmed').length,
    noMaximum: cards.filter((x) => x.r.caps !== null && x.r.caps.length === 0).length,
    cheapest,
  }
}

export interface Faq {
  question: string
  answer: string
}

/** Questions a card page answers, each answered from the data (numbers from the engine). */
export function cardFaq(index: DataIndex, card: string, examplePoints: number): Faq[] {
  const c = index.card(card)
  if (!c) return []
  const routes = index.routesForCard(card)
  const progs = routes.filter((r) => r.tier !== 'unconfirmed').map((r) => index.programme(r.programme)?.name ?? r.programme)
  const out: Faq[] = []
  out.push({
    question: `Which airline and hotel programmes do ${c.name} ${c.pointsName} transfer to?`,
    answer: progs.length ? `${formatNumber(progs.length)}: ${progs.join(', ')}.` : `We found no airline or hotel programme that ${c.pointsName} from this card transfer to.`,
  })
  const tierRank = (t: Tier) => (t === 'confirmed' ? 0 : 1)
  const best = routes
    .filter((r) => r.kind === 'airline' && r.ratio)
    .map((r) => ({ r, miles: transfer(index, card, r.programme, examplePoints).miles }))
    .sort((a, b) => perPoint(b.r.ratio as Ratio) - perPoint(a.r.ratio as Ratio) || tierRank(a.r.tier) - tierRank(b.r.tier) || b.miles - a.miles)[0]?.r
  if (best && best.ratio) {
    const r = transfer(index, card, best.programme, examplePoints)
    const name = index.programme(best.programme)?.name ?? best.programme
    out.push({
      question: `What is the best airline transfer rate on ${c.name}?`,
      answer: `${ratioText(best.ratio)} to ${name}${best.tier === 'reported' ? ' (reported, not published by the bank)' : ''}. ${formatNumber(r.pointsUsed)} ${c.pointsName} become ${formatNumber(r.miles)} ${unitWord('airline', r.miles)}${r.pointsUsed < examplePoints ? `, the most its cap allows, not ${formatNumber(examplePoints)}` : ''}.`,
    })
  }
  for (const n of index.notices(card).filter((x) => x.kind === 'transfer')) {
    out.push({ question: `What changes on ${c.name} from ${formatDate(n.effective)}?`, answer: n.text })
  }
  return out
}

/** FAQPage structured data for a page's FAQ entries. */
export function faqJsonLd(faqs: Faq[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  }
}
