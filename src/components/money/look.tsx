// The colour and the icon of everything money can be: a category of spending,
// a part of a month, a part of net worth. One place, so a thing looks the same
// on every page. Colours are tokens (tokens.css); the name is always beside them.

import type { CategoryId } from '@/lib/money/payees'
import type { OwnKind } from '@/lib/money/own'

export type PartId = 'planned' | 'everyday' | 'invested' | 'left'

export const PARTS: { id: PartId; name: string }[] = [
  { id: 'planned', name: 'Bills, rent and trips' },
  { id: 'everyday', name: 'Everyday' },
  { id: 'invested', name: 'Invested' },
  { id: 'left', name: 'Left over' },
]
export const partColour = (id: PartId): string => `rgb(var(--pm-m-${id}))`

const TOKEN: Partial<Record<CategoryId, string>> = {
  food: 'food', groceries: 'groceries', transport: 'transport', shopping: 'shopping', fun: 'fun', health: 'health', people: 'people',
  home: 'home', bills: 'bills', subscriptions: 'subscriptions', travel: 'travel', card: 'card', loan: 'loan', insurance: 'insurance',
}
export const categoryColour = (id: CategoryId): string =>
  id === 'invested' ? partColour('invested') : id === 'salary' || id === 'interest' || id === 'income' ? 'rgb(var(--pm-brand))' : `rgb(var(--pm-c-${TOKEN[id] ?? 'quiet'}))`

export type WorthKind = OwnKind | 'portfolio' | 'bank'
const WORTH: Partial<Record<WorthKind, string>> = { portfolio: 'portfolio', bank: 'bank', epf: 'epf', ppf: 'ppf', nps: 'nps', fd: 'fd', gold: 'gold', property: 'property', '401k': 'epf', ira: 'nps', '529': 'ppf', savings: 'fd', cd: 'fd', home: 'property' }
export const worthColour = (kind: WorthKind): string => (kind === 'hsa' ? 'rgb(var(--pm-k-other))' : WORTH[kind] ? `rgb(var(--pm-w-${WORTH[kind]}))` : 'rgb(var(--pm-c-quiet))')

/** 24-unit line drawings, one stroke weight. */
const ICONS: Partial<Record<CategoryId, string>> = {
  food: 'M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 7v3h3m0-10v18',
  groceries: 'M4 9h16l-1.6 9.4A2 2 0 0 1 16.4 20H7.6a2 2 0 0 1-2-1.6L4 9zM8 9l3-5M16 9l-3-5M10 13v3M14 13v3',
  transport: 'M5 16V11l2-5h10l2 5v5M3 16h18M5 11h14M6 16v3M18 16v3M8 13.5h.01M16 13.5h.01',
  shopping: 'M5 8h14l1 12H4L5 8zM9 8V7a3 3 0 0 1 6 0v1',
  fun: 'M4 7h16v3.5a1.5 1.5 0 0 0 0 3V17H4v-3.5a1.5 1.5 0 0 0 0-3V7zM14 7v10',
  health: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  people: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3.5 19.5a5.5 5.5 0 0 1 11 0M16 5a3 3 0 0 1 0 6M17.5 14.5a5 5 0 0 1 3 5',
  cash: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 12h.01M18 12h.01',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  bills: 'M13 3L5 13.5h6L10 21l9-11h-6.5L13 3z',
  subscriptions: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
  travel: 'M3 13l18-8-6 15-3.5-6L3 13zM11.5 14L21 5',
  card: 'M3 6h18v12H3zM3 10h18M7 14.5h4',
  loan: 'M4 20h16M5 10h14L12 4 5 10zM7 10v7M12 10v7M17 10v7',
  insurance: 'M12 3l7.5 3v5.5c0 4.7-3.2 8-7.5 9.5-4.3-1.5-7.5-4.8-7.5-9.5V6L12 3zM9 12l2 2 4-4',
  charges: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
  invested: 'M4 18l5.5-6 4 3.5L20 8M15 8h5v5',
  moved: 'M4 8h15l-3.5-3.5M20 16H5l3.5 3.5',
  salary: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  interest: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  income: 'M12 4v12M7 11l5 5 5-5M4 20h16',
}
const DOTS = 'M6 12h.01M12 12h.01M18 12h.01'
/** Too pale to carry white. */
const INK = new Set<CategoryId>(['shopping', 'groceries', 'bills', 'subscriptions'])

export function Line({ d, size = 18 }: { d: string; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
}

/** A category's icon on its colour. Always beside the category's name or the payment's. */
export function CategoryIcon({ id, small = false }: { id: CategoryId; small?: boolean }) {
  return <span className="mo-ico" data-small={small ? '' : undefined} data-ink={INK.has(id) ? '' : undefined} style={{ background: categoryColour(id) }} aria-hidden><Line d={ICONS[id] ?? DOTS} size={small ? 14 : 18} /></span>
}
