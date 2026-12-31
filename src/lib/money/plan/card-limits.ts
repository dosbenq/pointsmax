// Server code only: where each card stops earning, as figures. The words they
// come from are `excluded` and `limits` in card-facts.json; card-limits.test.ts
// holds the two together, so a change in the facts shows up here.

import type { CardLimits, SpendKind } from './spending'

/** Kinds a bank's own list names as earning nothing. */
export const NOTHING: Record<Exclude<SpendKind, 'other' | 'groceries'>, RegExp> = {
  bills: /utilit/i,
  insurance: /insurance/i,
  fuel: /fuel|petrol/i,
  rent: /\brent/i,
  // Fees paid through CRED and the like are left out by some; paid to the school itself they earn.
  school: /educat(?!.*third-party)|school/i,
}

/** HDFC Bank's notice to every card holder (`hdfcCards` in money-sources.ts): rent earns nothing on any card, and groceries stop at 1,000 points a month, or 2,000 on these. */
const HDFC_TWO_THOUSAND = ['hdfc-diners-club-black', 'hdfc-diners-club-black-metal', 'hdfc-regalia', 'hdfc-diners-premium', 'hdfc-diners-clubmiles', 'hdfc-diners-privilege']
const isHdfc = (slug: string): boolean => slug.startsWith('hdfc-')

type Caps = Partial<Pick<CardLimits, 'points' | 'spend' | 'together' | 'all'>>

/** The most points in a month (or a statement), and the most spending that earns, in paise. */
export const CAPS: Record<string, Caps> = {
  'hdfc-infinia': { points: { insurance: 10_000, groceries: 2_000, bills: 2_000 }, all: 2_00_000 },
  'hdfc-regalia-gold': { points: { groceries: 2_000, insurance: 2_000 }, all: 50_000 },
  'hdfc-bizpower': { points: { groceries: 2_000, insurance: 2_000 } },
  'hdfc-bizblack': { points: { insurance: 5_000, bills: 2_000 }, all: 1_50_000 },
  'hdfc-diners-premium': { all: 50_000 },
  'hdfc-diners-clubmiles': { all: 50_000 },
  'hdfc-diners-rewardz': { all: 15_000 },
  'hdfc-millennia': { all: 1_000 },
  'hdfc-shoppers-stop-black': { points: { groceries: 1_000 } },
  'hdfc-tata-neu-infinity': { points: { groceries: 2_000, insurance: 2_000, bills: 2_000 } },
  'hdfc-tata-neu-plus': { points: { groceries: 1_000, insurance: 2_000, bills: 2_000 } },
  'axis-magnus': { spend: { rent: 50_000_00 } },
  'axis-magnus-for-burgundy': { spend: { rent: 50_000_00 } },
  'amex-india-gold-charge': { points: { bills: 10_000 } },
  'icici-times-black': { together: { kinds: ['bills', 'insurance', 'school'], points: 5_000 } },
}

export function cardLimits(slug: string, excluded: string[]): CardLimits {
  const caps = CAPS[slug] ?? {}
  const listed = (Object.keys(NOTHING) as (keyof typeof NOTHING)[]).filter((k) => excluded.some((x) => NOTHING[k].test(x)) && caps.spend?.[k] === undefined)
  // Every other list here leaves out fuel, and nearly every one rent: so do cards whose page does not say.
  const assumed = (['fuel', 'rent'] as const).filter((k) => !listed.includes(k) && caps.spend?.[k] === undefined && (k === 'fuel' || !excluded.length || isHdfc(slug)))
  const groceries = isHdfc(slug) ? { groceries: HDFC_TWO_THOUSAND.includes(slug) ? 2_000 : 1_000 } : {}
  return { none: [...listed, ...assumed], assumed, points: { ...groceries, ...caps.points }, spend: caps.spend ?? {}, together: caps.together ?? null, all: caps.all ?? null }
}
