'use client'

import { useState } from 'react'
import type { OwnFigures } from '@/lib/money/plan/own-figures'
import { retirePlan, type RetireInput } from '@/lib/money/plan/retire'
import { CLAIM, socialSecurity } from '@/lib/money/us/plans'
import { Dial, US_AMOUNT, US_MONTHLY, US_MOST_MONTHLY } from '../plan/Dial'
import { rate, years } from '../plan/inputs'
import { Life } from '../plan/Retire'
import { useWords } from '../region'
import type { SetUs, UsInputs } from './inputs'

/** What a life costs and brings in, without Social Security, which depends on the age work stops. */
type Base = Omit<RetireInput, 'other' | 'otherFrom'> & { pay: number; claim: number }
const planAt = ({ pay, claim, ...i }: Base, stop: number) => retirePlan({ ...i, other: socialSecurity(pay, stop, claim), otherFrom: claim }, stop)
function soonest(i: Base): number | null {
  for (let stop = i.age; stop < i.until; stop++) if (planAt(i, stop).runsOut === null) return stop
  return null
}

/** The age savings and Social Security could carry a month like the visitor's own, and what moves it. */
export function UsRetire({ v, set, own, example, today, filled, onGoal }: { v: UsInputs; set: SetUs; own: OwnFigures | null; example: boolean; today: string; filled: React.ReactNode; onGoal(name: string, target: number, by: string): void }) {
  const { said, rupees } = useWords()
  const [at, setAt] = useState<number | null>(null)
  const put: SetUs = (key) => (value) => { setAt(null); set(key)(value) }
  const lasts = Math.max(v.lasts, v.age + 2)
  const input: Base = { age: v.age, until: lasts, start: v.saved, monthly: v.saves, step: v.savesStep, before: v.before, after: v.after, cost: v.cost, inflation: v.inflation, takeTax: v.later, pay: v.pay, claim: v.claim }
  const first = soonest(input)
  const chosen = v.stopAt ? Math.min(lasts - 1, Math.max(v.age, v.stopAt)) : null
  const stop = chosen ?? first ?? Math.min(lasts - 1, Math.max(65, v.age + 1))
  const plan = planAt(input, stop)
  const social = socialSecurity(v.pay, stop, v.claim)
  const seen = at === null ? null : plan.years[at]
  const early = first !== null && first === v.age
  const answer = plan.runsOut === null ? (stop === v.age ? 'Now' : `At ${stop}`) : first === null ? 'Not yet' : 'Too soon'

  const shift = (change: Partial<Base>) => {
    const to = soonest({ ...input, ...change })
    if (first === null) return to === null ? null : `At ${to}`
    if (to === null) return 'Never'
    return to === first ? 'No sooner' : `${years(Math.abs(to - first))} ${to < first ? 'sooner' : 'later'}`
  }
  const more = Math.max(100_00, Math.round((v.saves * 0.2) / 50_00) * 50_00)
  const less = Math.max(50_00, Math.round((v.cost * 0.1) / 50_00) * 50_00)
  const than = first === null ? '' : `than ${first}, `
  const slower = shift({ before: Math.max(0, v.before - 0.02), after: Math.max(0, v.after - 0.02) })
  const noSocial = shift({ pay: 0 })
  const moves = early ? [
    slower === 'No sooner' ? { figure: 'Still enough', line: 'if everything grows 2 points a year slower than you guessed.' } : { figure: slower, line: `than ${first}, if everything grows 2 points a year slower than you guessed. It can.` },
  ] : [
    { figure: shift({ monthly: v.saves + more }), line: `${than}by putting in ${rupees(more)} more a month.` },
    { figure: shift({ cost: v.cost - less }), line: `${than}by living on ${rupees(less)} a month less.` },
    { figure: slower === 'No sooner' ? 'No later' : slower, line: `${than}if everything grows 2 points a year slower than you guessed. It can.` },
    { figure: noSocial === 'No sooner' ? 'No later' : noSocial, line: `${than}without Social Security.` },
  ]
  const target = plan.saved * (1 + v.inflation) ** (stop - v.age)

  return (
    <section className="mk-stage" data-plan="retire" aria-labelledby="mk-what">
      <div className="mk-pic mo-hero-block">
        <div className="mk-pic__top">
          <div>
            <h2 id="mk-what" className="mk-pic__figure"><span className="pm-settle">{seen ? said(seen.worth) : answer}</span></h2>
            <p className="mk-pic__line" aria-live="polite">
              {seen ? seen.out ? <>at {seen.age}. The savings have run out.</> : <>saved at {seen.age}, {seen.working ? 'still working' : 'living on it'}.</>
                : plan.runsOut !== null ? !v.saved && !v.saves ? <>Nothing is saved or put in yet.</> : first === null ? <>At this pace the money does not last to {lasts}, whenever you stop. Stop at {stop} and it runs out at <b>{plan.runsOut}</b>.</> : <>Stop at {stop} and the money runs out at <b>{plan.runsOut}</b>, living on {rupees(v.cost)} a month.</>
                : <>{early && stop === v.age ? 'your savings could already' : 'your savings could'} pay for {rupees(v.cost)} a month until you are <b>{lasts}</b>{social ? <>, with Social Security from {v.claim}</> : null}.</>}
            </p>
          </div>
        </div>
        <Life plan={plan} at={at} onAt={setAt} />
        <dl className="mk-sums">
          <div><dt><i data-part="paid" />Saved at {stop}</dt><dd>{said(plan.saved)}</dd></div>
          <div><dt><i data-part="grew" />Left at {lasts}</dt><dd>{plan.runsOut === null ? said(plan.left) : 'Nothing'}</dd></div>
          <div><dt>Social Security, a month</dt><dd>{social ? rupees(social) : 'None'}</dd></div>
        </dl>
        <p className="mk-pic__small">In today’s money, prices rising {rate(v.inflation)} a year.</p>
      </div>

      <div className="pm-panel mk-set">
        <p className="mk-live" aria-hidden><b>{answer}</b><span>{plan.runsOut === null ? `Lasts to ${lasts}` : `Stop at ${stop}, runs out at ${plan.runsOut}`}</span></p>
        {filled}
        <Dial kind="years" min={18} max={75} step={1} label="Your age" value={v.age} onChange={put('age')} />
        <Dial kind="money" stops={US_MONTHLY.slice(1)} most={US_MOST_MONTHLY} least={100_00} label="A month will cost, at today’s prices" value={v.cost} onChange={put('cost')} hint={own?.month === v.cost ? `The usual month in ${example ? 'the example’s' : 'your'} accounts.` : 'With health insurance, if you stop before Medicare at 65.'} />
        <Dial kind="money" stops={US_AMOUNT} label="Saved already" value={v.saved} onChange={put('saved')} hint="Without the home you live in." />
        <Dial kind="money" stops={US_MONTHLY} most={US_MOST_MONTHLY} label="Put in each month" value={v.saves} onChange={put('saves')} hint="With your 401(k) and your employer’s match." />
        <Dial kind="years" min={v.age} max={lasts - 1} step={1} label="Stop working at" value={stop} onChange={put('stopAt')} hint={chosen !== null && chosen !== first ? <button type="button" className="pm-textbtn" onClick={() => put('stopAt')(0)}>{first === null ? 'Start again' : `Back to the soonest, ${first}`}</button> : first === null ? 'No age lasts yet.' : 'The soonest that lasts.'} />
        <details className="mk-assume">
          <summary>What this assumes</summary>
          <Dial kind="money" stops={US_AMOUNT} label="Your pay a year, before tax" value={v.pay} onChange={put('pay')} hint="For a rough Social Security figure. ssa.gov has yours." />
          <Dial kind="years" min={CLAIM.first} max={CLAIM.last} step={1} label="Take Social Security at" value={v.claim} onChange={put('claim')} />
          <Dial kind="percent" min={0} max={0.35} step={0.01} label="Tax on what you take out" value={v.later} onChange={put('later')} hint="Your guess." />
          <Dial kind="percent" min={0} max={0.15} step={0.005} label="Growth a year until you stop" value={v.before} onChange={put('before')} hint="Your guess." />
          <Dial kind="percent" min={0} max={0.12} step={0.005} label="Growth a year after" value={v.after} onChange={put('after')} hint="Your guess." />
          <Dial kind="percent" min={0} max={0.25} step={0.01} label="Pay in more each year" value={v.savesStep} onChange={put('savesStep')} />
          <Dial kind="percent" min={0.01} max={0.08} step={0.005} label="Prices rise, a year" value={v.inflation} onChange={put('inflation')} />
          <Dial kind="years" min={70} max={105} step={1} label="The money has to last until" value={lasts} onChange={put('lasts')} />
        </details>
        {own && plan.runsOut === null && stop > v.age ? <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mk-goal" onClick={() => onGoal(`Stop working at ${stop}`, target, `${Number(today.slice(0, 4)) + stop - v.age}-${today.slice(5, 7)}`)}>Make it a goal</button> : null}
      </div>

      <ul className="mk-notes">
        {moves.map((m) => <li key={m.line} className="pm-panel"><strong>{m.figure ?? 'Still not enough'}</strong><span>{m.line}</span></li>)}
      </ul>
      <p className="mo-note mk-stage__note">{stop < 60 ? 'An estimate. Before 59½, a 401(k) or IRA usually takes 10% more.' : 'An estimate. Bad years just after you stop do the most harm.'}</p>
    </section>
  )
}
