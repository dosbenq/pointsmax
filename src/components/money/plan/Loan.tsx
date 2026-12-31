'use client'

import { useState, type CSSProperties } from 'react'
import { loanOrFund, loanPlan, monthsAt, taxOff, type LoanPlan } from '@/lib/money/plan/loan'
import { rupees } from '../amount'
import { axisAmount, axisSteps, percent } from '../words'
import { AMOUNT, Dial, MONTHLY, MOST_MONTHLY } from './Dial'
import { rate, spell, years, type AskProps } from './inputs'
import { everyFor, named, reading } from './reading'
import { said } from './said'

/** Half a point, what the Reserve Bank’s own rate went up by in December 2026. */
const RISE = 0.005
/** The rates of income tax under the old rules. */
const OLD_SLABS = [0.05, 0.2, 0.3]

/** A bar a year of payments: the loan at the foot, the bank's interest above, and the years that paying more takes away. */
function Payments({ plan, term, at, onAt, first }: { plan: LoanPlan; term: number; at: number | null; onAt(i: number | null): void; first: number }) {
  const each = plan.emi * 12
  const steps = axisSteps(Math.max(...plan.years.map((y) => y.interest + y.principal + y.extra), each), 3)
  const top = steps.at(-1) || 1
  const every = everyFor(term)
  const rest = plan.years.length - 1
  const i = at ?? rest
  const y = plan.years[i]
  return (
    <div className="mk-growth" data-reading={at !== null ? '' : undefined}>
      <div className="mk-growth__plot">
        {steps.slice(1).map((s) => <span key={s} className="mk-growth__rule" style={{ bottom: `${(s / top) * 100}%` }} aria-hidden><b>{axisAmount(s)}</b></span>)}
        <div
          className="mk-growth__bars" style={{ '--n': term } as CSSProperties} aria-label="What each year’s payments go to"
          aria-valuetext={y ? `${first + i + 1}: Rs ${axisAmount(y.interest)} interest, Rs ${axisAmount(y.principal + y.extra)} off the loan, Rs ${axisAmount(y.left)} still owed` : `${first + i + 1}: nothing to pay`}
          {...reading(term, at, onAt, rest)}
        >
          {Array.from({ length: term }, (_, n) => {
            const row = plan.years[n]
            return (
              <span key={n} className="mk-growth__bar" data-at={at === n ? '' : undefined}>
                {row ? <>
                  <i data-part="interest" style={{ height: `${(row.interest / top) * 100}%` }} />
                  {row.extra ? <i data-part="extra" style={{ height: `${(row.extra / top) * 100}%` }} /> : null}
                  <i data-part="principal" style={{ height: `${(row.principal / top) * 100}%` }} />
                </> : <i data-part="free" style={{ height: `${(each / top) * 100}%` }} />}
              </span>
            )
          })}
        </div>
      </div>
      <div className="mk-growth__names" style={{ '--n': term } as CSSProperties} aria-hidden>
        {Array.from({ length: term }, (_, n) => <span key={n} data-at={at === n ? '' : undefined}>{named(n, term, at, every) ? first + n + 1 : ''}</span>)}
      </div>
    </div>
  )
}

