import type { MoneySource } from './money-sources'

/** The pages behind the rates and rules on /us/money. Checked with src/lib/money/us/rules.ts, and changed with it. */
export const US_SOURCES = {
  tax: { name: 'IRS', url: 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts' },
  k401: { name: 'IRS', url: 'https://irs.gov/newsroom/401k-limit-increases-to-25500-for-2027-ira-limit-remains-7500' },
  hsa: { name: 'IRS', url: 'https://www.irs.gov/pub/irs-drop/rp-26-24.pdf' },
  fund: { name: 'Kiplinger', url: 'https://www.kiplinger.com/taxes/irs-updates-capital-gains-tax-thresholds-for-2027' },
  retire: { name: 'Social Security', url: 'https://www.ssa.gov/news/en/cola/factsheets/2027.html' },
  loan: { name: 'Freddie Mac', url: 'https://www.globenewswire.com/news-release/2026/12/31/3428921/0/en/mortgage-rates-average-7-25.html' },
  card: { name: 'Federal Reserve', url: 'https://www.federalreserve.gov/releases/G19/current/default.htm' },
} as const satisfies Record<string, MoneySource>

/** Each card's own page, where its rates in src/lib/money/us/cards.ts were read. */
export const US_CARD_PAGES = {
  bcp: 'https://www.americanexpress.com/us/credit-cards/card/blue-cash-preferred/',
  bce: 'https://www.americanexpress.com/us/credit-cards/card/blue-cash-everyday/',
  savor: 'https://www.capitalone.com/credit-cards/savor-cash-rewards/',
  cfu: 'https://creditcards.chase.com/cash-back-credit-cards/freedom/unlimited',
  custom: 'https://www.citi.com/credit-cards/citi-custom-cash-credit-card',
  bofa: 'https://www.bankofamerica.com/credit-cards/products/cash-back-credit-card/',
  double: 'https://www.citi.com/doublecash',
  active: 'https://creditcards.wellsfargo.com/cards/active-cash-view-details/',
} as const
