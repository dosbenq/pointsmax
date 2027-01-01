'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { showToast } from '@/components/ui/Toast'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import type { Goal, OwnKind } from '@/lib/money/own'
import { growthTakesOver, inTodaysMoney, paidInTodaysMoney, type Plan } from '@/lib/money/plan/plans'
import { brokeragePlan, collegePlan, hsaPlan, iraPlan, k401Plan, savingsPlan, usSideBySide, type K401Plan, type UsPlanId } from '@/lib/money/us/plans'
import { HSA, hsaLimit, iraLimit, k401Limit, rothLimit, topRate, US_RULES, US_RULES_CHECKED } from '@/lib/money/us/rules'
import { Countries } from '../Countries'
import { MoneyNav } from '../MoneyNav'
import { Dial, US_AMOUNT, US_MONTHLY, US_MOST_MONTHLY } from '../plan/Dial'
import { Growth } from '../plan/Growth'
import { rate, years } from '../plan/inputs'
import { usePlanMoney } from '../plan/use-plan-money'
import { useWords } from '../region'
import { percent } from '../words'
import { Filing } from './Filing'
import { US_DEFAULTS, type SetUs, type UsInputs } from './inputs'
import { UsMortgage } from './UsMortgage'
import { UsRetire } from './UsRetire'

interface Place { id: UsPlanId; tab: string; name: string; out: string; tone: string }
/** `tone`: the plan whose colour it takes (plan.css). */
const PLACES: Place[] = [
  { id: 'fund', tab: 'Index funds', name: 'Index funds', out: 'Out any day', tone: 'fund' },
  { id: 'k401', tab: '401(k)', name: '401(k)', out: 'Out from 59½', tone: 'epf' },
  { id: 'ira', tab: 'IRA', name: 'Roth IRA', out: 'What you put in, any day; growth from 59½', tone: 'nps' },
  { id: 'hsa', tab: 'HSA', name: 'HSA', out: 'Out any day, for health costs', tone: 'ssy' },
  { id: 'c529', tab: '529 plan', name: '529 plan', out: 'Out any day, for school', tone: 'ppf' },
  { id: 'save', tab: 'Savings and CDs', name: 'Savings account', out: 'Out any day', tone: 'fd' },
]
type AskId = 'loan' | 'retire'
const ASKS: { id: AskId; tab: string; tone: string }[] = [{ id: 'loan', tab: 'Mortgage', tone: 'loan' }, { id: 'retire', tab: 'Stop working', tone: 'retire' }]
const isPlan = (x: string | null): x is UsPlanId => PLACES.some((p) => p.id === x)
const isAsk = (x: string | null): x is AskId => ASKS.some((a) => a.id === x)

const USES: Record<UsPlanId | AskId, (keyof UsInputs)[]> = {
  fund: ['fundMonthly', 'fundStart'], k401: ['pay', 'k401Start'], ira: ['iraStart'], hsa: ['hsaStart'], c529: ['c529Start'], save: ['saveStart'],
  loan: ['loanAmount'], retire: ['cost', 'saved', 'saves'],
}
const HEAD: Record<AskId | 'save', string> = { save: 'See what your saving becomes', loan: 'See what a mortgage really costs', retire: 'See when you could stop working' }
const RULES_FOR: Record<AskId | 'save', string[]> = { save: ['k401', 'ira', 'hsa', 'c529', 'tax', 'fund'], loan: ['loan', 'fund'], retire: ['retire', 'k401', 'ira', 'tax'] }
const OWN: Record<UsPlanId, OwnKind[]> = { fund: [], k401: ['401k'], ira: ['ira'], hsa: ['hsa'], c529: ['529'], save: ['savings', 'cd'] }

interface Note { figure: string; line: ReactNode }

