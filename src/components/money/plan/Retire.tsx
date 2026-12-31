'use client'

import { useState, type CSSProperties } from 'react'
import { earliestStop, OTHER_FROM, retirePlan, type RetirePlan } from '@/lib/money/plan/retire'
import { rupees } from '../amount'
import { axisAmount, axisSteps, percent } from '../words'
import { AMOUNT, Dial, MONTHLY, MOST_MONTHLY } from './Dial'
import { rate, years, type AskProps } from './inputs'
import { everyFor, named, reading } from './reading'
import { said } from './said'

/** A bar for every year of a life: savings going up while work lasts, and down after it. */
function Life({ plan, at, onAt }: { plan: RetirePlan; at: number | null; onAt(i: number | null): void }) {
  const n = plan.years.length
  const most = Math.max(...plan.years.map((y) => y.worth))
  const steps = most > 0 ? axisSteps(most, 3) : [0]
  const top = steps.at(-1) || 1
  const every = everyFor(n)
  const works = plan.years.filter((y) => y.working).length
  const rest = Math.max(0, works - 1)
  const y = plan.years[at ?? rest]
  const spot = (i: number) => ({ '--x': `${(i / n) * 100}%` }) as CSSProperties
  const out = plan.years.findIndex((x) => x.out)
  return (
    <div className="mk-growth mk-life" data-reading={at !== null ? '' : undefined}>
      <div className="mk-growth__plot">
        {steps.slice(1).map((s) => <span key={s} className="mk-growth__rule" style={{ bottom: `${(s / top) * 100}%` }} aria-hidden><b>{axisAmount(s)}</b></span>)}
        <div className="mk-growth__bars" style={{ '--n': n } as CSSProperties} aria-label="Your savings, year by year of your life" aria-valuetext={`At ${y.age}: ${y.out ? 'nothing left' : `Rs ${axisAmount(y.worth)}`}`} {...reading(n, at, onAt, rest)}>
          {plan.years.map((x, i) => (
            <span key={x.age} className="mk-growth__bar" data-at={at === i ? '' : undefined}>
              {x.out ? <i data-part="out" /> : <i data-part={x.working ? 'paid' : 'grew'} style={{ height: `${(x.worth / top) * 100}%` }} />}
            </span>
          ))}
        </div>
        {works > 0 && works < n ? <span className="mk-life__mark" style={spot(works)} data-side={works / n > 0.6 ? 'left' : undefined} aria-hidden><b>Work stops, {plan.stop}</b></span> : null}
        {out > 0 ? <span className="mk-life__mark" data-out="" data-side={out / n > 0.6 ? 'left' : undefined} style={spot(out)} aria-hidden><b>Runs out, {plan.runsOut}</b></span> : null}
      </div>
      <div className="mk-growth__names" style={{ '--n': n } as CSSProperties} aria-hidden>
        {plan.years.map((x, i) => <span key={x.age} data-at={at === i ? '' : undefined}>{named(i, n, at, every) ? x.age : ''}</span>)}
      </div>
    </div>
  )
}

