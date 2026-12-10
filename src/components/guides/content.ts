// The guides: their files (src/data/guide/guides/*.json), checked and filled.
// Every number in a guide's prose is a token filled from the engine
// (calc/prose.ts); a file with a loose digit, a token that cannot be filled
// truthfully, an unknown card or programme, or a related guide that does not
// exist fails the build. Server-side only: pages pass the filled text down.
//
// The files also keep the fields the older guide model reads (title, dek,
// category, image, intro, picks), so card and programme pages can still list
// "guides for this card" from it.

import atlas from '@/data/guide/guides/axis-atlas.json'
import burgundy from '@/data/guide/guides/axis-magnus-for-burgundy.json'
import maharaja from '@/data/guide/guides/air-india-maharaja-club.json'
import krisflyer from '@/data/guide/guides/krisflyer.json'
import avios from '@/data/guide/guides/avios.json'
import hotels from '@/data/guide/guides/hotels.json'
import caps from '@/data/guide/guides/caps.json'
import whichAxis from '@/data/guide/guides/which-axis-card.json'
import beforeYouTransfer from '@/data/guide/guides/before-you-transfer.json'
import { allowancesFor, fillProse, hasLooseDigits, termsAt, transfer, type DataIndex } from '@/lib/guide/calc'
import { formatDateLong, formatNumber, perPoint } from '@/lib/guide/calc/format'
import { fractionWords } from './changes'
import { EXAMPLE_POINTS } from '@/lib/guide/client-data'

export type GuideKind = 'change' | 'reach' | 'family' | 'caps' | 'how-to'
export type GuideGroup = 'changing' | 'reach' | 'understand'

export const GROUPS: { id: GuideGroup; title: string; line: string }[] = [
  { id: 'changing', title: 'Changing soon', line: 'Dated changes, worked out before they arrive.' },
  { id: 'reach', title: 'Reach a programme', line: 'Every card that gets you there, ranked by the points it takes.' },
  { id: 'understand', title: 'Understand your card', line: 'Caps, families and the checks before a transfer.' },
]

interface Section { heading: string; body: string[] }

/** A guide file as written (prose with tokens). */
export interface GuideSource {
  slug: string
  title: string
  dek: string
  category: string
  image: string
  intro: string[]
  picks: { card: string; program: string; label: string; body: string }[]
  kind: GuideKind
  group: GuideGroup
  eyebrow: string
  /** "The short answer": the whole answer, before any detail. */
  short: string[]
  /** Cards staged on the index tile and in the hero. */
  stage: string[]
  /** Programme emblems staged beside them. */
  emblems?: string[]
  related: { slug: string; reason: string }[]
  sections?: Section[]
  /** change: the card and the date of its announced rate change. */
  change?: { card: string; effective: string }
  /** reach: the programmes and an example target for each (units in the programme). */
  reach?: { programme: string; target: number }[]
  /** family and caps: the cards compared. */
  cards?: string[]
  /** caps: the card the allowance demo opens on. how-to: the route the check opens on. */
  demo?: { card: string; programme?: string }
  /** how-to: the checks, in order. */
  checks?: { id: string; title: string; body: string[] }[]
  /** how-to: what each bank states about its transfers (no numbers). */
  rules?: { bank: string; items: string[] }[]
}

/** A guide with every token filled. */
export type Guide = Omit<GuideSource, 'title' | 'dek' | 'intro' | 'short' | 'sections' | 'checks' | 'rules' | 'related' | 'picks'> & {
  title: string
  dek: string
  intro: string[]
  short: string[]
  sections: Section[]
  checks: { id: string; title: string; body: string[] }[]
  rules: { bank: string; items: string[] }[]
  related: { slug: string; reason: string; title: string }[]
  picks: GuideSource['picks']
}

export const GUIDE_SOURCES: GuideSource[] = [atlas, burgundy, maharaja, krisflyer, avios, hotels, caps, whichAxis, beforeYouTransfer] as GuideSource[]

export class GuideError extends Error {}

