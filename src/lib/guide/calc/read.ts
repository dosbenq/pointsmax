// "Your wallet, read": one sentence that characterises the wallet and a second
// line naming its gap, plus the one-line reason for each suggestion.
// Deterministic templates over computed facts; nothing here is invented, and
// the headline needs no digits.

import type { DataIndex } from './data'
import { formatNumber, ratioText } from './format'
import type { AllianceName, Suggestion, WalletInsights } from './wallet'

export interface WalletRead {
  headline: string
  gap: string
}

/** "HDFC", "Axis", "Amex", "SBI Card", "Kotak", "ICICI": the name people use. */
export function bankShortName(name: string): string {
  if (/american express/i.test(name)) return 'Amex'
  return name.replace(/\s+Mahindra Bank$/i, '').replace(/\s+Bank$/i, '').trim()
}

/** "an Axis", "an HDFC", "a Kotak", "an SBI Card". Acronyms are read letter by letter. */
export function withArticle(word: string): string {
  const first = word.split(/\s+/)[0]
  const acronym = first.length > 1 && first === first.toUpperCase()
  const vowelSound = acronym ? /^[AEFHILMNORSX]/.test(first) : /^[AEIOU]/i.test(first)
  return `${vowelSound ? 'an' : 'a'} ${word}`
}

/**
 * Capitalises a sentence. The oneworld alliance styles its name in lower case,
 * so it never starts a sentence: "oneworld is covered" becomes "The oneworld
 * alliance is covered" (the templates below avoid it where they can).
 */
