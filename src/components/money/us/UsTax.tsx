'use client'

import { useMemo, useState } from 'react'
import type { Portfolio } from '@/lib/money/portfolio'
import type { Lifetime } from '@/lib/money/trades'
import { US_RULES_CHECKED, US_TAX_YEAR, type Filing as FilingId } from '@/lib/money/us/rules'
import { usTaxToday } from '@/lib/money/us/tax-today'
import { Amount } from '../amount'
import { Dial, US_AMOUNT } from '../plan/Dial'
import { useWords } from '../region'
import { Filing } from './Filing'
import '../plan/plan.css'

/** The federal tax a sale of everything would bring, for the income it is set to. */
export function UsTax({ p, life, today }: { p: Portfolio; life: Lifetime; today: string }) {
  const write = useWords()
  const [income, setIncome] = useState(85_000_00)
  const [filing, setFiling] = useState<FilingId>('single')
  const tax = useMemo(() => usTaxToday(p, life, today, income, filing), [p, life, today, income, filing])
  return (
    <section className="mo-section" aria-labelledby="mo-tax-h">
      <h2 id="mo-tax-h" className="pm-h2">Tax if you sold today</h2>
      <p className="mo-say" aria-live="polite">{tax.tax >= 0 ? <>Selling it all today would bring about <strong><Amount paise={tax.tax} /></strong> of federal tax, before any state tax.</> : <>Selling it all today would take about <strong><Amount paise={-tax.tax} /></strong> off your federal tax.</>}</p>
      <div className="pm-panel mo-form mk">
        <Dial kind="money" stops={US_AMOUNT} label="Your income this year, before tax" value={income} onChange={setIncome} />
        <Filing value={filing} onChange={setFiling} />
      </div>
      <dl className="pm-panel mo-stats">
        <div><dt>Held over a year</dt><dd><Amount paise={tax.long + tax.undated} plus /></dd><dd className="mo-stats__note">{tax.undated ? <><Amount paise={tax.undated} /> of it with no purchase dates on file</> : 'taxed at 0%, 15% or 20%'}</dd></div>
        <div><dt>Held a year or less</dt><dd><Amount paise={tax.short} plus /></dd><dd className="mo-stats__note">taxed like your pay</dd></div>
        {tax.soon ? <div><dt>Turning a year old soon</dt><dd><Amount paise={tax.soon.gain} /></dd><dd className="mo-stats__note">of gain, from {write.inFull(tax.soon.on)}</dd></div> : null}
        {tax.metals ? <div><dt>Gold and silver</dt><dd><Amount paise={tax.metals} plus /></dd><dd className="mo-stats__note">not in the total; taxed at up to 28%</dd></div> : null}
        {tax.sheltered ? <div><dt>In retirement accounts</dt><dd><Amount paise={tax.sheltered} /></dd><dd className="mo-stats__note">no tax on a sale inside them</dd></div> : null}
      </dl>
      <p className="mo-note mo-under">An estimate, not advice. Rates for {US_TAX_YEAR}, checked {write.inFull(US_RULES_CHECKED)}.</p>
    </section>
  )
}
