// What a month on a card is made of. Banks pay nothing on some kinds of
// spending and stop paying on others past a number of points, so the same
// total can earn very different amounts. Pure; amounts are paise a month.

export type SpendKind = 'other' | 'groceries' | 'bills' | 'insurance' | 'fuel' | 'rent' | 'school'

export const SPEND_KINDS: { id: SpendKind; name: string }[] = [
  { id: 'groceries', name: 'Groceries' },
  { id: 'bills', name: 'Electricity, gas and phone' },
  { id: 'fuel', name: 'Fuel' },
  { id: 'insurance', name: 'Insurance' },
  { id: 'rent', name: 'Rent' },
  { id: 'school', name: 'School and college fees' },
  { id: 'other', name: 'Everything else' },
]

export type Mix = Record<SpendKind, number>

export interface CardLimits {
  /** Earn nothing. */
  none: SpendKind[]
  /** Those of `none` the bank's page does not name: what nearly every other card leaves out. */
  assumed: SpendKind[]
  /** The most points a month on one kind. */
  points: Partial<Record<SpendKind, number>>
  /** The most spending a month that earns on one kind, in paise. */
  spend: Partial<Record<SpendKind, number>>
  /** Kinds that share one limit. */
  together: { kinds: SpendKind[]; points: number } | null
  /** The most points a month on everything. */
  all: number | null
}

export interface KindEarn {
  spent: number
  back: number
  /** Why it is less than the card's usual rate. */
  stops: 'none' | 'capped' | null
}

export interface MixEarn {
  kinds: Record<SpendKind, KindEarn>
  back: number
  /** Spending of the kinds that earn. */
  earning: number
}

/** Our own guess at a card bill, as shares of it, until the visitor sets it. */
const GUESS: Partial<Record<SpendKind, number>> = { groceries: 0.2, bills: 0.1, fuel: 0.05 }

/** A month's spending split by kind: what was set, then what is known, then the guess; the rest is everything else. */
export function mixOf(total: number, set: Partial<Mix> = {}): Mix {
  const mix = { other: 0, groceries: 0, bills: 0, insurance: 0, fuel: 0, rent: 0, school: 0 }
  let left = total
  for (const { id } of SPEND_KINDS) {
    if (id === 'other') continue
    mix[id] = Math.min(left, set[id] ?? Math.round((total * (GUESS[id] ?? 0)) / 500_00) * 500_00)
    left -= mix[id]
  }
  return { ...mix, other: left }
}

/** What a month earns at `per100` rupees on Rs 100, a point being worth `perPoint` rupees. */
export function mixEarn(mix: Mix, limits: CardLimits, per100: number, perPoint: number): MixEarn {
  const cap = (points: number) => points * perPoint * 100
  const kinds = {} as Record<SpendKind, KindEarn>
  for (const { id } of SPEND_KINDS) {
    const spent = mix[id]
    const none = limits.none.includes(id)
    const full = (spent * per100) / 100
    const back = none ? 0 : Math.min((Math.min(spent, limits.spend[id] ?? Infinity) * per100) / 100, limits.points[id] === undefined ? Infinity : cap(limits.points[id]))
    kinds[id] = { spent, back, stops: none ? 'none' : back < full - 0.5 ? 'capped' : null }
  }
  const hold = (ids: SpendKind[], most: number) => {
    const sum = ids.reduce((n, id) => n + kinds[id].back, 0)
    if (sum <= most) return
    for (const id of ids) if (kinds[id].back) kinds[id] = { ...kinds[id], back: (kinds[id].back * most) / sum, stops: 'capped' }
  }
  if (limits.together) hold(limits.together.kinds, cap(limits.together.points))
  if (limits.all !== null) hold(SPEND_KINDS.map((k) => k.id), cap(limits.all))
  const all = Object.values(kinds)
  return { kinds, back: all.reduce((n, k) => n + k.back, 0), earning: all.reduce((n, k) => n + (k.stops === 'none' ? 0 : k.spent), 0) }
}
