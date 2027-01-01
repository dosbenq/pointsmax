// The American limits and tax rules the calculators run on, for the 2027 tax
// year, each with where it comes from. The IRS sets new ones each autumn: this
// is the one place to change. Amounts are cents, rates are yearly shares.

import type { Rule } from '../plan/rules'

export const US_RULES_CHECKED = '2027-01-01'
export const US_TAX_YEAR = 2027

export type Filing = 'single' | 'joint' | 'head'
export const FILINGS: { id: Filing; name: string }[] = [{ id: 'single', name: 'Single' }, { id: 'joint', name: 'Married, together' }, { id: 'head', name: 'Head of household' }]

type ByFiling<T> = Record<Filing, T>
const dollars = (n: number): number => n * 100

export const STANDARD: ByFiling<number> = { single: dollars(16_600), joint: dollars(33_200), head: dollars(24_925) }
/** Where each rate of federal income tax starts, in taxable income. */
export const BRACKETS: Record<'single' | 'joint', [from: number, rate: number][]> = {
  single: [[0, 0.1], [dollars(12_800), 0.12], [dollars(52_025), 0.22], [dollars(109_125), 0.24], [dollars(208_325), 0.32], [dollars(264_550), 0.35], [dollars(661_375), 0.37]],
  joint: [[0, 0.1], [dollars(25_600), 0.12], [dollars(104_050), 0.22], [dollars(218_250), 0.24], [dollars(416_650), 0.32], [dollars(529_100), 0.35], [dollars(793_650), 0.37]],
}
/** Long-term gains: nothing below the first, 15% up to the second, 20% above. */
export const LONG_GAINS: ByFiling<[number, number]> = { single: [dollars(51_050), dollars(563_200)], joint: [dollars(102_100), dollars(633_600)], head: [dollars(68_350), dollars(598_400)] }
/** The tax on investment income of high earners. Its thresholds do not move with prices. */
export const NIIT = { rate: 0.038, above: { single: dollars(200_000), joint: dollars(250_000), head: dollars(200_000) } as ByFiling<number> }
/** A year's losses take at most this off other income. */
export const LOSS_OFF = dollars(3_000)

export const K401 = { you: dollars(25_500), from50: dollars(8_500), from60: dollars(11_750), all: dollars(75_000), pay: dollars(375_000) }
export const IRA = { most: dollars(7_500), from50: dollars(1_100), roth: { single: [dollars(158_000), dollars(173_000)], joint: [dollars(250_000), dollars(260_000)], head: [dollars(158_000), dollars(173_000)] } as ByFiling<[number, number]> }
export const HSA = { self: dollars(4_500), family: dollars(9_000), from55: dollars(1_000) }
export const GIFT = dollars(20_000)
export const SOCIAL = { wageBase: dollars(192_300), bends: [dollars(1_340), dollars(8_077)] as const, full: 67 }
export const MORTGAGE = { thirty: 0.0725, fifteen: 0.0663 }
/** What people who carry a balance pay on average: Federal Reserve, August 2026. */
export const CARD_APR = 0.2236

const src = (name: string, url: string) => ({ name, url })
const IRS_TAX = src('IRS', 'https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts')
const IRS_401K = src('IRS', 'https://irs.gov/newsroom/401k-limit-increases-to-25500-for-2027-ira-limit-remains-7500')

