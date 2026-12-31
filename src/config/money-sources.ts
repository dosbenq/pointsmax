/**
 * The pages behind the rates and rules on /money/calculators and /money/cards.
 * Checked with src/lib/money/plan/rules.ts, and changed with it.
 */
export interface MoneySource {
  name: string
  url: string
}

export const MONEY_SOURCES = {
  ppfRules: { name: 'State Bank of India', url: 'https://sbi.bank.in/web/faq-s/faq-public-provident-fund' },
  ppf: { name: 'Angel One', url: 'https://www.angelone.in/news/personal-finance/finance-minister-announces-small-savings-interest-rates-for-october-december-2026-quarter' },
  smallSavings: { name: 'Humainone', url: 'https://humainone.in/pf-pension/small-savings-interest-rates/' },
  epf: { name: 'News on Air', url: 'https://newsonair.gov.in/govt-raises-epf-wage-ceiling-from-rs-15000-to-rs-25000-per-month/' },
  npsExit: { name: 'Press Information Bureau', url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2206763&reg=3&lang=1' },
  npsTax: { name: 'The Wealth Blog', url: 'https://thewealthblog.in/nps-withdrawal-rules-2026/' },
  gains: { name: 'Business Standard', url: 'https://www.business-standard.com/budget/news/budget-2026-ltcg-tax-rates-unchanged-for-fy27-fm-sitharaman-126020100424_1.html' },
  loanRates: { name: 'Daily Financial', url: 'https://dailyfinancial.in/home-loan-rates-december-2026-why-from-7-40-is-already-out-of-date-and-what-24-banks-and-hfcs-charge-after-the-repo-hike/' },
  loanEarly: { name: 'Business Standard', url: 'https://www.business-standard.com/finance/news/rbi-no-prepayment-charges-loans-mse-bank-small-business-finance-125070201501_1.html' },
  loanTax: { name: 'ClearTax', url: 'https://cleartax.in/s/home-loan-tax-benefit' },
  hdfcCards: { name: 'HDFC Bank', url: 'https://www.hdfcbank.com/personal/service-communication' },
  npsByCard: { name: 'ICICI Bank', url: 'https://www.icici.bank.in/personal-banking/blogs/investments/nps/nps-payment-through-credit-card' },
  npsTierTwo: { name: 'Moneylife', url: 'https://www.moneylife.in/article/you-can-no-longer-use-credit-card-to-make-contributions-in-nps-tierii-accounts/67976.html' },
} as const satisfies Record<string, MoneySource>
