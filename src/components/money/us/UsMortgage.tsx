'use client'

import { useState } from 'react'
import { loanOrFund, loanPlan } from '@/lib/money/plan/loan'
import type { OwnFigures } from '@/lib/money/plan/own-figures'
import { gainsTaxUs, MORTGAGE } from '@/lib/money/us/rules'
import { Dial, US_AMOUNT, US_MONTHLY, US_MOST_MONTHLY } from '../plan/Dial'
import { rate, spell, years } from '../plan/inputs'
import { Payments } from '../plan/Loan'
import { useWords } from '../region'
import { percent } from '../words'
import type { SetUs, UsInputs } from './inputs'

const TERMS = [30, 20, 15, 10]

/** A mortgage: the payment, what it really costs, and what paying more takes away. */
export function UsMortgage({ v, set, own, example, today, filled }: { v: UsInputs; set: SetUs; own: OwnFigures | null; example: boolean; today: string; filled: React.ReactNode }) {
  const { said, rupees } = useWords()
  const [at, setAt] = useState<number | null>(null)
  const put: SetUs = (key) => (value) => { setAt(null); set(key)(value) }
  const loan = { amount: v.loanAmount, rate: v.loanRate, years: v.loanYears, extra: Math.min(v.loanExtra, v.loanAmount) }
  const plan = loanPlan(loan)
  const plain = loanPlan({ ...loan, extra: 0 })
  const first = Number(today.slice(0, 4))
  const escrow = Math.round((v.propertyTax + v.insurance) / 12)
  const each = plan.emi + loan.extra + escrow
  const seen = at === null ? null : (plan.years[at] ?? null)
  const [sooner, saved] = [plain.months - plan.months, plain.interest - plan.interest]
  const biweekly = loanPlan({ ...loan, extra: loan.extra + Math.round(plan.emi / 12) })
  const fifteen = loanPlan({ ...loan, years: 15, rate: Math.max(0, v.loanRate - (MORTGAGE.thirty - MORTGAGE.fifteen)), extra: 0 })
  const point = loanPlan({ ...loan, rate: Math.max(0, v.loanRate - 0.01) })
  const openYear = plan.years[0]
  const interestShare = openYear.interest / (openYear.interest + openYear.principal + openYear.extra || 1)

  const extra = loan.extra || Math.min(200_00, v.loanAmount)
  const two = loanOrFund({ ...loan, extra }, v.fundRate, 0, (long, short) => gainsTaxUs(long, short, v.income, v.filing))
  const early = loanPlan({ ...loan, extra })
  const most = Math.max(two.loanFirst, two.fund, 1)
  const wins = two.fund > two.loanFirst ? 'fund' : 'loan'

  return (
    <>
      <section className="mk-stage" data-plan="loan" aria-labelledby="mk-what">
        <div className="mk-pic mo-hero-block">
          <div className="mk-pic__top">
            <div>
              <h2 id="mk-what" className="mk-pic__figure"><span className="pm-settle">{at !== null ? said(seen?.left ?? 0) : saved > 0 ? said(saved) : rupees(each)}</span></h2>
              <p className="mk-pic__line" aria-live="polite">
                {at !== null ? seen ? <>still owed at the end of {first + at + 1}. Of that year’s payments, <b>{said(seen.interest)}</b> is interest.</> : <>to pay in {first + at + 1}. The mortgage is gone.</>
                  : saved > 0 ? <>of interest saved. You pay {rupees(each)} a month{sooner ? <>, and it is over <b>{spell(sooner)} early</b></> : null}.</>
                  : <>a month{escrow ? ', with property tax and insurance' : ''}, for {years(v.loanYears)}. You borrow {said(v.loanAmount)} and pay back <b>{said(v.loanAmount + plan.interest)}</b>.</>}
              </p>
            </div>
          </div>
          <Payments plan={plan} term={v.loanYears} at={at} onAt={setAt} first={first} />
          <dl className="mk-sums">
            <div><dt><i data-part="principal" />Off the loan</dt><dd>{said(seen ? seen.principal : plan.years.reduce((n, y) => n + y.principal, 0))}</dd></div>
            {loan.extra ? <div><dt><i data-part="extra" />From paying more</dt><dd>{said(seen ? seen.extra : plan.years.reduce((n, y) => n + y.extra, 0))}</dd></div> : null}
            <div><dt><i data-part="interest" />Interest</dt><dd>{said(seen ? seen.interest : plan.interest)}</dd></div>
            {seen ? <div><dt>Still owed</dt><dd>{said(seen.left)}</dd></div> : sooner ? <div><dt><i data-part="free" />Nothing to pay</dt><dd>{spell(sooner)}</dd></div> : <div><dt>Interest on each $100</dt><dd>${Math.round((plan.interest / (v.loanAmount || 1)) * 100)}</dd></div>}
          </dl>
        </div>

        <div className="pm-panel mk-set">
          <p className="mk-live" aria-hidden><b>{saved > 0 ? said(saved) : rupees(each)}</b><span>{saved > 0 ? `saved, ${spell(sooner)} early` : `a month, ${years(v.loanYears)}`}</span></p>
          {filled}
          <Dial kind="money" stops={US_AMOUNT.slice(10)} least={1_000_00} label="To borrow, or still owed" value={v.loanAmount} onChange={put('loanAmount')} />
          <div className="mk-slab" role="group" aria-label="How long">
            <span>How long</span>
            <div className="pm-chips">{TERMS.map((n) => <button key={n} type="button" className="pm-chip" aria-pressed={v.loanYears === n} onClick={() => { put('loanYears')(n); if (v.loanRate === MORTGAGE.thirty || v.loanRate === MORTGAGE.fifteen) put('loanRate')(n <= 15 ? MORTGAGE.fifteen : MORTGAGE.thirty) }}>{n} years</button>)}</div>
          </div>
          <Dial kind="years" min={1} max={30} step={1} label="Years left to pay" value={v.loanYears} onChange={put('loanYears')} />
          <Dial kind="percent" min={0.02} max={0.12} step={0.00125} label="Interest a year" value={v.loanRate} onChange={put('loanRate')} hint={`Average today: ${percent(MORTGAGE.thirty, 2)} for 30 years, ${percent(MORTGAGE.fifteen, 2)} for 15.`} />
          <Dial kind="money" stops={US_MONTHLY} most={Math.min(US_MOST_MONTHLY, v.loanAmount)} label="Pay more each month" value={loan.extra} onChange={put('loanExtra')} />
          <details className="mk-assume">
            <summary>Property tax and insurance</summary>
            <Dial kind="money" stops={US_AMOUNT.slice(0, 40)} label="Property tax a year" value={v.propertyTax} onChange={put('propertyTax')} />
            <Dial kind="money" stops={US_AMOUNT.slice(0, 40)} label="Home insurance a year" value={v.insurance} onChange={put('insurance')} />
          </details>
        </div>

        <ul className="mk-notes">
          {plan.months > biweekly.months ? <li className="pm-panel"><strong>{said(plan.interest - biweekly.interest)}</strong><span>is what one more payment a year would save. It would be over {spell(plan.months - biweekly.months)} sooner.</span></li> : null}
          {v.loanYears > 15 ? <li className="pm-panel"><strong>{rupees(fifteen.emi - plain.emi)}</strong><span>more a month over 15 years instead, and {said(plain.interest - fifteen.interest)} less interest.</span></li> : null}
          <li className="pm-panel"><strong>{rupees(plan.emi - point.emi)}</strong><span>less a month if you could refinance one point lower, before closing costs.</span></li>
          {own?.pay ? <li className="pm-panel"><strong>{percent(each / own.pay, 0)}</strong><span>of the usual pay in {example ? 'the example’s' : 'your'} accounts would go on this payment.</span></li>
            : v.loanYears <= 15 ? <li className="pm-panel"><strong>{percent(interestShare, 0)}</strong><span>of what you pay in the first year is interest.</span></li> : null}
        </ul>
      </section>

      <section className="mo-section" aria-labelledby="mk-either-h">
        <h2 id="mk-either-h" className="pm-h2">Pay it off early, or invest?</h2>
        <p className="mo-say" aria-live="polite">With {rupees(extra)} more a month and a fund growing {rate(v.fundRate)} a year, <strong>{wins === 'fund' ? 'the fund' : 'paying the mortgage'} ends {said(Math.abs(two.fund - two.loanFirst))} ahead</strong>. {two.even >= 0.399 ? '' : <>Below {percent(two.even)} the mortgage wins.</>}</p>
        <div className="pm-panel mk-side mk-either">
          <div className="mk-side__set">
            <Dial kind="money" stops={US_MONTHLY.slice(1)} most={Math.min(US_MOST_MONTHLY, v.loanAmount)} least={10_00} label="More each month" value={extra} onChange={put('loanExtra')} />
            <Dial kind="percent" min={0} max={0.15} step={0.005} label="The fund grows, a year" value={v.fundRate} onChange={put('fundRate')} hint="Your guess." />
          </div>
          <ul>
            <li data-plan="loan"><div>
              <span className="mk-side__name">Into the mortgage first<small>Over in {spell(early.months)}, then {rupees(plan.emi + extra)} a month into a fund</small></span>
              <span className="mk-side__bar" aria-hidden><i data-part="grew" style={{ width: `${(two.loanFirst / most) * 100}%` }} /></span>
              <span className="mk-side__fig">{said(two.loanFirst)}</span>
            </div></li>
            <li data-plan="fund"><div>
              <span className="mk-side__name">Into a fund all along<small>The mortgage runs its full {years(v.loanYears)}</small></span>
              <span className="mk-side__bar" aria-hidden><i data-part="grew" style={{ width: `${(two.fund / most) * 100}%` }} /></span>
              <span className="mk-side__fig">{said(two.fund)}</span>
            </div></li>
          </ul>
          <p className="mk-fixed">After {years(v.loanYears)}, after federal tax. The fund’s growth is a guess.</p>
        </div>
      </section>
    </>
  )
}
