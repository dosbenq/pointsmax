// American cash back cards and what a month of spending earns on each. Only
// cards that pay in dollars, so nothing rests on what a point is worth. Rates
// and fees are the issuers' own, checked 1 January 2027. Pure; cents.

import type { CardFaceData } from '@/components/ui/CardFace'

export type UsSpend = 'groceries' | 'dining' | 'gas' | 'transit' | 'travel' | 'streaming' | 'online' | 'drugstores' | 'other'

export const US_SPENDS: { id: UsSpend; name: string }[] = [
  { id: 'groceries', name: 'Groceries' },
  { id: 'dining', name: 'Eating out' },
  { id: 'gas', name: 'Gas' },
  { id: 'transit', name: 'Transit and rideshare' },
  { id: 'online', name: 'Online shopping' },
  { id: 'travel', name: 'Travel' },
  { id: 'streaming', name: 'Streaming' },
  { id: 'drugstores', name: 'Drugstores' },
  { id: 'other', name: 'Everything else' },
]
export type UsMix = Record<UsSpend, number>

interface Rate {
  kinds: UsSpend[]
  rate: number
  /** The most spending a year that earns it; the rest earns the card's plain rate. */
  cap?: number
}
export interface UsCard {
  id: string
  name: string
  face: CardFaceData
  fee: number
  plain: number
  rates: Rate[]
  /** One kind of these, the one that pays most, earns this instead. */
  choice?: Rate
  /** `rates` and `choice` share this much spending a year. */
  shared?: number
  /** What the numbers leave out. */
  note: string
  url: string
}

const k = (n: number): number => n * 100
const face = (slug: string, name: string, bankSlug: string, bankName: string): CardFaceData => ({ slug, name, bankSlug, bankName, art: null })

export const US_CARDS: UsCard[] = [
  { id: 'bcp', name: 'Blue Cash Preferred', face: face('us-blue-cash-preferred', 'Blue Cash Preferred', 'amex', 'American Express'), fee: k(95), plain: 0.01, rates: [{ kinds: ['groceries'], rate: 0.06, cap: k(6000) }, { kinds: ['streaming'], rate: 0.06 }, { kinds: ['gas', 'transit'], rate: 0.03 }], note: 'No fee in the first year. Groceries mean US supermarkets, not Target, Walmart or warehouse clubs.', url: 'https://www.americanexpress.com/us/credit-cards/card/blue-cash-preferred/' },
  { id: 'bce', name: 'Blue Cash Everyday', face: face('us-blue-cash-everyday', 'Blue Cash Everyday', 'amex', 'American Express'), fee: 0, plain: 0.01, rates: [{ kinds: ['groceries'], rate: 0.03, cap: k(6000) }, { kinds: ['online'], rate: 0.03, cap: k(6000) }, { kinds: ['gas'], rate: 0.03, cap: k(6000) }], note: 'Groceries mean US supermarkets, not Target, Walmart or warehouse clubs.', url: 'https://www.americanexpress.com/us/credit-cards/card/blue-cash-everyday/' },
  { id: 'savor', name: 'Savor', face: face('us-savor', 'Savor', 'capital-one', 'Capital One'), fee: 0, plain: 0.01, rates: [{ kinds: ['groceries', 'dining', 'streaming'], rate: 0.03 }], note: 'Also 3% on entertainment. Groceries leave out Target and Walmart.', url: 'https://www.capitalone.com/credit-cards/savor-cash-rewards/' },
  { id: 'cfu', name: 'Freedom Unlimited', face: face('us-freedom-unlimited', 'Freedom Unlimited', 'chase', 'Chase'), fee: 0, plain: 0.015, rates: [{ kinds: ['dining', 'drugstores'], rate: 0.03 }], note: 'Also 5% on trips booked through Chase Travel.', url: 'https://creditcards.chase.com/cash-back-credit-cards/freedom/unlimited' },
  { id: 'custom', name: 'Custom Cash', face: face('us-custom-cash', 'Custom Cash', 'citi', 'Citi'), fee: 0, plain: 0.01, rates: [], choice: { kinds: ['groceries', 'dining', 'gas', 'transit', 'travel', 'streaming', 'drugstores'], rate: 0.05, cap: k(500) * 12 }, note: '5% goes to the kind you spend most on, up to $500 a month.', url: 'https://www.citi.com/credit-cards/citi-custom-cash-credit-card' },
  { id: 'bofa', name: 'Customized Cash', face: face('us-customized-cash', 'Customized Cash', 'bank-of-america', 'Bank of America'), fee: 0, plain: 0.01, rates: [{ kinds: ['groceries'], rate: 0.02 }], choice: { kinds: ['gas', 'online', 'dining', 'travel', 'drugstores'], rate: 0.03 }, shared: k(10_000), note: '3% on one kind you choose. 3% and 2% share $2,500 a quarter.', url: 'https://www.bankofamerica.com/credit-cards/products/cash-back-credit-card/' },
  { id: 'double', name: 'Double Cash', face: face('us-double-cash', 'Double Cash', 'citi', 'Citi'), fee: 0, plain: 0.02, rates: [], note: 'Half when you buy, half when you pay the bill.', url: 'https://www.citi.com/doublecash' },
  { id: 'active', name: 'Active Cash', face: face('us-active-cash', 'Active Cash', 'wells-fargo', 'Wells Fargo'), fee: 0, plain: 0.02, rates: [], note: '', url: 'https://creditcards.wellsfargo.com/cards/active-cash-view-details/' },
]