export function capitalise(s: string): string {
  if (/^oneworld\b/.test(s)) return `The oneworld alliance${s.slice('oneworld'.length)}`
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** A trait is a category of programmes the wallet reaches: an alliance, unaligned airlines, or hotels. */
export type Trait = 'Star Alliance' | 'oneworld' | 'SkyTeam' | 'unaligned airlines' | 'hotels'

/** The top trait is "heavy" when it reaches at least this many times the second's programmes. */
export const HEAVY_RATIO = 2
/** A category is "covered" when the wallet reaches at least this share of its programmes. */
export const COVERED_SHARE = 0.5

const ALLIANCE_TRAIT: Record<AllianceName, Trait> = { 'Star Alliance': 'Star Alliance', oneworld: 'oneworld', SkyTeam: 'SkyTeam', Unaligned: 'unaligned airlines' }

/** Programmes reached per trait, most first (ties keep a fixed order: alliances, then unaligned, then hotels). */
export function traits(ins: WalletInsights): { trait: Trait; reached: number; total: number }[] {
  const list = [
    ...ins.alliances.map((a) => ({ trait: ALLIANCE_TRAIT[a.alliance], reached: a.reached, total: a.total })),
    { trait: 'hotels' as Trait, reached: ins.programmes.hotels, total: ins.programmes.totalHotels },
  ]
  return list.filter((t) => t.total > 0).sort((a, b) => b.reached - a.reached)
}

/** "Star Alliance heavy", or the top two traits: "Star Alliance and hotels". */
function lean(ins: WalletInsights): string {
  const [first, second] = traits(ins).filter((t) => t.reached > 0)
  if (!second || first.reached >= HEAVY_RATIO * second.reached) return first.trait === 'oneworld' ? 'heavy on oneworld' : `${first.trait} heavy`
  // oneworld never leads a sentence: name the other trait first.
  return first.trait === 'oneworld' ? `${second.trait} and oneworld` : `${first.trait} and ${second.trait}`
}

/** ", with an Axis habit" (one bank holds two or more cards and leads), ", from a single Axis card", or ", from all over the map". */
function bankClause(index: DataIndex, ins: WalletInsights): string {
  if (ins.cards.length === 1) {
    const card = ins.cards[0]
    const bank = bankShortName(index.bank(card.bank)?.name ?? card.bank)
    return `, from a single ${/\bcard$/i.test(bank) ? bank : `${bank} card`}`
  }
  if (ins.signatureBank) return `, with ${withArticle(bankShortName(ins.signatureBank.name))} habit`
  return ', from all over the map'
}

const verb = (names: string[]) => (names.length > 1 || names[0] === 'hotels' || names[0] === 'unaligned airlines' ? 'are' : 'is')

/** The second line: what is covered, then the thinnest category (the three alliances and hotels). */
function gapLine(ins: WalletInsights): string {
  const cats = traits(ins).filter((t) => t.trait !== 'unaligned airlines')
  const share = (t: { reached: number; total: number }) => t.reached / t.total
  const thin = [...cats].sort((a, b) => share(a) - share(b) || a.total - b.total)[0]
  if (!thin) return 'Airlines and hotels are both in reach.'
  if (share(thin) >= COVERED_SHARE) return 'Every alliance is covered, and hotels too.'
  const covered = cats.filter((t) => t !== thin && share(t) >= COVERED_SHARE).sort((a, b) => share(b) - share(a)).slice(0, 2).map((t) => t.trait)
  if (covered.length === 2 && covered[0] === 'oneworld') covered.reverse()
  const weakness = thin.reached === 0 ? `${thin.trait} ${verb([thin.trait])} out of reach` : `${thin.trait} ${verb([thin.trait])} the thinnest`
  if (covered.length === 0) return `${capitalise(weakness)}.`
  return `${capitalise(covered.join(' and '))} ${verb(covered)} covered; ${weakness}.`
}

/**
 * Headline and gap line for the wallet, from computed facts only:
 * "{top trait} heavy" or "{trait} and {trait}", then a bank clause.
 * "Star Alliance heavy, with an Axis habit." / "Hotels are covered; SkyTeam is the thinnest."
 */
export function readWallet(index: DataIndex, ins: WalletInsights): WalletRead {
  if (ins.cards.length === 0) return { headline: 'An empty wallet, ready for its first card.', gap: 'Add a card to see where its points can go.' }
  if (ins.programmes.reached === 0) {
    return {
      headline: ins.cards.length === 1 ? 'A card that keeps its points at home.' : 'Cards that keep their points at home.',
      gap: 'None of these cards has a confirmed or reported transfer to an airline or hotel programme.',
    }
  }
  return { headline: capitalise(`${lean(ins)}${bankClause(index, ins)}.`), gap: gapLine(ins) }
}

/** The tracked label over a suggestion. */
export const SUGGESTION_LABEL: Record<Suggestion['kind'], string> = {
  alliance: 'Fills an alliance',
  programme: 'Reaches a programme',
  cap: 'Lifts a cap',
}

/**
 * The one-line reason under a suggestion, worded by its evidence: an alliance
 * at zero ("Nothing in your wallet reaches SkyTeam yet") reads differently
 * from a thin one ("For SkyTeam, the alliance your wallet covers least").
 */
export function suggestionReason(index: DataIndex, s: Suggestion): string {
  const g = s.gap
  const filler = g.fillers.find((f) => f.card === s.card)
  const name = (slug: string) => index.programme(slug)?.name ?? slug
  if (g.kind === 'alliance') {
    const n = filler?.programmes.length ?? 0
    const adds = n === 1 ? `It reaches ${name(filler?.programmes[0] ?? '')}.` : `It reaches ${formatNumber(n)} of its programmes.`
    return g.level === 'none' ? `Nothing in your wallet reaches ${g.alliance} yet. ${adds}` : `For ${g.alliance}, the alliance your wallet covers least. ${adds}`
  }
  if (g.kind === 'programme') {
    const rate = filler?.ratio ? ` at ${ratioText(filler.ratio)}` : ''
    return g.reason === 'unreached'
      ? `Your wallet cannot reach ${name(g.programme)}; this card reaches it${rate}.`
      : `Your best rate to ${name(g.programme)} is ${g.current ? ratioText(g.current) : 'low'}; this card transfers${rate || ' at a better rate'}.`
  }
  const n = filler?.programmes.length ?? 0
  return n === 1
    ? `No stated maximum on transfers to ${name(filler?.programmes[0] ?? '')}, which your tightest cap limits.`
    : `No stated maximum on ${formatNumber(n)} of the programmes your tightest cap limits.`
}
