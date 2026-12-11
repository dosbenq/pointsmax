// What a bank's page says, computed from the data: how its transfers work in
// a few plain sentences, its cards by reach, and the programmes it reaches.
// Pure; tested in banks.test.ts. Every number is from the engine or a count
// of the data.

import {
  allowancesForCard, bankShortName, bankStats, formatDate, formatNumber, maxDays, numberWord,
  type ClientCard, type ClientProgramme, type DataIndex,
} from '@/lib/guide/calc'
import { reachedProgrammes } from '@/lib/seo/og-content'
import { announcedChanges, eventLabel } from '@/components/changes/model'
import { GROUP_ORDER, groupOf, listNames, type GroupName } from '@/components/compare/model'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "How {bank} transfers work": a few sentences from the data, in order. */
export function bankHowItWorks(index: DataIndex, bank: string): string[] {
  const b = index.bank(bank)
  if (!b) return []
  const short = bankShortName(b.name)
  const stats = bankStats(index, bank)
  const cards = index.cards.filter((c) => c.bank === bank)
  const moving = cards.filter((c) => reachedProgrammes(index, c.slug).length > 0)
  if (moving.length === 0) return [`None of the ${short} cards we track move points to an airline or hotel programme.`]
  const out: string[] = []

  const reach = stats.programmes === 1 ? 'one programme between them' : `${formatNumber(stats.programmes)} programmes between them`
  const who = moving.length === cards.length
    ? (cards.length === 1 ? `The one ${short} card we track moves` : cards.length === 2 ? `Both ${short} cards we track move` : `All ${formatNumber(cards.length)} ${short} cards we track move`)
    : `${formatNumber(moving.length)} of the ${formatNumber(cards.length)} ${short} cards we track move`
  const currencies = [...new Set(moving.map((c) => c.pointsName))]
  out.push(`${who} points to airline or hotel programmes, ${reach}. ${currencies.length === 1 ? `They earn ${currencies[0]}.` : `Depending on the card, they earn ${listNames(currencies)}.`}`)

  const allowances = moving.flatMap((c) => allowancesForCard(index, c.slug))
  const shared = allowances.filter((a) => a.allowance.shared && a.programmes.length >= 2)
  const groups = new Set(shared.map((a) => a.allowance.group).filter(Boolean))
  if (groups.size >= 2) {
    out.push(`Partners sit in ${numberWord(groups.size)} groups, and each card has one yearly limit per group that every partner in it shares, so a transfer to one partner leaves less for the rest of its group.`)
  } else if (shared.length) {
    const a = shared[0].allowance
    const withShared = new Set(shared.map((x) => x.allowance.card)).size
    const period = a.period === 'month' ? 'monthly' : 'yearly'
    out.push(withShared >= moving.length
      ? `Each card has one ${period} limit${a.sharedWith ? `, shared by ${a.sharedWith}` : ''}.`
      : `On ${numberWord(withShared)} of these cards, transfers draw on a ${period} limit${a.sharedWith ? ` shared by ${a.sharedWith}` : ''}; the others state none.`)
  } else {
    const routes = index.data.routes.filter((r) => r.bank === bank && r.tier !== 'unconfirmed')
    const noMax = routes.filter((r) => r.caps !== null && r.caps.length === 0).length
    const capped = routes.filter((r) => (index.capTerms(r.caps) ?? []).some((c) => c.period !== 'transaction')).length
    if (routes.length && noMax === routes.length) out.push('The bank states no maximum on any of these transfers.')
    else if (capped > 0) out.push(`${cap(numberWord(capped))} of ${formatNumber(routes.length)} routes carry a limit of their own; the rest state none.`)
    else out.push('No yearly or monthly limit is stated on any of these transfers.')
  }

  const routes = index.data.routes.filter((r) => r.bank === bank && r.tier !== 'unconfirmed')
  const days = routes.map((r) => maxDays(r.time)).filter((d): d is number => d !== null)
  const bits: string[] = []
  if (days.length) {
    const hi = Math.max(...days)
    const lo = Math.min(...days)
    bits.push(hi <= 1 ? 'Transfers arrive within a day' : lo <= 1 ? `Transfers arrive within a day to some partners and can take up to ${formatNumber(Math.ceil(hi))} days to others` : `Transfers can take up to ${formatNumber(Math.ceil(hi))} days`)
    if (days.length < routes.length) bits[0] += `; for ${days.length * 2 < routes.length ? 'most' : 'some'} partners the bank states no time`
  } else {
    bits.push('The bank states no transfer time')
  }
  out.push(`${bits.join('')}.`)

  const reported = stats.reported / Math.max(1, stats.confirmed + stats.reported)
  if (stats.reported === 0 && stats.confirmed > 0) out.push('Every rate here is published by the bank.')
  else if (reported > 0.5) out.push('Most of these rates are reported rather than published by the bank, and carry the Reported mark.')
  else if (stats.reported > 0) out.push(`Most rates are published by the bank; ${formatNumber(stats.reported)} card-to-programme ${stats.reported === 1 ? 'route is' : 'routes are'} reported, and carry the Reported mark.`)

  const changes = bankChanges(index, bank)
  if (changes.length) {
    const KIND = { transfer: 'transfer rates', pooling: 'combining points', fee: 'annual fees' } as const
    const kinds = [...new Set(changes.map((e) => KIND[e.kind]))]
    out.push(`${short} has announced ${changes.length === 1 ? `a change to ${eventLabel(index, changes[0])}` : `changes to ${listNames(kinds)}`}, the first on ${formatDate(changes[0].effective)}.`)
  }
  return out
}

/** The bank's announced changes, soonest first. */
export function bankChanges(index: DataIndex, bank: string) {
  return announcedChanges(index).filter((e) => e.cards.some((c) => index.card(c)?.bank === bank))
}

/** The bank's cards, the widest reach first (featured cards first at equal reach). */
export function bankCards(index: DataIndex, bank: string): { card: ClientCard; programmes: number }[] {
  return index.cards
    .map((card, i) => ({ card, i }))
    .filter(({ card }) => card.bank === bank)
    .map(({ card, i }) => ({ card, i, programmes: reachedProgrammes(index, card.slug).length }))
    .sort((a, b) => b.programmes - a.programmes || Number(b.card.featured) - Number(a.card.featured) || a.i - b.i)
    .map(({ card, programmes }) => ({ card, programmes }))
}

/** The programmes any of the bank's cards reaches with a rate, by group then name, with how many of its cards reach each. */
export function bankProgrammes(index: DataIndex, bank: string): { group: GroupName; programmes: { programme: ClientProgramme; cards: number }[] }[] {
  const routes = index.data.routes.filter((r) => r.bank === bank && r.tier !== 'unconfirmed')
  const byProgramme = new Map<string, Set<string>>()
  for (const r of routes) for (const c of r.cards) if (index.card(c)) byProgramme.set(r.programme, (byProgramme.get(r.programme) ?? new Set()).add(c))
  const list = [...byProgramme.entries()].flatMap(([slug, cards]) => {
    const programme = index.programme(slug)
    return programme ? [{ programme, cards: cards.size }] : []
  })
  const name = (p: ClientProgramme) => p.name.replace(/^the\s+/i, '')
  return GROUP_ORDER.map((group) => ({
    group,
    programmes: list.filter((x) => groupOf(x.programme) === group).sort((a, b) => name(a.programme).localeCompare(name(b.programme))),
  })).filter((g) => g.programmes.length)
}