const IDS = US_SPENDS.map((s) => s.id)
export const NO_SPEND: UsMix = Object.fromEntries(IDS.map((id) => [id, 0])) as UsMix

/** Our guess at how a month on cards is split, until it is known. */
const GUESS: UsMix = { groceries: 0.22, dining: 0.18, gas: 0.08, transit: 0.04, online: 0.14, travel: 0.08, streaming: 0.03, drugstores: 0.03, other: 0.2 }
export const guessMix = (total: number): UsMix => {
  const mix = Object.fromEntries(IDS.map((id) => [id, Math.round((total * GUESS[id]) / 500) * 500])) as UsMix
  return { ...mix, other: Math.max(0, mix.other + total - IDS.reduce((n, id) => n + mix[id], 0)) }
}

export interface UsEarn {
  /** Cash back a year, by kind. */
  kinds: UsMix
  back: number
  fee: number
  net: number
  /** The kind a card with a choice was given. */
  chose: UsSpend | null
}

/** A year of the same month on one card, with its choice made the best way. */
export function usEarn(card: UsCard, mix: UsMix): UsEarn {
  const one = (chose: UsSpend | null): UsEarn => {
    const kinds = { ...NO_SPEND }
    const rules = [...(chose && card.choice ? [{ ...card.choice, kinds: [chose] }] : []), ...card.rates]
    let room = card.shared ?? Infinity
    const left = Object.fromEntries(IDS.map((id) => [id, mix[id] * 12])) as UsMix
    for (const r of rules) {
      let cap = r.cap ?? Infinity
      for (const id of r.kinds) {
        const n = Math.min(left[id], cap, room)
        kinds[id] += n * r.rate
        left[id] -= n
        cap -= n
        room -= n
      }
    }
    for (const id of IDS) kinds[id] = Math.round(kinds[id] + left[id] * card.plain)
    const back = IDS.reduce((n, id) => n + kinds[id], 0)
    return { kinds, back, fee: card.fee, net: back - card.fee, chose }
  }
  if (!card.choice) return one(null)
  // Citi gives its 5% to the kind with the most spending, whichever pays best.
  const open = card.id === 'custom' ? [...card.choice.kinds].sort((a, b) => mix[b] - mix[a]).slice(0, 1) : card.choice.kinds
  return open.map(one).reduce((a, b) => (b.back > a.back ? b : a))
}

export interface Pair {
  cards: [UsCard, UsCard]
  /** Which of the two pays for each kind. */
  by: Record<UsSpend, 0 | 1>
  net: number
}

/** The two cards that leave the most together, each kind of spending on one of them. `must`: cards one of the two has to be. */
export function bestPair(mix: UsMix, must: UsCard[] = []): Pair {
  const used = IDS.filter((id) => mix[id] > 0)
  let best: Pair | null = null
  for (const [i, a] of US_CARDS.entries()) {
    for (const b of US_CARDS.slice(i + 1)) {
      if (must.length && !must.includes(a) && !must.includes(b)) continue
      for (let bits = 0; bits < 2 ** used.length; bits++) {
        const split: [UsMix, UsMix] = [{ ...NO_SPEND }, { ...NO_SPEND }]
        used.forEach((id, n) => { split[(bits >> n) & 1][id] = mix[id] })
        const net = usEarn(a, split[0]).net + usEarn(b, split[1]).net
        if (!best || net > best.net) best = { cards: [a, b], by: Object.fromEntries(IDS.map((id) => [id, used.includes(id) ? (bits >> used.indexOf(id)) & 1 : 0])) as Pair['by'], net }
      }
    }
  }
  return best!
}

/** A balance carried for a year, its interest added every day as card issuers do. */
export const carriedUs = (balance: number, apr: number): number => Math.round(balance * ((1 + apr / 365) ** 365 - 1))