/** The age savings could carry a month like the visitor's own, and what moves it. */
export function Retire({ v, set, own, example, today, filled, savesNote, onGoal }: AskProps & { savesNote: string | null; onGoal(name: string, target: number, by: string): void }) {
  const [at, setAt] = useState<number | null>(null)
  const put: typeof set = (key) => (value) => { setAt(null); set(key)(value) }
  const lasts = Math.max(v.lasts, v.age + 2)
  const input = { age: v.age, until: lasts, start: v.saved, monthly: v.saves, step: v.savesStep, before: v.before, after: v.after, cost: v.cost, other: v.other, inflation: v.inflation }
  const first = earliestStop(input)
  const chosen = v.stopAt ? Math.min(lasts - 1, Math.max(v.age, v.stopAt)) : null
  const stop = chosen ?? first ?? Math.min(lasts - 1, Math.max(60, v.age + 1))
  const plan = retirePlan(input, stop)
  const seen = at === null ? null : plan.years[at]
  const early = first !== null && first === v.age
  const answer = plan.runsOut === null ? (stop === v.age ? 'Now' : `At ${stop}`) : first === null ? 'Not yet' : 'Too soon'

  // What moves the first age: the same sum with one thing changed.
  const shift = (change: Partial<typeof input>) => {
    const to = earliestStop({ ...input, ...change })
    if (first === null) return to === null ? null : `At ${to}`
    if (to === null) return 'Never'
    return to === first ? 'No sooner' : `${years(Math.abs(to - first))} ${to < first ? 'sooner' : 'later'}`
  }
  const more = Math.max(5_000_00, Math.round((v.saves * 0.2) / 1_000_00) * 1_000_00)
  const less = Math.round((v.cost * 0.1) / 500_00) * 500_00
  const than = first === null ? '' : `than ${first}, `
  const slower = shift({ before: Math.max(0, v.before - 0.02), after: Math.max(0, v.after - 0.02) })
  // With enough already, only what could undo it is worth saying.
  const moves = early ? [
    slower === 'No sooner' ? { figure: 'Still enough', line: 'if everything grows 2 points a year slower than you guessed.' } : { figure: slower, line: `than ${first}, if everything grows 2 points a year slower than you guessed. It can.` },
  ] : [
    { figure: shift({ monthly: v.saves + more }), line: `${than}by putting in ${rupees(more)} more a month.` },
    { figure: shift({ cost: v.cost - less }), line: `${than}by living on ${rupees(less)} a month less.` },
    { figure: slower === 'No sooner' ? 'No later' : slower, line: `${than}if everything grows 2 points a year slower than you guessed. It can.` },
  ]
  const target = plan.saved * (1 + v.inflation) ** (stop - v.age)

  return (
    <section className="mk-stage" data-plan="retire" aria-labelledby="mk-what">
      <div className="mk-pic mo-hero-block">
        <div className="mk-pic__top">
          <div>
            <h2 id="mk-what" className="mk-pic__figure"><span className="pm-settle">{seen ? said(seen.worth) : answer}</span></h2>
            <p className="mk-pic__line" aria-live="polite">
              {seen ? seen.out ? <>at {seen.age}. The money has run out.</> : <>saved at {seen.age}, {seen.working ? 'still working' : 'living on it'}.</>
                : plan.runsOut !== null ? !v.saved && !v.saves ? <>Nothing is saved or put in yet. Set either one and see how far it goes.</> : first === null ? <>At this pace the money does not last to {lasts}, whenever you stop. Stop at {stop} and it runs out at <b>{plan.runsOut}</b>.</> : <>Stop at {stop} and the money runs out at <b>{plan.runsOut}</b>, living on {rupees(v.cost)} a month.</>
                : <>{early && stop === v.age ? 'your savings could already' : 'your savings could'} pay for {rupees(v.cost)} a month, every month, until you are <b>{lasts}</b>.</>}
            </p>
          </div>
        </div>
        <Life plan={plan} at={at} onAt={setAt} />
        <dl className="mk-sums">
          <div><dt><i data-part="paid" />Saved at {stop}</dt><dd>{said(plan.saved)}</dd></div>
          <div><dt><i data-part="grew" />Left at {lasts}</dt><dd>{plan.runsOut === null ? said(plan.left) : 'Nothing'}</dd></div>
          <div><dt>Years of work left</dt><dd>{stop - v.age}</dd></div>
        </dl>
        <p className="mk-pic__small">All in today’s money, with prices rising {rate(v.inflation)} a year.</p>
      </div>

      <div className="pm-panel mk-set">
        <p className="mk-live" aria-hidden><b>{answer}</b><span>{plan.runsOut === null ? `Lasts to ${lasts}` : `Stop at ${stop}, runs out at ${plan.runsOut}`}</span></p>
        {filled}
        <Dial kind="years" min={18} max={75} step={1} label="Your age" value={v.age} onChange={put('age')} />
        <Dial kind="money" stops={MONTHLY.slice(1)} most={MOST_MONTHLY} least={1_000_00} label="A month will cost, at today’s prices" value={v.cost} onChange={put('cost')} hint={own?.month === v.cost ? `The usual month in ${example ? 'the example’s' : 'your'} statements. Take out what will have ended by then, such as a loan.` : undefined} />
        <Dial kind="money" stops={AMOUNT} label="Saved already" value={v.saved} onChange={put('saved')} hint="Funds, shares, EPF, PPF, NPS and deposits. Not the home you live in." />
        <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label="Put in each month" value={v.saves} onChange={put('saves')} hint={savesNote ?? 'With what goes into EPF from you and your employer.'} />
        <Dial kind="years" min={v.age} max={lasts - 1} step={1} label="Stop working at" value={stop} onChange={put('stopAt')} hint={chosen !== null && chosen !== first ? <button type="button" className="pm-textbtn" onClick={() => put('stopAt')(0)}>{first === null ? 'Start again' : `Back to the soonest, ${first}`}</button> : first === null ? 'No age lasts yet. Try putting in more, or living on less.' : 'The soonest that lasts. Slide it to try another.'} />
        <details className="mk-assume">
          <summary>What this assumes</summary>
          <Dial kind="percent" min={0} max={0.15} step={0.005} label="Growth a year until you stop" value={v.before} onChange={put('before')} hint="Your guess. No fund can promise one." />
          <Dial kind="percent" min={0} max={0.12} step={0.005} label="Growth a year after" value={v.after} onChange={put('after')} hint="Lower, because money you live on is usually kept somewhere calmer." />
          <Dial kind="percent" min={0} max={0.25} step={0.01} label="Pay in more each year" value={v.savesStep} onChange={put('savesStep')} />
          <Dial kind="percent" min={0.02} max={0.1} step={0.005} label="Prices rise, a year" value={v.inflation} onChange={put('inflation')} />
          <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label={`A pension or rent, a month, from ${OTHER_FROM}`} value={v.other} onChange={put('other')} hint="At today’s prices." />
          <Dial kind="years" min={70} max={100} step={1} label="The money has to last until" value={lasts} onChange={put('lasts')} />
        </details>
        {own && plan.runsOut === null && stop > v.age ? <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mk-goal" onClick={() => onGoal(`Stop working at ${stop}`, target, `${Number(today.slice(0, 4)) + stop - v.age}-${today.slice(5, 7)}`)}>Make it a goal</button> : null}
      </div>

      <ul className="mk-notes">
        {moves.map((m) => <li key={m.line} className="pm-panel"><strong>{m.figure ?? 'Still not enough'}</strong><span>{m.line}</span></li>)}
      </ul>
      <p className="mo-note mk-stage__note">Tax on what you sell is counted as if all of it were in share funds, {percent(0.125)} on gains above Rs 1.25 lakh a year. Growth never comes evenly: a few bad years just after you stop do more harm than the same years later. EPF and NPS have their own rules for when they can be taken out.</p>
    </section>
  )
}
