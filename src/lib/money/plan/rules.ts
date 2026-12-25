// The rates, limits and tax rules the calculators run on, each with where it
// comes from. One place to change when a quarter or a budget changes them.
// Amounts are paise, rates are yearly shares (0.071 is 7.1%).

export const RULES_CHECKED = '2026-12-25'

const lakh = 1_00_000_00

export interface Rule {
  id: string
  name: string
  value: string
  since: string
  source: { name: string; url: string }
}

export const PPF = { rate: 0.071, least: 500_00, most: 1.5 * lakh, years: 15, block: 5 } as const
export const SSY = { rate: 0.082, least: 250_00, most: 1.5 * lakh, paysFor: 15, years: 21 } as const
export const EPF = {
  rate: 0.0825,
  employee: 0.12,
  employer: 0.12,
  /** Part of the employer's share goes to the pension scheme, on pay up to the ceiling. */
  pension: 0.0833,
  ceiling: 25_000_00,
  /** Interest on your own payments above this in a year is taxed. */
  taxedAbove: 2.5 * lakh,
} as const
export const NPS = {
  /** Up to this, all of it can be taken at once. */
  allUpTo: 8 * lakh,
  /** Up to this, `middleTake` can be taken at once. */
  middleUpTo: 12 * lakh,
  middleTake: 6 * lakh,
  /** Above it, at least this share buys a pension. */
  pensionLeast: 0.2,
  /** The share of the whole that comes out free of tax. */
  taxFree: 0.6,
  exitAge: 60,
  lastAge: 85,
} as const
/** Shares and share funds. */
export const GAINS = { long: 0.125, longFree: 1.25 * lakh, short: 0.2, cess: 0.04 } as const
/** What paying NPS with a credit card costs: 0.75% and GST on it. */
export const NPS_CARD_FEE = 0.00885

export const RULES: Rule[] = [
  { id: 'ppf', name: 'PPF', value: '7.1% a year. Rs 500 to Rs 1.5 lakh a year, for 15 years, then 5 at a time.', since: 'October to December 2026', source: { name: 'Angel One', url: 'https://www.angelone.in/news/personal-finance/finance-minister-announces-small-savings-interest-rates-for-october-december-2026-quarter' } },
  { id: 'ssy', name: 'Sukanya Samriddhi', value: '8.2% a year. Paid for 15 years, comes back after 21.', since: 'October to December 2026', source: { name: 'Humainone', url: 'https://humainone.in/pf-pension/small-savings-interest-rates/' } },
  { id: 'epf', name: 'EPF', value: '8.25% a year. The pension scheme takes 8.33% of pay up to Rs 25,000 from your employer’s 12%.', since: 'Rate for 2025-26; the Rs 25,000 ceiling since 17 September 2026', source: { name: 'SCC Online', url: 'https://www.scconline.com/blog/post/2026/09/19/labour-ministry-notifies-25000-wage-ceiling-under-social-security-code/' } },
  { id: 'nps', name: 'NPS', value: 'Up to 80% can be taken at 60 and at least 20% buys a pension. All of it if it is Rs 8 lakh or less. 60% is free of tax.', since: 'December 2025, outside government jobs', source: { name: 'The Wealth Blog', url: 'https://thewealthblog.in/nps-withdrawal-rules-2026/' } },
  { id: 'fund', name: 'Share funds', value: '12.5% on gains above Rs 1.25 lakh a year after 12 months, 20% before that, and 4% cess on the tax.', since: 'Unchanged for 2026-27', source: { name: 'Business Standard', url: 'https://www.business-standard.com/budget/news/budget-2026-ltcg-tax-rates-unchanged-for-fy27-fm-sitharaman-126020100424_1.html' } },
  { id: 'card', name: 'NPS by credit card', value: 'Costs 0.75% and GST on it, 0.885% in all.', since: '2026', source: { name: 'CardExpress', url: 'https://cardexpress.in/articles/best-credit-cards-nps-payments-rewards-2026' } },
]
