// The cards index's review figures: each card's rating, annual fee and miles per
// Rs 100, worked out on the server (the index ships no data bundle), and the
// prepaint for a sorted link. Server only: it reads the card facts.
import { milesPer100, scoreText } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { cardFacts, ratingOf } from '@/lib/guide/card-facts-data'
import { SORTS, sortCards, type Sortable } from './card-sort'

export { sortCards }
import { rupees } from './review-words'
import type { IndexFacts } from './card-sort'

export type { IndexFacts }

export function indexFacts(slug: string): IndexFacts {
  const facts = cardFacts(slug)
  const r = ratingOf(slug)
  const rating = r?.status === 'rated' ? r.score : null
  const f = facts?.fees
  const fee = f && f.tier !== 'unconfirmed' && f.annual ? f.annual.amount : null
  const m = milesPer100(data, facts, slug)
  const miles = (m.airline ?? m.hotel)?.perHundred ?? null
  const line = [rating !== null ? `Rated ${scoreText(rating)}` : 'Not rated', fee === null ? 'fee not stated' : fee === 0 ? 'no annual fee' : `${rupees(fee)} a year`].join(' · ')
  return { rating, fee, miles, line }
}

/** Before paint: a ?sort= link shows the cards in that order (CSS order), so the grid does not jump when React reorders it. */
export function sortPrepaint(cards: Sortable[]): { script: string; css: string } {
  const keys = SORTS.filter((s) => s.key !== 'suggested').map((s) => s.key)
  const css = keys
    .map((k) => sortCards(cards, k).map((c, i) => `html[data-sort="${k}"] .ci-grid:not([data-hydrated])>li[data-card="${c.card.slug}"]{order:${i}}`).join(''))
    .join('')
  return {
    script: `try{var s=new URLSearchParams(location.search).get('sort');if(${JSON.stringify(keys)}.indexOf(s)>-1)document.documentElement.dataset.sort=s}catch(e){}`,
    css,
  }
}