function Pick({ label, options, value, onChange }: { label: string; options: [name: string, value: boolean][]; value: boolean; onChange(v: boolean): void }) {
  return (
    <div className="mk-slab" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="pm-chips">{options.map(([name, v]) => <button key={name} type="button" className="pm-chip" aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}</div>
    </div>
  )
}

/** Six ways Americans save, a mortgage and the age work can stop: set the figures, see the years. */
export function UsCalculators() {
  const { said, rupees, inFull } = useWords()
  const search = useSearch()
  const params = new URLSearchParams(search)
  const asked = params.get('plan')
  const ask = isAsk(asked) ? asked : null
  const plan: UsPlanId = isPlan(asked) ? asked : 'fund'
  const { today, example, own, change } = usePlanMoney()
  const [touched, setTouched] = useState<Partial<UsInputs>>({})
  const [usesOwn, setUsesOwn] = useState(true)
  const [real, setReal] = useState(false)
  const [at, setAt] = useState<number | null>(null)

  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const strip = tabs.current
    const on = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (strip && on) strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2
  }, [asked])

  const known = useMemo((): Partial<UsInputs> => {
    if (!own) return {}
    const f: Partial<UsInputs> = {}
    const typed = (...kinds: OwnKind[]) => kinds.reduce((n, k) => n + (own.typed[k] ?? 0), 0)
    if (own.invests) { f.fundMonthly = own.invests; f.saves = own.invests }
    if (own.funds) f.fundStart = own.funds
    if (own.pay) {
      // What reaches the bank is after tax and a 401(k): about three quarters of the pay.
      f.pay = Math.round((own.pay * 12) / 0.75 / 1000_00) * 1000_00
      f.income = f.pay
    }
    if (typed('401k')) f.k401Start = typed('401k')
    if (typed('ira')) f.iraStart = typed('ira')
    if (typed('hsa')) f.hsaStart = typed('hsa')
    if (typed('529')) f.c529Start = typed('529')
    if (typed('savings', 'cd')) f.saveStart = typed('savings', 'cd')
    if (own.homeLoan) f.loanAmount = own.homeLoan
    if (own.month) f.cost = own.month
    const saved = (own.portfolio ?? 0) + typed('401k', 'ira', 'savings', 'cd')
    if (saved) f.saved = saved
    return f
  }, [own])
  const v: UsInputs = { ...US_DEFAULTS, ...(usesOwn ? known : {}), ...touched }
  const set: SetUs = (key) => (value) => { setAt(null); setTouched((t) => ({ ...t, [key]: value })) }
  const choose = (id: UsPlanId | AskId) => {
    params.set('plan', id)
    setAt(null)
    replaceSearch(`?${params}`)
  }

  const who = { income: v.income, filing: v.filing }
  const until = Math.max(v.until, v.age + 1)
  const rothMost = rothLimit(v.income, v.age, v.filing)
  const iraMost = v.iraRoth ? rothMost : iraLimit(v.age)
  const fundAt = { start: v.fundStart, monthly: v.fundMonthly, step: v.fundStep, years: v.fundYears, rate: v.fundRate, ...who }
  const k401At = { start: v.k401Start, salary: v.pay, share: v.share, match: v.match, upTo: v.upTo, raise: v.raise, age: v.age, until, rate: v.fundRate, roth: v.k401Roth, later: v.later, inflation: v.inflation }
  const iraAt = { start: v.iraStart, yearly: Math.min(v.iraYearly, iraMost), age: v.age, until, rate: v.fundRate, roth: v.iraRoth, later: v.later }
  const hsaAt = { start: v.hsaStart, yearly: v.hsaYearly, family: v.family, age: v.age, years: v.hsaYears, rate: v.fundRate }
  const collegeAt = { start: v.c529Start, monthly: v.c529Monthly, years: v.c529Years, rate: v.fundRate }
  const saveAt = { start: v.saveStart, monthly: v.saveMonthly, years: v.saveYears, rate: v.saveRate, ...who }
  const result: Plan = plan === 'fund' ? brokeragePlan(fundAt) : plan === 'k401' ? k401Plan(k401At) : plan === 'ira' ? iraPlan(iraAt) : plan === 'hsa' ? hsaPlan(hsaAt) : plan === 'c529' ? collegePlan(collegeAt) : savingsPlan(saveAt)
  const k401 = plan === 'k401' ? (result as K401Plan) : null
  const aged = plan === 'k401' || plan === 'ira'
  const place = PLACES.find((p) => p.id === plan)!
  const name = plan === 'ira' ? (v.iraRoth ? 'Roth IRA' : 'traditional IRA') : place.name
  const top = topRate(v.income, v.filing)

  const span = result.years.length
  const now = (amount: number, year = span) => (real ? inTodaysMoney(amount, year, v.inflation) : amount)
  const realPaid = paidInTodaysMoney(result, v.inflation, 0.5)
  const paidBy = (i: number) => (real ? (realPaid[i] ?? result.paid) : (result.years[i]?.paid ?? result.paid))
  const firstYear = Number(today.slice(0, 4))
  const bars = result.years.map((y, i) => ({ year: y.year, name: aged ? String(v.age + y.year) : String(firstYear + y.year), paid: paidBy(i), worth: now(y.worth, y.year), cards: 0 }))
  const takes = growthTakesOver(result)
  const seen = at !== null ? (result.years[at] ?? null) : null
  const upTo = seen ? seen.year - 1 : span - 1
  const [paidIn, grewTo] = [paidBy(upTo), now(result.years[upTo]?.worth ?? result.worth, upTo + 1)]

  const lead = plan === 'fund' ? `from index funds in ${years(v.fundYears)}, after federal tax`
    : plan === 'k401' ? `from your 401(k) at ${until}, after tax`
    : plan === 'ira' ? `from a ${name} at ${until}, ${v.iraRoth ? 'with no tax to pay' : 'after tax'}`
    : plan === 'hsa' ? `for health costs in ${years(v.hsaYears)}, with no tax to pay`
    : plan === 'c529' ? `for school in ${years(v.c529Years)}, with no tax to pay`
    : `from savings in ${years(v.saveYears)}, after federal tax`

  // The growth missed, without the payments that would not have been made.
  const later = (p: Plan) => said(now(Math.max(0, result.keep - p.keep - (result.paid - p.paid))))
  const grown: Note = takes ? { figure: aged ? `At ${v.age + takes.year}` : `Year ${takes.year}`, line: 'is when growth starts adding more in a year than is put in.' } : { figure: percent(result.worth ? (result.worth - result.paid) / result.worth : 0, 0), line: 'of the end amount is growth.' }
  const notes: Note[] = plan === 'fund' ? [
    { figure: later(brokeragePlan({ ...fundAt, years: Math.max(1, v.fundYears - 1) })), line: 'of growth is what you would miss by starting a year later.' },
    { figure: said(now(brokeragePlan({ ...fundAt, monthly: v.fundMonthly + 100_00 }).keep - result.keep)), line: 'is what $100 more a month would add.' },
    grown,
  ] : k401 ? [
    { figure: rupees(k401.now.employer), line: 'a year is what your employer adds.' },
    k401.now.missed ? { figure: rupees(k401.now.missed), line: `more a year from your employer if you put in ${percent(v.upTo, 0)} of your pay.` } : { figure: v.match && v.upTo ? 'All of it' : 'No match', line: v.match && v.upTo ? 'of your employer’s match is yours at this share.' : 'from your employer is set here.' },
    k401.now.capped ? { figure: rupees(k401Limit(v.age)), line: 'is the most you can put in this year. Your share goes past it.' } : v.k401Roth ? grown : { figure: rupees(k401.now.you * top), line: `off this year’s federal tax, at your top rate of ${percent(top, 0)}.` },
  ] : plan === 'ira' ? [
    v.iraRoth && !rothMost ? { figure: 'Not directly', line: 'Your income is too high to pay into a Roth IRA this year.' } : v.iraYearly > iraMost ? { figure: rupees(iraMost), line: 'is the most you can put in this year, at your age and income.' } : v.iraRoth ? { figure: said(now(iraPlan({ ...iraAt, roth: false }).tax)), line: 'of tax later is what the Roth saves you, next to a traditional IRA.' } : { figure: rupees(iraAt.yearly * top), line: `off this year’s federal tax, at ${percent(top, 0)}. With a plan at work, higher incomes get less or none.` },
    { figure: later(iraPlan({ ...iraAt, until: Math.max(v.age + 1, until - 1) })), line: 'of growth is what you would miss by starting a year later.' },
    { figure: `${rupees(iraLimit(50))}`, line: 'is the most a year from age 50.' },
  ] : plan === 'hsa' ? [
    { figure: rupees(Math.min(v.hsaYearly, hsaLimit(v.family, v.age)) * top), line: `off this year’s federal tax, at your top rate of ${percent(top, 0)}.` },
    v.hsaYearly > hsaLimit(v.family, v.age) ? { figure: rupees(hsaLimit(v.family, v.age)), line: 'is the most you can put in this year, your employer’s part included.' } : grown,
    { figure: 'From 65', line: 'you can spend it on anything, taxed like a 401(k).' },
  ] : plan === 'c529' ? [
    { figure: later(collegePlan({ ...collegeAt, years: Math.max(1, v.c529Years - 1) })), line: 'of growth is what you would miss by starting a year later.' },
    { figure: said(now(collegePlan({ ...collegeAt, monthly: v.c529Monthly + 50_00 }).keep - result.keep)), line: 'is what $50 more a month would add.' },
    { figure: '$35,000', line: 'of what is left over can move to the child’s Roth IRA, once the plan is 15 years old.' },
  ] : [
    { figure: percent(v.saveRate * (1 - top)), line: `is what ${percent(v.saveRate)} really pays you after ${percent(top, 0)} federal tax.` },
    { figure: said(inTodaysMoney(result.keep, span, v.inflation)), line: `is what it buys in today’s money, with prices rising ${percent(v.inflation, 0)} a year.` },
    { figure: '$250,000', line: 'a person, a bank is insured by the FDIC.' },
  ]

  const match = v.upTo ? v.match : 0
  const sideMost = Math.floor(HSA[v.family ? 'family' : 'self'] / 12)
  const sideMonthly = Math.min(v.sideMonthly, sideMost)
  const side = usSideBySide(sideMonthly, v.sideYears, { fund: v.fundRate, save: v.saveRate, later: v.later, match, ...who })
  const most = Math.max(...side.map((s) => s.keep), 1)

  const addGoal = (title: string, target: number, by: string, from: string[]) => {
    const goal: Goal = { id: crypto.randomUUID(), name: title, target: Math.round(target / 1000_00) * 1000_00, unit: 'amount', by, from }
    if (change((s) => ({ ...s, goals: [...s.goals, goal] }))) showToast({ text: example ? 'With your own money, this becomes a goal on Net worth.' : `${goal.name} is now a goal.`, link: example ? undefined : { label: 'See your goals', href: '/us/money/worth' } })
  }
  const ids = (...kinds: OwnKind[]) => kinds.flatMap((k) => own?.typedIds[k] ?? [])
  const uses = USES[ask ?? plan].filter((k) => known[k] !== undefined)
  const fills = own !== null && usesOwn && uses.length > 0
  const filled = fills ? <p className="mk-own">Filled in from {example ? 'the example’s' : 'your'} accounts. <button type="button" className="pm-textbtn" onClick={() => setUsesOwn(false)}>Start blank</button></p>
    : own && uses.length ? <p className="mk-own"><button type="button" className="pm-textbtn" onClick={() => { setTouched({}); setUsesOwn(true) }}>Fill in from {example ? 'the example’s' : 'your'} accounts</button></p>
    : ask ? <p className="mk-own">Example figures. Set your own.</p> : null
  const growth = <Dial kind="percent" min={0} max={0.15} step={0.005} label="Growth a year" value={v.fundRate} onChange={set('fundRate')} hint="Your guess. No fund can promise one." />
  const taxed = <>
    <Dial kind="money" stops={US_AMOUNT} label="Household income a year, before tax" value={v.income} onChange={set('income')} hint={fills && known.income === v.income ? 'Our guess, from your pay.' : undefined} />
    <Filing value={v.filing} onChange={set('filing')} />
  </>

  return (
    <div className="mo mk ph-no-capture">
      <MoneyNav page="calculators" example={example} />
      <header className="mk-head"><h1 className="pm-h1">{HEAD[ask ?? 'save']}</h1></header>

      <div ref={tabs} className="mk-tabs" role="group" aria-label="What to work out">
        {[...PLACES, ...ASKS].map((p) => <button key={p.id} type="button" data-plan={p.tone} aria-pressed={p.id === (ask ?? plan)} onClick={() => choose(p.id)}>{p.tab}</button>)}
      </div>

      {ask === 'loan' ? <UsMortgage {...{ v, set, own, example, today, filled }} /> : null}
      {ask === 'retire' ? <UsRetire {...{ v, set, own, example, today, filled }} onGoal={(title, target, by) => addGoal(title, target, by, [...(own?.portfolioIds ?? []), ...ids('401k', 'ira', 'savings', 'cd')])} /> : null}
      {ask ? null : <>
        <section className="mk-stage" data-plan={place.tone} aria-labelledby="mk-what">
          <div className="mk-pic mo-hero-block">
            <div className="mk-pic__top">
              <div>
                <h2 id="mk-what" className="mk-pic__figure"><span key={plan} className="pm-settle">{said(seen ? now(seen.worth, seen.year) : now(result.keep))}</span></h2>
                <p className="mk-pic__line" aria-live="polite">{seen ? <>{aged ? `at ${v.age + seen.year}` : `by the end of ${firstYear + seen.year}`}, before tax, on <b>{said(paidIn)}</b> put in{real ? ', in today’s money' : ''}.</> : <>{lead}{real ? ', in today’s money' : ''}.</>}</p>
              </div>
              <button type="button" className="mk-real" aria-pressed={real} onClick={() => setReal((r) => !r)}>In today’s money</button>
            </div>
            <Growth bars={bars} at={at} onAt={setAt} takeover={takes ? takes.year - 1 : null} label="Year by year" />
            <dl className="mk-sums">
              <div><dt><i data-part="paid" />{k401 ? 'Put in by both' : 'You put in'}</dt><dd>{said(paidIn)}</dd></div>
              <div><dt><i data-part="grew" />{grewTo < paidIn ? 'Prices take' : 'Growth adds'}</dt><dd>{said(Math.abs(grewTo - paidIn))}</dd></div>
              <div><dt>Tax takes</dt><dd>{result.tax ? said(now(result.tax)) : 'Nothing'}</dd></div>
            </dl>
            {real ? <p className="mk-pic__small">Prices rising {percent(v.inflation, 0)} a year.</p> : null}
          </div>

          <div className="pm-panel mk-set">
            <p className="mk-live" aria-hidden><b>{said(now(result.keep))}</b><span>{place.tab}</span></p>
            {filled}
            {plan === 'fund' ? <>
              <Dial kind="money" stops={US_MONTHLY} most={US_MOST_MONTHLY} label="Each month" value={v.fundMonthly} onChange={set('fundMonthly')} />
              <Dial kind="money" stops={US_AMOUNT} label="Already invested, or a lump sum" value={v.fundStart} onChange={set('fundStart')} hint={v.fundStart ? 'Tax on gains it has made already is not counted.' : undefined} />
              <Dial kind="years" min={1} max={45} step={1} label="Years" value={v.fundYears} onChange={set('fundYears')} />
              {growth}
              <Dial kind="percent" min={0} max={0.25} step={0.01} label="Pay in more each year" value={v.fundStep} onChange={set('fundStep')} />
              {taxed}
            </> : null}
            {plan === 'k401' ? <>
              <Dial kind="money" stops={US_AMOUNT} label="Your pay a year, before tax" value={v.pay} onChange={set('pay')} hint={fills && known.pay === v.pay ? 'Our guess, from what reaches your bank.' : undefined} />
              <Dial kind="percent" min={0} max={0.5} step={0.01} label="You put in, of your pay" value={v.share} onChange={set('share')} hint={`${rupees(k401!.now.you / 12)} a month.`} />
              <Dial kind="percent" min={0} max={1} step={0.25} label="Your employer matches" value={v.match} onChange={set('match')} hint="Of each dollar you put in." />
              <Dial kind="percent" min={0} max={0.15} step={0.01} label="On up to this much of your pay" value={v.upTo} onChange={set('upTo')} />
              <Pick label="Which kind" options={[['Traditional', false], ['Roth', true]]} value={v.k401Roth} onChange={set('k401Roth')} />
              <Dial kind="money" stops={US_AMOUNT} label="In it already" value={v.k401Start} onChange={set('k401Start')} />
              <Dial kind="years" min={18} max={74} step={1} label="Your age" value={v.age} onChange={set('age')} />
              <Dial kind="years" min={v.age + 1} max={75} step={1} label="Until you are" value={until} onChange={set('until')} />
              {growth}
              <Dial kind="percent" min={0} max={0.2} step={0.01} label="Raise each year" value={v.raise} onChange={set('raise')} />
              <Dial kind="percent" min={0} max={0.37} step={0.01} label="Tax when you take it out" value={v.later} onChange={set('later')} hint={v.k401Roth ? 'Your guess. Only on your employer’s part.' : 'Your guess.'} />
            </> : null}
            {plan === 'ira' ? <>
              <Pick label="Which kind" options={[['Roth', true], ['Traditional', false]]} value={v.iraRoth} onChange={set('iraRoth')} />
              <Dial kind="money" stops={US_AMOUNT.slice(1, 9)} most={iraLimit(v.age)} label="Each year" value={Math.min(v.iraYearly, iraLimit(v.age))} onChange={set('iraYearly')} hint={`${rupees(iraMost)} at most this year.`} />
              <Dial kind="money" stops={US_AMOUNT} label="In it already" value={v.iraStart} onChange={set('iraStart')} />
              <Dial kind="years" min={18} max={74} step={1} label="Your age" value={v.age} onChange={set('age')} />
              <Dial kind="years" min={v.age + 1} max={75} step={1} label="Until you are" value={until} onChange={set('until')} />
              {growth}
              {v.iraRoth ? null : <Dial kind="percent" min={0} max={0.37} step={0.01} label="Tax when you take it out" value={v.later} onChange={set('later')} hint="Your guess." />}
              {taxed}
            </> : null}
            {plan === 'hsa' ? <>
              <Pick label="Your health plan covers" options={[['Only you', false], ['A family', true]]} value={v.family} onChange={(f) => { set('family')(f); set('hsaYearly')(hsaLimit(f, v.age)) }} />
              <Dial kind="money" stops={US_AMOUNT.slice(0, 15)} most={hsaLimit(v.family, v.age)} label="Each year" value={Math.min(v.hsaYearly, hsaLimit(v.family, v.age))} onChange={set('hsaYearly')} hint={`${rupees(hsaLimit(v.family, v.age))} at most this year. Needs a high-deductible plan.`} />
              <Dial kind="money" stops={US_AMOUNT} label="In it already" value={v.hsaStart} onChange={set('hsaStart')} />
              <Dial kind="years" min={18} max={64} step={1} label="Your age" value={Math.min(64, v.age)} onChange={set('age')} />
              <Dial kind="years" min={1} max={45} step={1} label="Years" value={v.hsaYears} onChange={set('hsaYears')} />
              {growth}
              {taxed}
            </> : null}
            {plan === 'c529' ? <>
              <Dial kind="money" stops={US_MONTHLY} most={US_MOST_MONTHLY} label="Each month" value={v.c529Monthly} onChange={set('c529Monthly')} />
              <Dial kind="money" stops={US_AMOUNT} label="In it already" value={v.c529Start} onChange={set('c529Start')} />
              <Dial kind="years" min={1} max={25} step={1} label="Years until school" value={v.c529Years} onChange={set('c529Years')} />
              {growth}
            </> : null}
            {plan === 'save' ? <>
              <Dial kind="money" stops={US_AMOUNT} label="Saved now" value={v.saveStart} onChange={set('saveStart')} />
              <Dial kind="money" stops={US_MONTHLY} most={US_MOST_MONTHLY} label="And each month" value={v.saveMonthly} onChange={set('saveMonthly')} />
              <Dial kind="years" min={1} max={20} step={1} label="Years" value={v.saveYears} onChange={set('saveYears')} />
              <Dial kind="percent" min={0} max={0.08} step={0.0025} label="Interest a year" value={v.saveRate} onChange={set('saveRate')} hint="Our guess. Put in your bank’s APY." />
              {taxed}
            </> : null}
            {own ? <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mk-goal" onClick={() => addGoal(`${plan === 'ira' ? `${v.iraRoth ? 'Roth' : 'Traditional'} IRA` : place.name} by ${firstYear + span}`, result.keep, `${firstYear + span}-${today.slice(5, 7)}`, plan === 'fund' ? own.fundIds : ids(...OWN[plan]))}>Make <span className="mk-hide">{said(result.keep)}</span> a goal</button> : null}
          </div>

          <ul className="mk-notes">{notes.map((n, i) => <li key={i} className="pm-panel"><strong>{n.figure}</strong><span>{n.line}</span></li>)}</ul>
        </section>

        {plan === 'fund' ? <Target at={fundAt} onUse={(m) => { set('fundMonthly')(m); document.getElementById('mk-what')?.scrollIntoView({ block: 'center' }) }} /> : null}

        <section className="mo-section" aria-labelledby="mk-side-h">
          <h2 id="mk-side-h" className="pm-h2">The same pay, five places</h2>
          <p className="mo-say">{rupees(sideMonthly)} a month of your pay before tax, for {years(v.sideYears)}, and what is yours after every federal tax. Funds at {rate(v.fundRate)} are a guess.</p>
          <div className="pm-panel mk-side">
            <div className="mk-side__set">
              <Dial kind="money" stops={US_MONTHLY.filter((m) => m > 0 && m <= sideMost)} most={sideMost} least={5_00} label="Each month" value={sideMonthly} onChange={set('sideMonthly')} hint={`${rupees(sideMost)} at most, so that an HSA takes it too.`} />
              <Dial kind="years" min={1} max={45} step={1} label="Years" value={v.sideYears} onChange={set('sideYears')} />
            </div>
            <ul>
              {side.map((s) => {
                const p = PLACES.find((x) => x.id === s.id)!
                const paid = Math.min(s.goesIn * 12 * v.sideYears, s.keep)
                return (
                  <li key={s.id} data-plan={p.tone}>
                    <button type="button" onClick={() => { choose(s.id); document.getElementById('mk-what')?.scrollIntoView({ block: 'center' }) }}>
                      <span className="mk-side__name">{p.name}<small>{s.id === 'k401' && match ? `${rupees(s.goesIn)} goes in, with your employer’s match` : s.goesIn < sideMonthly ? `${rupees(s.goesIn)} goes in, after tax` : p.out}</small></span>
                      <span className="mk-side__bar" aria-hidden><i data-part="paid" style={{ width: `${(paid / most) * 100}%` }} /><i data-part="grew" style={{ width: `${((s.keep - paid) / most) * 100}%` }} /></span>
                      <span className="mk-side__fig">{said(s.keep)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="mk-key"><span><i data-part="paid" />Put in</span><span><i data-part="grew" />Growth, after tax</span></p>
          </div>
        </section>
      </>}

      <section className="mo-section" aria-labelledby="mk-rules-h">
        <h2 id="mk-rules-h" className="pm-h2">The rates and rules used</h2>
        <p className="mo-say mk-plain">Estimates, not advice. Federal tax only. Checked on {inFull(US_RULES_CHECKED)}.</p>
        <ul className="pm-panel mk-rules">
          {US_RULES.filter((r) => RULES_FOR[ask ?? 'save'].includes(r.id)).map((r) => <li key={r.id}><strong>{r.name}</strong><span>{r.value}<small>{r.since}. <a className="pm-link" href={r.source.url} target="_blank" rel="noreferrer">{r.source.name}</a></small></span></li>)}
        </ul>
        {own ? null : <p className="mo-note mk-after"><Link className="pm-link" href={`/us/money/calculators?plan=${ask ?? plan}&example=1`}>See an example</Link></p>}
      </section>
      <Countries path="/calculators" />
    </div>
  )
}

/** The other way round: an amount to reach, and what it asks for each month. */
function Target({ at, onUse }: { at: Parameters<typeof brokeragePlan>[0]; onUse(v: number): void }) {
  const { rupees } = useWords()
  const [target, setTarget] = useState(1_000_000_00)
  const { start, step, years: span, rate: growth, income, filing } = at
  const needs = useMemo(() => {
    const enough = (fives: number) => brokeragePlan({ start, step, years: span, rate: growth, income, filing, monthly: fives * 5_00 }).keep >= target
    if (enough(0)) return 0
    let [low, high] = [0, 1]
    while (!enough(high) && high < 1e7) high *= 2
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2)
      if (enough(mid)) high = mid
      else low = mid
    }
    return high * 5_00
  }, [target, start, step, span, growth, income, filing])
  const now = at.monthly
  const share = needs ? Math.min(1, now / needs) : 1
  return (
    <section className="mo-section" aria-labelledby="mk-target-h">
      <h2 id="mk-target-h" className="pm-h2">Or start from what you need</h2>
      <div className="pm-panel mk-target" style={{ '--share': `${share * 100}%` } as CSSProperties}>
        <Dial kind="money" stops={US_AMOUNT.slice(10)} label={`To have in ${years(at.years)}`} value={target} onChange={setTarget} />
        <div>
          <p><strong>{needs ? rupees(needs) : 'Nothing more'}</strong> {needs ? `a month${at.step ? `, rising ${percent(at.step, 0)} a year` : ''}` : 'to pay in: what you have gets there.'}</p>
          <span className="mk-target__bar" aria-hidden><i /></span>
          <p className="mo-note">{needs > now ? `Your ${rupees(now)} a month is ${percent(share, 0)} of that. After tax, at ${rate(at.rate)} a year.` : `Your ${rupees(now)} a month is enough, after tax, at ${rate(at.rate)} a year.`}</p>
        </div>
        {needs > now ? <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onUse(needs)}>Show it above</button> : null}
      </div>
    </section>
  )
}