export const US_RULES: Rule[] = [
  { id: 'k401', name: '401(k)', value: '$25,500 from your pay. $8,500 more from 50, or $11,750 at 60 to 63. $75,000 with your employer’s part.', since: '2027', source: IRS_401K },
  { id: 'ira', name: 'IRA', value: '$7,500, and $1,100 more from 50. Roth shrinks from $158,000 to $173,000 of income, or $250,000 to $260,000 for a couple.', since: '2027', source: IRS_401K },
  { id: 'hsa', name: 'HSA', value: '$4,500 for yourself or $9,000 for a family, with a high-deductible health plan. $1,000 more from 55.', since: '2027', source: src('IRS', 'https://www.irs.gov/pub/irs-drop/rp-26-24.pdf') },
  { id: 'tax', name: 'Income tax', value: 'Seven rates from 10% to 37%, after a standard deduction of $16,600, or $33,200 for a couple.', since: '2027', source: IRS_TAX },
  { id: 'fund', name: 'Gains held over a year', value: '0%, 15% or 20%. 15% starts at $51,050 of taxable income, or $102,100 for a couple.', since: '2027', source: src('Millan CPA', 'https://millancpa.com/insights/2027-irs-tax-brackets-standard-deductions-capital-gains-amt') },
  { id: 'c529', name: '529 plan', value: 'No yearly limit from the IRS. Up to $20,000 a giver a year stays clear of gift tax paperwork.', since: '2027', source: IRS_TAX },
  { id: 'retire', name: 'Social Security', value: 'Counts pay up to $192,300 a year. Full age is 67 for anyone born in 1960 or later.', since: '2027', source: src('Social Security', 'https://www.ssa.gov/news/en/cola/factsheets/2027.html') },
  { id: 'loan', name: 'Mortgage rates', value: '7.25% for 30 years and 6.63% for 15, on average.', since: '31 December 2026', source: src('Freddie Mac', 'https://www.globenewswire.com/news-release/2026/12/31/3428921/0/en/mortgage-rates-average-7-25.html') },
  { id: 'card', name: 'Card interest', value: '22.36% a year on average, for people who carry a balance.', since: 'August 2026', source: src('Federal Reserve', 'https://www.federalreserve.gov/releases/G19/current/default.htm') },
]

// ---------------------------------------------------------------------------
// Federal tax
// ---------------------------------------------------------------------------

/**
 * The head-of-household table is not in what the IRS announced in words, so
 * its tax is worked out as a single person's, which is never too little.
 */
const tableOf = (filing: Filing) => BRACKETS[filing === 'joint' ? 'joint' : 'single']

export const taxable = (income: number, filing: Filing): number => Math.max(0, income - STANDARD[filing])

/** Tax on ordinary taxable income. */
export function incomeTax(on: number, filing: Filing): number {
  const table = tableOf(filing)
  return table.reduce((n, [from, rate], i) => n + Math.max(0, Math.min(on, table[i + 1]?.[0] ?? Infinity) - from) * rate, 0)
}

/** The rate the next dollar of pay is taxed at. */
export const topRate = (income: number, filing: Filing): number => tableOf(filing).findLast(([from]) => taxable(income, filing) >= from)![1]

/** Federal tax that selling brings, on top of the tax on `income` from work. Losses of one kind take away from gains of the other. */
export function gainsTaxUs(long: number, short: number, income: number, filing: Filing): number {
  if (long < 0 && short > 0) [long, short] = long + short > 0 ? [0, long + short] : [long + short, 0]
  else if (short < 0 && long > 0) [long, short] = long + short > 0 ? [long + short, 0] : [0, long + short]
  const loss = Math.min(0, long + short)
  if (loss < 0) return Math.round(incomeTax(Math.max(0, taxable(income, filing) - Math.min(LOSS_OFF, -loss)), filing) - incomeTax(taxable(income, filing), filing))
  // What the standard deduction has left covers short gains first, then long ones.
  const spare = Math.max(0, STANDARD[filing] - income)
  const shortOn = Math.max(0, short - spare)
  const longOn = Math.max(0, long - Math.max(0, spare - short))
  const base = taxable(income, filing) + shortOn
  const [zero, fifteen] = LONG_GAINS[filing]
  const within = (from: number, to: number) => Math.max(0, Math.min(base + longOn, to) - Math.max(base, from))
  const extra = NIIT.rate * Math.max(0, Math.min(long + short, income + long + short - NIIT.above[filing]))
  return Math.round(incomeTax(base, filing) - incomeTax(taxable(income, filing), filing) + within(zero, fifteen) * 0.15 + within(fifteen, Infinity) * 0.2 + extra)
}

export const k401Limit = (age: number): number => K401.you + (age >= 60 && age <= 63 ? K401.from60 : age >= 50 ? K401.from50 : 0)
export const iraLimit = (age: number): number => IRA.most + (age >= 50 ? IRA.from50 : 0)
export const hsaLimit = (family: boolean, age: number): number => (family ? HSA.family : HSA.self) + (age >= 55 ? HSA.from55 : 0)

/** What may go into a Roth IRA at this income: the limit, part of it, or nothing. Part of it is rounded up to $10 and is at least $200, as the IRS has it. */
export function rothLimit(income: number, age: number, filing: Filing): number {
  const [from, to] = IRA.roth[filing]
  const most = iraLimit(age)
  if (income <= from) return most
  if (income >= to) return 0
  return Math.max(dollars(200), Math.ceil((most * (to - income)) / (to - from) / dollars(10)) * dollars(10))
}
