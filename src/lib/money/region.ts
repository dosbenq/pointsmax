// The money app in two countries: the same pages, each with its own banks,
// currency, rules and saved data. What differs is asked for here or in
// lib/money/us, so a page never has to guess where it is. Amounts are whole
// hundredths of the region's currency: paise in India, cents in the US.

import type { AssetId } from './portfolio'
import type { CategoryId } from './payees'

export type RegionId = 'in' | 'us'

export interface Region {
  id: RegionId
  country: string
  /** Where its pages live. */
  base: string
  storageKey: string
  coin: 'rupees' | 'dollars'
  /** ISO numeric, as the map has it. */
  home: string
  /** A size in paise that matters in India, as what it is here: 100 rupees is 5 dollars. For thresholds and rounding, never for a rate of exchange. */
  size(paise: number): number
  /** Names that differ from the shared ones. */
  categories: Partial<Record<CategoryId, string>>
  assets: Partial<Record<AssetId, string>>
}

export const REGIONS: Record<RegionId, Region> = {
  in: { id: 'in', country: 'India', base: '/money', storageKey: 'pm.money', coin: 'rupees', home: '356', size: (n) => n, categories: {}, assets: {} },
  us: {
    id: 'us',
    country: 'United States',
    base: '/us/money',
    storageKey: 'pm.money.us',
    coin: 'dollars',
    home: '840',
    size: (n) => n / 20,
    categories: { bills: 'Bills and utilities', home: 'Rent and mortgage', charges: 'Fees and taxes', salary: 'Paychecks' },
    assets: { equity: 'Stock funds', shares: 'Stocks', mixed: 'Target date and mixed funds', debt: 'Bonds and bond funds', cash: 'Cash and money market' },
  },
}

export const isRegion = (x: unknown): x is RegionId => x === 'in' || x === 'us'