/**
 * Tokens the guides add to the engine's (calc/prose.ts), each filled from the
 * data or the engine and throwing when it cannot be filled truthfully:
 *   {{example}}                        the example balance ("1,00,000")
 *   {{full:card>programme}}            what a full allowance on the route makes at its rate ("60,000"); |after for after the change
 *   {{fraction:card>programme}}        what the announced change does per point ("a quarter as many")
 *   {{time:card>programme}}            the stated transfer time, lower case ("up to 10 working days")
 *   {{fee:card>programme}}             the stated fee ("Rs 199 per transfer")
 *   {{min:card>programme}}             the minimum transfer in card points ("500")
 *   {{sharing:card>programme}}         how many partners share the route's allowance ("18")
 *   {{notice:card>kind}}               the date of a card's announced fee or pooling change ("1 April 2027")
 */
const GUIDE_TOKEN = /\{\{(example|full|fraction|time|fee|min|sharing|notice)(?::([a-z0-9-]+)>([a-z0-9-]+))?(\|after)?\}\}/g

export function fillGuideTokens(index: DataIndex, text: string): string {
  return text.replace(GUIDE_TOKEN, (token, kind: string, card?: string, programme?: string, after?: string) => {
    if (kind === 'example') return formatNumber(EXAMPLE_POINTS)
    if (kind === 'notice') {
      const n = index.data.notices.find((x) => card && x.cards.includes(card) && x.kind === programme)
      if (!n) throw new GuideError(`${token}: no such notice`)
      return formatDateLong(n.effective)
    }
    const route = card && programme ? index.route(card, programme) : undefined
    if (!card || !programme || !route) throw new GuideError(`${token}: no route`)
    const when = after ? route.change?.effective : 'today'
    if (!when) throw new GuideError(`${token}: the route has no announced change`)
    const terms = termsAt(index, route, when)
    if (kind === 'time') {
      if (!route.time) throw new GuideError(`${token}: no stated time`)
      return route.time.charAt(0).toLowerCase() + route.time.slice(1)
    }
    if (kind === 'fee') {
      if (!route.fee) throw new GuideError(`${token}: no stated fee`)
      return route.fee
    }
    if (kind === 'min') {
      if (!route.min?.points) throw new GuideError(`${token}: no stated minimum`)
      return formatNumber(route.min.points)
    }
    if (!terms.ratio) throw new GuideError(`${token}: no rate`)
    const allowance = allowancesFor(route, card, terms.caps).find((a) => a.counts === 'card_points')
    if (kind === 'sharing') {
      if (!allowance) throw new GuideError(`${token}: no allowance`)
      const n = index.routesForCard(card).filter((r) => allowancesFor(r, card, termsAt(index, r, when).caps).some((a) => a.id === allowance.id)).length
      return formatNumber(n)
    }
    if (kind === 'full') {
      if (!allowance) throw new GuideError(`${token}: no allowance`)
      return formatNumber(transfer(index, card, programme, allowance.amount, when).miles)
    }
    // fraction
    const before = termsAt(index, route, 'today').ratio
    const later = route.change ? termsAt(index, route, route.change.effective).ratio : null
    const words = before && later ? fractionWords(perPoint(later) / perPoint(before)) : null
    if (!words) throw new GuideError(`${token}: no announced change of rate`)
    return words
  })
}

/** Every prose string in a guide, with where it is (for error messages and tests). */
export function proseOf(g: GuideSource): [string, string][] {
  const out: [string, string][] = [['title', g.title], ['dek', g.dek], ['eyebrow', g.eyebrow]]
  g.intro.forEach((t, i) => out.push([`intro[${i}]`, t]))
  g.short.forEach((t, i) => out.push([`short[${i}]`, t]))
  g.picks.forEach((p, i) => out.push([`picks[${i}].label`, p.label], [`picks[${i}].body`, p.body]))
  g.related.forEach((r, i) => out.push([`related[${i}].reason`, r.reason]))
  ;(g.sections ?? []).forEach((s, i) => { out.push([`sections[${i}].heading`, s.heading]); s.body.forEach((t, j) => out.push([`sections[${i}].body[${j}]`, t])) })
  ;(g.checks ?? []).forEach((c, i) => { out.push([`checks[${i}].title`, c.title]); c.body.forEach((t, j) => out.push([`checks[${i}].body[${j}]`, t])) })
  ;(g.rules ?? []).forEach((r, i) => r.items.forEach((t, j) => out.push([`rules[${i}].items[${j}]`, t])))
  return out
}