/** A home loan: the payment, what it really costs, and what a little more each month takes away. */
export function Loan({ v, set, own, example, today, filled }: AskProps) {
  const [at, setAt] = useState<number | null>(null)
  const put: typeof set = (key) => (value) => { setAt(null); set(key)(value) }
  const loan = { amount: v.loanAmount, rate: v.loanRate, years: v.loanYears, extra: Math.min(v.loanExtra, v.loanAmount) }
  const plan = loanPlan(loan)
  const plain = loanPlan({ ...loan, extra: 0 })
  const first = Number(today.slice(0, 4))
  const each = plan.emi + loan.extra
  const seen = at === null ? null : (plan.years[at] ?? null)
  const sooner = plain.months - plan.months
  const saved = plain.interest - plan.interest

  const thirteenth = loanPlan({ ...loan, extra: loan.extra + Math.round(plan.emi / 12) })
  const dearer = loanPlan({ ...loan, rate: v.loanRate + RISE })
  const stretched = monthsAt(v.loanAmount, v.loanRate + RISE, each)
  const openYear = plan.years[0]
  const slab = v.oldTax ? (OLD_SLABS.includes(v.slab) ? v.slab : 0.3) : 0
  const interestShare = openYear.interest / (openYear.interest + openYear.principal + openYear.extra)

  const extra = loan.extra || Math.min(10_000_00, v.loanAmount)
  const two = loanOrFund({ ...loan, extra }, v.fundRate, slab)
  const early = loanPlan({ ...loan, extra })
  const most = Math.max(two.loanFirst, two.fund, 1)
  const wins = two.fund > two.loanFirst ? 'fund' : 'loan'
  const gap = Math.abs(two.fund - two.loanFirst)

  return (
    <>
      <section className="mk-stage" data-plan="loan" aria-labelledby="mk-what">
        <div className="mk-pic mo-hero-block">
          <div className="mk-pic__top">
            <div>
              <h2 id="mk-what" className="mk-pic__figure"><span className="pm-settle">{at !== null ? said(seen?.left ?? 0) : saved > 0 ? said(saved) : rupees(each)}</span></h2>
              <p className="mk-pic__line" aria-live="polite">
                {at !== null ? seen ? <>still owed at the end of {first + at + 1}. Of that year’s payments, <b>{said(seen.interest)}</b> is interest.</> : <>to pay in {first + at + 1}. The loan is gone.</>
                  : saved > 0 ? <>of interest saved. You pay {rupees(Math.min(each, v.loanAmount + plan.interest))} a month{sooner ? <>, and it is over <b>{spell(sooner)} early</b></> : null}.</>
                  : <>a month for {years(v.loanYears)}. You borrow {said(v.loanAmount)} and pay back <b>{said(v.loanAmount + plan.interest)}</b>.</>}
              </p>
            </div>
          </div>
          <Payments plan={plan} term={v.loanYears} at={at} onAt={setAt} first={first} />
          <dl className="mk-sums">
            <div><dt><i data-part="principal" />Off the loan</dt><dd>{said(seen ? seen.principal : plan.years.reduce((n, y) => n + y.principal, 0))}</dd></div>
            {loan.extra ? <div><dt><i data-part="extra" />From paying more</dt><dd>{said(seen ? seen.extra : plan.years.reduce((n, y) => n + y.extra, 0))}</dd></div> : null}
            <div><dt><i data-part="interest" />Interest</dt><dd>{said(seen ? seen.interest : plan.interest)}</dd></div>
            {seen ? <div><dt>Still owed</dt><dd>{said(seen.left)}</dd></div> : sooner ? <div><dt><i data-part="free" />Nothing to pay</dt><dd>{spell(sooner)}</dd></div> : <div><dt>Interest per Rs 100</dt><dd>Rs&nbsp;{Math.round((plan.interest / (v.loanAmount || 1)) * 100)}</dd></div>}
          </dl>
        </div>

        <div className="pm-panel mk-set">
          <p className="mk-live" aria-hidden><b>{saved > 0 ? said(saved) : rupees(each)}</b><span>{saved > 0 ? `saved, ${spell(sooner)} early` : `a month, ${years(v.loanYears)}`}</span></p>
          {filled}
          <Dial kind="money" stops={AMOUNT.slice(5)} least={10_000_00} label="To borrow, or still owed" value={v.loanAmount} onChange={put('loanAmount')} />
          <Dial kind="percent" min={0.06} max={0.14} step={0.0005} label="Interest a year" value={v.loanRate} onChange={put('loanRate')} hint="SBI starts at 8% and HDFC Bank at 8.6%. Yours is on your loan statement." />
          <Dial kind="years" min={1} max={30} step={1} label="Years left to pay" value={v.loanYears} onChange={put('loanYears')} />
          <Dial kind="money" stops={MONTHLY} most={Math.min(MOST_MONTHLY, v.loanAmount)} label="Pay more each month" value={loan.extra} onChange={put('loanExtra')} hint={loan.extra ? undefined : 'Slide this to see years drop off the end.'} />
          <div className="mk-slab" role="group" aria-label="Which tax rules you use">
            <span>Which tax rules you use</span>
            <div className="pm-chips">
              <button type="button" className="pm-chip" aria-pressed={!v.oldTax} onClick={() => put('oldTax')(false)}>New</button>
              {OLD_SLABS.map((s) => <button key={s} type="button" className="pm-chip" aria-pressed={slab === s} onClick={() => { put('oldTax')(true); put('slab')(s) }}>Old, {percent(s, 0)}</button>)}
            </div>
          </div>
          <p className="mk-fixed">{slab ? <>The interest takes <b>{said(taxOff(openYear.interest, slab))}</b> off your tax in the first year, if you live in the home. The comparison below counts it.</> : 'The new rules take nothing off your tax for the loan on a home you live in. The old ones do.'}</p>
        </div>

        <ul className="mk-notes">
          {plan.months > thirteenth.months ? <li className="pm-panel"><strong>{said(plan.interest - thirteenth.interest)}</strong><span>is what one more payment a year would save, spread over the months. It would be over {spell(plan.months - thirteenth.months)} sooner.</span></li>
            : <li className="pm-panel"><strong>{spell(plan.months)}</strong><span>is how soon it would be over. Keep something back for a bad month before you pay a loan this fast.</span></li>}
          <li className="pm-panel"><strong>{rupees(dearer.emi - plan.emi)}</strong><span>more a month if the rate goes up half a point. {stretched === null ? 'At the same payment, it would never end.' : stretched > plan.months ? `Or ${spell(stretched - plan.months)} longer at the same payment.` : ''}</span></li>
          {own?.pay ? <li className="pm-panel"><strong>{percent(each / own.pay, 0)}</strong><span>of the usual pay in {example ? 'the example’s' : 'your'} statements would go on this payment.</span></li>
            : interestShare >= 0.2 ? <li className="pm-panel"><strong>{percent(interestShare, 0)}</strong><span>of what you pay in the first year is interest. That is why paying more early on does the most.</span></li> : null}
        </ul>
      </section>

      <section className="mo-section" aria-labelledby="mk-either-h">
        <h2 id="mk-either-h" className="pm-h2">Pay it off early, or invest?</h2>
        <p className="mo-say" aria-live="polite">With {rupees(extra)} more a month and a fund growing {rate(v.fundRate)} a year, <strong>{wins === 'fund' ? 'the fund' : 'paying the loan'} ends {said(gap)} ahead</strong>. {two.even >= 0.399 ? '' : <>Below {percent(two.even)} the loan wins.</>}</p>
        <div className="pm-panel mk-side mk-either">
          <div className="mk-side__set">
            <Dial kind="money" stops={MONTHLY.slice(1)} most={Math.min(MOST_MONTHLY, v.loanAmount)} least={500_00} label="More each month" value={extra} onChange={put('loanExtra')} hint="This also sets the loan above." />
            <Dial kind="percent" min={0} max={0.15} step={0.005} label="The fund grows, a year" value={v.fundRate} onChange={put('fundRate')} hint="Your guess. No fund can promise one." />
          </div>
          <ul>
            <li data-plan="loan"><div>
              <span className="mk-side__name">Into the loan first<small>Over in {spell(early.months)}, then {rupees(plan.emi + extra)} a month into a fund</small></span>
              <span className="mk-side__bar" aria-hidden><i data-part="grew" style={{ width: `${(two.loanFirst / most) * 100}%` }} /></span>
              <span className="mk-side__fig">{said(two.loanFirst)}</span>
            </div></li>
            <li data-plan="fund"><div>
              <span className="mk-side__name">Into a fund all along<small>The loan runs its full {years(v.loanYears)}</small></span>
              <span className="mk-side__bar" aria-hidden><i data-part="grew" style={{ width: `${(two.fund / most) * 100}%` }} /></span>
              <span className="mk-side__fig">{said(two.fund)}</span>
            </div></li>
          </ul>
          <p className="mk-fixed">What you have after tax when the {years(v.loanYears)} are up. What the loan saves is certain while its rate holds. What a fund grows is a guess, and it has to hold for all {years(v.loanYears)}.</p>
        </div>
        <p className="mo-note mk-after">A floating rate loan can be paid early with no charge. {slab ? 'Tax the interest saves goes into the fund as well, both ways.' : 'If you use the old tax rules, set them above: they can tip this towards the fund.'}</p>
      </section>
    </>
  )
}
