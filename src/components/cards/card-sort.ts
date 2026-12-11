// Sorting the cards index by its review figures. A plain module with no data,
// so the client grid can import it without loading the card facts.

export interface IndexFacts {
  /** Rating to one decimal, or null when not rated. */
  rating: number | null
  /** Annual fee in rupees, or null when not stated. */
  fee: number | null
  /** Best miles (or hotel points) per Rs 100 today, or null. */
  miles: number | null
  /** "Rs 12,500 a year", "No annual fee", "Fee not stated". */
  feeText: string
  /** One line on who the card suits, from the card's verdict; null when none. */
  bestFor: string | null
}

export type SortKey = 'suggested' | 'rating' | 'miles' | 'fee' | 'name'
export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'suggested', label: 'Suggested' },
  { key: 'rating', label: 'Rating' },
  { key: 'miles', label: 'Miles per Rs 100' },
  { key: 'fee', label: 'Annual fee' },
  { key: 'name', label: 'Name' },
]

export interface Sortable { card: { slug: string; name: string }; facts: IndexFacts }

/** Cards in the chosen order; cards without the figure go last, in their suggested order. */
export function sortCards<T extends Sortable>(cards: T[], key: SortKey): T[] {
  if (key === 'suggested') return cards
  const val = (c: T): number | null => (key === 'rating' ? c.facts.rating : key === 'miles' ? c.facts.miles : key === 'fee' ? c.facts.fee : 0)
  const dir = key === 'fee' ? 1 : -1
  return cards
    .map((c, i) => ({ c, i }))
    .sort((a, b) => {
      if (key === 'name') return a.c.card.name.localeCompare(b.c.card.name)
      const x = val(a.c)
      const y = val(b.c)
      if (x === null || y === null) return (x === null ? 1 : 0) - (y === null ? 1 : 0) || a.i - b.i
      return dir * (x - y) || a.i - b.i
    })
    .map((x) => x.c)
}