/** Checks one guide against the data; throws GuideError with the guide and the field. */
export function checkGuide(index: DataIndex, g: GuideSource, all: GuideSource[] = GUIDE_SOURCES): void {
  const fail = (msg: string): never => { throw new GuideError(`guide ${g.slug}: ${msg}`) }
  for (const [where, text] of proseOf(g)) {
    if (hasLooseDigits(text)) fail(`${where} has a number outside a token`)
    if (/[—–]/.test(text)) fail(`${where} has a dash; use a colon or a comma`)
    try { fillProse(index, fillGuideTokens(index, text), EXAMPLE_POINTS) } catch (e) { fail(`${where}: ${(e as Error).message}`) }
  }
  // The older model fills only dates in titles and decks, which other pages show.
  for (const [where, text] of [['title', g.title], ['dek', g.dek]] as const) {
    if (/\{\{(?!date:)/.test(text)) fail(`${where} may use only {{date:...}} tokens`)
  }
  const cards = [...g.stage, ...g.picks.map((p) => p.card), ...(g.cards ?? []), ...(g.change ? [g.change.card] : []), ...(g.demo ? [g.demo.card] : [])]
  for (const c of cards) if (!index.card(c)) fail(`unknown card ${c}`)
  const progs = [...(g.emblems ?? []), ...g.picks.map((p) => p.program), ...(g.reach ?? []).map((r) => r.programme), ...(g.demo?.programme ? [g.demo.programme] : [])]
  for (const p of progs) if (!index.programme(p)) fail(`unknown programme ${p}`)
  for (const p of g.picks) if (!index.route(p.card, p.program)) fail(`no route ${p.card} > ${p.program}`)
  for (const r of g.related) if (r.slug === g.slug || !all.some((x) => x.slug === r.slug)) fail(`related guide ${r.slug} does not exist`)
  if (g.kind === 'change' && (!g.change || !index.routesForCard(g.change.card).some((r) => r.change?.effective === g.change!.effective))) fail('change guide names no announced rate change')
  if (g.kind === 'reach' && !(g.reach && g.reach.length)) fail('reach guide names no programme')
  if ((g.kind === 'family' || g.kind === 'caps') && !(g.cards && g.cards.length > 1)) fail('needs at least two cards')
  if (g.kind === 'how-to' && !(g.checks && g.checks.length)) fail('how-to guide has no checks')
}

/** The guide with its prose filled from the engine. */
export function fillGuide(index: DataIndex, g: GuideSource, all: GuideSource[] = GUIDE_SOURCES): Guide {
  checkGuide(index, g, all)
  const f = (t: string) => fillProse(index, fillGuideTokens(index, t), EXAMPLE_POINTS)
  return {
    ...g,
    title: f(g.title),
    dek: f(g.dek),
    eyebrow: f(g.eyebrow),
    intro: g.intro.map(f),
    short: g.short.map(f),
    sections: (g.sections ?? []).map((s) => ({ heading: f(s.heading), body: s.body.map(f) })),
    checks: (g.checks ?? []).map((c) => ({ ...c, title: f(c.title), body: c.body.map(f) })),
    rules: (g.rules ?? []).map((r) => ({ bank: r.bank, items: r.items.map(f) })),
    picks: g.picks.map((p) => ({ ...p, label: f(p.label), body: f(p.body) })),
    related: g.related.map((r) => ({ slug: r.slug, reason: f(r.reason), title: f(all.find((x) => x.slug === r.slug)!.title) })),
  }
}

export function allGuides(index: DataIndex): Guide[] {
  return GUIDE_SOURCES.map((g) => fillGuide(index, g))
}

export function guideBySlug(index: DataIndex, slug: string): Guide | null {
  const g = GUIDE_SOURCES.find((x) => x.slug === slug)
  return g ? fillGuide(index, g) : null
}
