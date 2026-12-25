'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CardFace } from '@/components/ui/CardFace'
import { showToast } from '@/components/ui/Toast'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { useWallet } from '@/lib/guide/store/wallet-store'
import type { Goal, OwnKind } from '@/lib/money/own'
import { cardYear, type CardBack } from '@/lib/money/plan/cards'
import { epfMonth, epfPlan, fdPlan, fundPlan, growthTakesOver, inTodaysMoney, monthlyFor, npsPlan, paidInTodaysMoney, ppfPlan, sideBySide, ssyPlan, type NpsPlan, type Plan, type PlanId } from '@/lib/money/plan/plans'
import { EPF, GAINS, PPF, RULES, RULES_CHECKED, SSY } from '@/lib/money/plan/rules'
import { rupees } from '../amount'
import { MoneyNav } from '../MoneyNav'
import { inFull, percent } from '../words'
import { said } from './said'
import { AMOUNT, Dial, MONTHLY, MOST_MONTHLY, YEARLY } from './Dial'
import { Growth } from './Growth'
import { Together } from './Together'
import { usePlanMoney } from './use-plan-money'

interface Place { id: PlanId; tab: string; name: string; out: string }
const PLACES: Place[] = [
  { id: 'fund', tab: 'Mutual funds', name: 'Mutual fund', out: 'Out any day' },
  { id: 'ppf', tab: 'PPF', name: 'PPF', out: 'Out after 15 years' },
  { id: 'nps', tab: 'NPS', name: 'NPS', out: 'Out at 60, or after 15 years' },
  { id: 'epf', tab: 'EPF', name: 'EPF, or VPF on top', out: 'Out when you stop work' },
  { id: 'fd', tab: 'Fixed deposit', name: 'Fixed deposit', out: 'Out any day, for a small charge' },
  { id: 'ssy', tab: 'Sukanya Samriddhi', name: 'Sukanya Samriddhi', out: 'Out after 21 years' },
]
const isPlan = (x: string | null): x is PlanId => PLACES.some((p) => p.id === x)

const DEFAULTS = {
  fundMonthly: 10_000_00, fundStart: 0, fundYears: 15, fundRate: 0.1, fundStep: 0.05, target: 0,
  ppfYearly: 1_50_000_00, ppfStart: 0, ppfYears: 15, ssyStart: 0,
  npsMonthly: 5_000_00, npsStart: 0, age: 30, until: 60, npsRate: 0.09, npsStep: 0.05, npsPension: 0.4, pensionRate: 0.06,
  basic: 50_000_00, epfStart: 0, epfRaise: 0.08, epfYears: 20,
  fdStart: 1_00_000_00, fdMonthly: 0, fdYears: 5, fdRate: 0.065,
  slab: 0.3, inflation: 0.05,
  sideMonthly: 10_000_00, sideYears: 15,
}
type Inputs = typeof DEFAULTS
const SLABS = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3]

/** "10%", "6.5%": no decimal where there is none to say. */
const rate = (share: number): string => percent(share).replace('.0%', '%')
const years = (n: number): string => `${n} ${n === 1 ? 'year' : 'years'}`

interface Note { figure: string; line: ReactNode }

function Slab({ value, onChange }: { value: number; onChange(v: number): void }) {
  return (
    <div className="mk-slab" role="group" aria-label="Your income tax rate">
      <span>Your income tax rate</span>
      <div className="pm-chips">{SLABS.map((s) => <button key={s} type="button" className="pm-chip" aria-pressed={s === value} onClick={() => onChange(s)}>{percent(s, 0)}</button>)}</div>
    </div>
  )
}

/** Six ways India saves, one picture: set the figures, see the years. */
export function Calculators({ cards }: { cards: CardBack[] }) {
  const search = useSearch()
  const params = new URLSearchParams(search)
  const asked = params.get('plan')
  const plan: PlanId = isPlan(asked) ? asked : 'fund'
  const { today, example, own, change } = usePlanMoney()
  const { state: wallet } = useWallet()
  const [touched, setTouched] = useState<Partial<Inputs>>({})
  const [usesOwn, setUsesOwn] = useState(true)
  const [real, setReal] = useState(false)
  const [at, setAt] = useState<number | null>(null)
  const [cardOff, setCardOff] = useState(false)

  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // The strip scrolls to the chosen one, on phones; the page stays where it is.
    const strip = tabs.current
    const on = strip?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (strip && on) strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2
  }, [plan])

  const known = useMemo((): Partial<Inputs> => {
    if (!own) return {}
    const f: Partial<Inputs> = {}
    if (own.invests) { f.fundMonthly = own.invests; f.sideMonthly = own.invests }
    if (own.funds) f.fundStart = own.funds
    if (own.typed.ppf) f.ppfStart = own.typed.ppf
    if (own.typed.nps) f.npsStart = own.typed.nps
    if (own.typed.epf) f.epfStart = own.typed.epf
    if (own.typed.fd) f.fdStart = own.typed.fd
    if (own.pay) f.basic = Math.round(own.pay / 2 / 1000_00) * 1000_00
    return f
  }, [own])
  const v: Inputs = { ...DEFAULTS, ...(usesOwn ? known : {}), ...touched }
  const set = <K extends keyof Inputs>(key: K) => (value: Inputs[K]) => { setAt(null); setTouched((t) => ({ ...t, [key]: value })) }
  const choose = (id: PlanId) => {
    params.set('plan', id)
    setAt(null)
    replaceSearch(`?${params}`)
  }

  // A card sent over from the cards page, or the first one in the wallet, pays what it gives back into the fund.
  const sent = cards.find((c) => c.slug === params.get('card'))
  const held = wallet.cards.map((w) => cards.find((c) => c.slug === w.card)).find((c) => c !== undefined)
  const card = sent ?? held
  const spend = Number(params.get('spend')) * 100 || own?.spends?.amount || 40_000_00
  const cardPays = card ? cardYear(card, spend, 'best').monthly : 0
  const withCard = plan === 'fund' && sent !== undefined && !cardOff && cardPays > 0
  const setCard = (on: boolean) => {
    setCardOff(!on)
    if (on && !sent && card) { params.set('card', card.slug); params.set('spend', String(spend / 100)); replaceSearch(`?${params}`) }
  }

  const fundAt = { start: v.fundStart, monthly: v.fundMonthly, step: v.fundStep, years: v.fundYears, rate: v.fundRate }
  const npsAt = { start: v.npsStart, monthly: v.npsMonthly, step: v.npsStep, age: v.age, until: Math.max(v.until, v.age + 1), rate: v.npsRate, pensionShare: v.npsPension, pensionRate: v.pensionRate, slab: v.slab }
  const result: Plan = plan === 'fund' ? fundPlan(fundAt)
    : plan === 'ppf' ? ppfPlan({ start: v.ppfStart, yearly: v.ppfYearly, when: 'april', years: v.ppfYears })
    : plan === 'ssy' ? ssyPlan({ start: v.ssyStart, yearly: v.ppfYearly, when: 'april' })
    : plan === 'epf' ? epfPlan({ start: v.epfStart, basic: v.basic, raise: v.epfRaise, years: v.epfYears, slab: v.slab })
    : plan === 'fd' ? fdPlan({ start: v.fdStart, monthly: v.fdMonthly, years: v.fdYears, rate: v.fdRate, slab: v.slab })
    : npsPlan(npsAt)
  const boosted = withCard ? fundPlan({ ...fundAt, monthly: v.fundMonthly + cardPays, step: v.fundStep }) : null
  const all = boosted ?? result

  const span = result.years.length
  const now = (amount: number, year = span) => (real ? inTodaysMoney(amount, year, v.inflation) : amount)
  const mid = plan === 'ppf' || plan === 'ssy' ? 0 : 0.5
  const realPaid = paidInTodaysMoney(result, v.inflation, mid)
  const paidBy = (i: number) => (real ? (realPaid[i] ?? result.paid) : (result.years[i]?.paid ?? result.paid))
  const firstYear = Number(today.slice(0, 4))
  const bars = result.years.map((y, i) => ({
    year: y.year,
    name: plan === 'nps' ? String(v.age + y.year) : String(firstYear + y.year),
    paid: paidBy(i),
    worth: now(y.worth, y.year),
    cards: boosted ? now(boosted.years[i].worth - y.worth, y.year) : 0,
  }))
  const takes = growthTakesOver(result)
  const seen = at !== null ? (all.years[at] ?? null) : null
  const upTo = seen ? seen.year - 1 : span - 1
  const [paidIn, grewTo] = [paidBy(upTo), now(result.years[upTo]?.worth ?? result.worth, upTo + 1)]
  const nps = plan === 'nps' ? (result as NpsPlan) : null
  const epf = plan === 'epf' ? (result as ReturnType<typeof epfPlan>) : null
  const place = PLACES.find((p) => p.id === plan)!

  const lead = plan === 'fund' ? `from a mutual fund in ${years(v.fundYears)}, after tax`
    : plan === 'ppf' ? `from PPF in ${years(v.ppfYears)}, with no tax to pay`
    : plan === 'ssy' ? 'for your daughter after 21 years, with no tax to pay'
    : plan === 'epf' ? `in EPF after ${years(v.epfYears)} of work, yours and your employer’s`
    : plan === 'fd' ? `from a deposit in ${years(v.fdYears)}, after tax`
    : `at ${npsAt.until}, then ${said(now(nps!.pension))} a month for life`
  const headline = plan === 'nps' ? nps!.lump - nps!.tax : all.keep

  // The growth missed, without the payments that would not have been made.
  const later = (p: Plan) => said(now(Math.max(0, all.keep - p.keep - (all.paid - p.paid))))
  const notes: Note[] = plan === 'fund' ? [
    { figure: later(fundPlan({ ...fundAt, monthly: v.fundMonthly + (withCard ? cardPays : 0), years: v.fundYears - 1 })), line: 'of growth is what you would miss by starting a year later.' },
    { figure: said(now(fundPlan({ ...fundAt, monthly: v.fundMonthly + 1_000_00 }).keep - result.keep)), line: 'is what Rs 1,000 more a month would add.' },
    takes ? { figure: `Year ${takes.year}`, line: 'is when growth starts adding more in a year than you do.' } : { figure: percent(result.worth ? (result.worth - result.paid) / result.worth : 0, 0), line: 'of the end amount is growth. Give it longer and growth overtakes what you pay in.' },
  ] : plan === 'ppf' ? [
    { figure: said(now(result.keep - ppfPlan({ start: v.ppfStart, yearly: v.ppfYearly, when: 'monthly', years: v.ppfYears }).keep)), line: 'more by paying the whole year in by 5 April, not month by month. This picture assumes April.' },
    { figure: said(now(ppfPlan({ start: v.ppfStart, yearly: v.ppfYearly, when: 'april', years: v.ppfYears + PPF.block }).keep, v.ppfYears + PPF.block)), line: 'is what it becomes if you keep it going five years more.' },
    { figure: percent(PPF.rate / (1 - v.slab * (1 + GAINS.cess))), line: `is what a deposit would have to pay to match it, for someone taxed at ${percent(v.slab, 0)}.` },
  ] : plan === 'ssy' ? [
    { figure: '15 of 21', line: 'years are paid in. The last six grow on their own.' },
    { figure: percent(SSY.rate), line: 'a year, the joint best of the small savings schemes today. An account can be opened for a girl under 10.' },
    { figure: said(now(result.worth - result.paid)), line: 'of it is interest, and none of that is taxed.' },
  ] : plan === 'epf' ? [
    { figure: rupees(epfMonth(v.basic).employer), line: <>a month is what your employer adds here. Another {rupees(epfMonth(v.basic).pension)} goes to the pension scheme.</> },
    { figure: said(epf!.employer), line: `is put in by your employer over ${years(v.epfYears)}, before any interest.` },
    epf?.taxedFrom ? { figure: `Year ${epf.taxedFrom}`, line: `is when your own payments pass Rs 2.5 lakh a year. Interest on the part above that is taxed: ${said(now(result.tax))} in all, at ${percent(v.slab, 0)} and cess.` } : { figure: 'No tax', line: 'on the interest while your own payments stay under Rs 2.5 lakh a year, and none at the end after five years of work.' },
  ] : plan === 'fd' ? [
    { figure: percent(v.fdRate * (1 - v.slab * (1 + GAINS.cess))), line: `is what ${percent(v.fdRate)} really pays you after ${percent(v.slab, 0)} tax and cess.` },
    { figure: said(inTodaysMoney(result.keep, span, v.inflation)), line: `is what it buys in today’s money, with prices rising ${percent(v.inflation, 0)} a year.` },
    { figure: said(now(result.tax)), line: 'goes in tax, a little every year, whether or not you take the money out.' },
  ] : [
    { figure: nps!.tax ? said(now(nps!.tax)) : 'No tax', line: nps!.tax ? `in tax, because you take more than 60% at once. Leave 40% for the pension and there is none.` : 'on the amount you take out. Up to 60% comes out free; the pension is taxed as income.' },
    { figure: later(npsPlan({ ...npsAt, age: v.age + 1 })), line: 'of growth is what you would miss by starting a year later.' },
    { figure: 'About 0.9%', line: <>is what paying by credit card costs, and many cards give no points for it. <Link className="pm-link" href={`/money/cards${example ? '?example=1' : ''}#carried`}>Cards and investing</Link></> },
  ]

  const side = sideBySide(v.sideMonthly, v.sideYears, { fund: v.fundRate, nps: v.npsRate, fd: v.fdRate }, v.slab)
  const most = Math.max(...side.map((s) => s.keep + s.pension + s.tax), 1)

  const ownKind = ({ ppf: 'ppf', nps: 'nps', epf: 'epf', fd: 'fd' } as Partial<Record<PlanId, OwnKind>>)[plan]
  const keepGoal = () => {
    const goal: Goal = { id: crypto.randomUUID(), name: `${place.name} by ${firstYear + span}`, target: Math.round(headline / 1000_00) * 1000_00, unit: 'amount', by: `${firstYear + span}-${today.slice(5, 7)}`, from: ownKind ? (own?.typedIds[ownKind] ?? []) : (own?.fundIds ?? []) }
    if (change((s) => ({ ...s, goals: [...s.goals, goal] }))) showToast({ text: example ? 'With your own money, this becomes a goal on Net worth.' : `${goal.name} is now a goal.`, link: example ? undefined : { label: 'See your goals', href: '/money/worth' } })
  }
  const filled = own && usesOwn && Object.keys(known).length > 0

  return (
    <div className="mo mk ph-no-capture">
      <MoneyNav page="calculators" example={example} />
      <header className="mk-head">
        <h1 className="pm-h1">See what your saving becomes</h1>
        <p className="pm-lead">Each one is worked out the way it really pays, and the way it is really taxed.</p>
      </header>

      <div ref={tabs} className="mk-tabs" role="group" aria-label="What to work out">
        {PLACES.map((p) => <button key={p.id} type="button" data-plan={p.id} aria-pressed={p.id === plan} onClick={() => choose(p.id)}>{p.tab}</button>)}
      </div>

      <section className="mk-stage" data-plan={plan} aria-labelledby="mk-what">
        <div className="mk-pic mo-hero-block">
          <div className="mk-pic__top">
            <div>
              <h2 id="mk-what" className="mk-pic__figure"><span key={plan} className="pm-settle">{said(seen ? now(seen.worth, seen.year) : now(headline))}</span></h2>
              <p className="mk-pic__line" aria-live="polite">
                {seen ? <>{plan === 'nps' ? `at ${v.age + seen.year}` : `by the end of ${firstYear + seen.year}`}, before tax, on <b>{said(paidIn)}</b> put in{real ? ', in today’s money' : ''}.</> : <>{lead}{real ? ', in today’s money' : ''}.</>}
              </p>
            </div>
            <button type="button" className="mk-real" aria-pressed={real} onClick={() => setReal((r) => !r)}>In today’s money</button>
          </div>
          <Growth bars={bars} at={at} onAt={setAt} takeover={takes ? takes.year - 1 : null} label="Year by year" />
          <dl className="mk-sums">
            <div><dt><i data-part="paid" />{plan === 'epf' ? 'Put in by both' : 'You put in'}</dt><dd>{said(paidIn)}</dd></div>
            <div><dt><i data-part="grew" />{grewTo < paidIn ? 'Prices take' : 'Growth adds'}</dt><dd>{said(Math.abs(grewTo - paidIn))}</dd></div>
            {withCard ? <div><dt><i data-part="cards" />Your card adds</dt><dd>{said(bars[upTo]?.cards ?? 0)}</dd></div> : null}
            {nps ? <div><dt>Buys the pension</dt><dd>{said(now(nps.buys))}</dd></div> : <div><dt>Tax takes</dt><dd>{all.tax ? said(now(all.tax)) : 'Nothing'}</dd></div>}
          </dl>
          {real ? <p className="mk-pic__small">Today’s money means what it would buy now, with prices rising {percent(v.inflation, 0)} a year.</p> : null}
        </div>

        <div className="pm-panel mk-set">
          <p className="mk-live" aria-hidden><b>{said(now(headline))}</b><span>{place.name}</span></p>
          {filled ? <p className="mk-own">Filled in from {example ? 'the example’s' : 'your'} statements. <button type="button" className="pm-textbtn" onClick={() => setUsesOwn(false)}>Start blank</button></p>
            : own ? <p className="mk-own"><button type="button" className="pm-textbtn" onClick={() => { setTouched({}); setUsesOwn(true) }}>Fill in from {example ? 'the example’s' : 'your'} statements</button></p> : null}
          {plan === 'fund' ? <>
            <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label="Each month" value={v.fundMonthly} onChange={set('fundMonthly')} />
            <Dial kind="money" stops={AMOUNT} label="Already invested, or a lump sum" value={v.fundStart} onChange={set('fundStart')} hint={v.fundStart ? 'Tax on gains it has made already is not counted.' : undefined} />
            <Dial kind="years" min={1} max={40} step={1} label="Years" value={v.fundYears} onChange={set('fundYears')} />
            <Dial kind="percent" min={0} max={0.15} step={0.005} label="Growth a year" value={v.fundRate} onChange={set('fundRate')} hint="Your guess. No fund can promise one." />
            <Dial kind="percent" min={0} max={0.25} step={0.01} label="Pay in more each year" value={v.fundStep} onChange={set('fundStep')} />
            {card && cardPays > 0 ? (
              <label className="mk-cardrow">
                <span className="pm-cardpic pm-card__face" aria-hidden><CardFace card={card.face} /></span>
                <span><b>Add what your {card.name} gives back</b><small>{rupees(cardPays)} a month on {rupees(spend)} of spending</small></span>
                <input type="checkbox" checked={withCard} onChange={(e) => setCard(e.target.checked)} />
              </label>
            ) : <p className="mk-own"><Link className="pm-link" href={`/money/cards${example ? '?example=1' : ''}`}>Let a card pay into it</Link></p>}
          </> : null}
          {plan === 'ppf' || plan === 'ssy' ? <>
            <Dial kind="money" stops={YEARLY} most={PPF.most} label="Each year" value={v.ppfYearly} onChange={set('ppfYearly')} hint={`The most it takes in a year is Rs 1.5 lakh. That is ${rupees(Math.round(v.ppfYearly / 12))} a month.`} />
            <Dial kind="money" stops={AMOUNT} label="In it already" value={plan === 'ppf' ? v.ppfStart : v.ssyStart} onChange={set(plan === 'ppf' ? 'ppfStart' : 'ssyStart')} hint={plan === 'ssy' && v.ssyStart ? 'Counted as a new account. One that has run for some years ends sooner.' : undefined} />
            {plan === 'ppf' ? v.ppfStart ? <Dial kind="years" min={1} max={40} step={1} label="Years left to run" value={v.ppfYears} onChange={set('ppfYears')} hint="15 from the year it was opened, then five more at a time." /> : <Dial kind="years" min={15} max={40} step={5} label="Years" value={v.ppfYears} onChange={(n) => set('ppfYears')(Math.max(15, Math.round(n / 5) * 5))} hint="15 at least, then five more at a time." /> : null}
            <p className="mk-fixed"><b>{percent(plan === 'ppf' ? PPF.rate : SSY.rate)}</b> a year, set by the government every quarter. This holds today’s rate throughout.</p>
          </> : null}
          {plan === 'nps' ? <>
            <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label="Each month" value={v.npsMonthly} onChange={set('npsMonthly')} />
            <Dial kind="money" stops={AMOUNT} label="In it already" value={v.npsStart} onChange={set('npsStart')} />
            <Dial kind="years" min={18} max={59} step={1} label="Your age" value={v.age} onChange={set('age')} />
            <Dial kind="percent" min={0} max={0.14} step={0.005} label="Growth a year" value={v.npsRate} onChange={set('npsRate')} hint="Your guess. It depends on how much is in shares." />
            <Dial kind="percent" min={nps!.least} max={1} step={0.05} label="Left for a pension" value={Math.max(v.npsPension, nps!.least)} onChange={set('npsPension')} hint={nps!.least ? '20% at least. The rest is yours to take.' : 'At Rs 8 lakh or less, you can take all of it.'} />
            <Dial kind="percent" min={0.04} max={0.09} step={0.0025} label="Pension pays, a year" value={v.pensionRate} onChange={set('pensionRate')} />
            <Slab value={v.slab} onChange={set('slab')} />
          </> : null}
          {plan === 'epf' ? <>
            <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label="Basic pay a month" value={v.basic} onChange={set('basic')} hint={filled && known.basic === v.basic ? 'A guess: half the pay in the statements. Your payslip has the real one.' : 'With dearness allowance. It is on your payslip.'} />
            <Dial kind="money" stops={AMOUNT} label="In it already" value={v.epfStart} onChange={set('epfStart')} />
            <Dial kind="percent" min={0} max={0.2} step={0.01} label="Raise each year" value={v.epfRaise} onChange={set('epfRaise')} />
            <Dial kind="years" min={1} max={40} step={1} label="Years of work left" value={v.epfYears} onChange={set('epfYears')} />
            <p className="mk-fixed"><b>{percent(EPF.rate, 2)}</b> a year, the rate for 2025-26. You put in 12% of basic pay, and so does your employer.</p>
            {epf!.taxedFrom ? <Slab value={v.slab} onChange={set('slab')} /> : null}
          </> : null}
          {plan === 'fd' ? <>
            <Dial kind="money" stops={AMOUNT} label="Deposit now" value={v.fdStart} onChange={set('fdStart')} />
            <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label="And each month, as a recurring deposit" value={v.fdMonthly} onChange={set('fdMonthly')} />
            <Dial kind="years" min={1} max={20} step={1} label="Years" value={v.fdYears} onChange={set('fdYears')} />
            <Dial kind="percent" min={0.03} max={0.09} step={0.0025} label="Interest a year" value={v.fdRate} onChange={set('fdRate')} hint="Use the rate your bank offers." />
            <Slab value={v.slab} onChange={set('slab')} />
          </> : null}
          {own ? <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mk-goal" onClick={keepGoal}>Make {said(headline)} a goal</button> : null}
        </div>

        <ul className="mk-notes">
          {notes.map((n, i) => <li key={i} className="pm-panel"><strong>{n.figure}</strong><span>{n.line}</span></li>)}
        </ul>
      </section>

      {plan === 'fund' ? <Target value={v.target} onChange={set('target')} at={fundAt} now={v.fundMonthly} onUse={(m) => { set('fundMonthly')(m); document.getElementById('mk-what')?.scrollIntoView({ block: 'center' }) }} /> : null}

      <section className="mo-section" aria-labelledby="mk-side-h">
        <h2 id="mk-side-h" className="pm-h2">The same money, five places</h2>
        <p className="mo-say">{rupees(v.sideMonthly)} a month for {years(v.sideYears)}, by what is yours to take after tax. The fund and NPS bars rest on a guess of {rate(v.fundRate)} and {rate(v.npsRate)} growth that can miss.</p>
        <div className="pm-panel mk-side">
          <div className="mk-side__set">
            <Dial kind="money" stops={MONTHLY.slice(1)} label="Each month" value={v.sideMonthly} onChange={set('sideMonthly')} />
            <Dial kind="years" min={1} max={35} step={1} label="Years" value={v.sideYears} onChange={set('sideYears')} />
          </div>
          <ul>
            {side.map((s) => {
              const p = PLACES.find((x) => x.id === s.id)!
              const paid = Math.min(s.paid, s.keep)
              return (
                <li key={s.id} data-plan={s.id}>
                  <button type="button" onClick={() => { choose(s.id); document.getElementById('mk-what')?.scrollIntoView({ block: 'center' }) }}>
                    <span className="mk-side__name">{p.name}<small>{s.id === 'ppf' && s.monthly < v.sideMonthly ? `Takes only ${rupees(s.monthly)} a month` : s.pension ? `${said(s.pension)} more, as a pension` : p.out}</small></span>
                    <span className="mk-side__bar" aria-hidden><i data-part="paid" style={{ width: `${(paid / most) * 100}%` }} /><i data-part="grew" style={{ width: `${((s.keep - paid) / most) * 100}%` }} />{s.pension ? <i data-part="pension" style={{ width: `${(s.pension / most) * 100}%` }} /> : null}<i data-part="tax" style={{ width: `${(s.tax / most) * 100}%` }} /></span>
                    <span className="mk-side__fig">{said(s.keep)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mk-key"><span><i data-part="paid" />Put in</span><span><i data-part="grew" />Growth</span><span data-plan="nps"><i data-part="pension" />Only as a pension</span><span><i data-part="tax" />Tax</span></p>
        </div>
      </section>

      <Together
        own={own} example={example} today={today}
        input={{
          inflation: v.inflation, slab: v.slab,
          fund: { start: v.fundStart, monthly: v.fundMonthly + (withCard ? cardPays : 0), step: v.fundStep, rate: v.fundRate },
          nps: { start: v.npsStart, monthly: v.npsMonthly, step: v.npsStep, rate: v.npsRate },
          ppf: { start: v.ppfStart, yearly: v.ppfYearly },
          epf: { start: v.epfStart, basic: v.basic, raise: v.epfRaise },
          fd: { start: v.fdStart, monthly: v.fdMonthly, rate: v.fdRate },
        }}
      />

      <section className="mo-section" aria-labelledby="mk-rules-h">
        <h2 id="mk-rules-h" className="pm-h2">The rates and rules used</h2>
        <p className="mo-say">Checked on {inFull(RULES_CHECKED)}. These are sums, not advice, and any of these can change.</p>
        <ul className="pm-panel mk-rules">
          {RULES.map((r) => <li key={r.id}><strong>{r.name}</strong><span>{r.value}<small>{r.since}. <a className="pm-link" href={r.source.url} target="_blank" rel="noreferrer">{r.source.name}</a></small></span></li>)}
        </ul>
        {own ? null : <p className="mo-note mk-after">Nothing you set here leaves your browser. <Link className="pm-link" href="/money">Add your statements</Link> and these start from your own figures, or <Link className="pm-link" href={`/money/calculators?plan=${plan}&example=1`}>see that with an example</Link>.</p>}
      </section>
    </div>
  )
}

/** The other way round: an amount to reach, and what it asks for each month. */
function Target({ value, onChange, at, now, onUse }: { value: number; onChange(v: number): void; at: { start: number; monthly: number; step: number; years: number; rate: number }; now: number; onUse(v: number): void }) {
  const target = value || 1_00_00_000_00
  const needs = monthlyFor(target, at)
  const share = needs ? Math.min(1, now / needs) : 1
  return (
    <section className="mo-section" aria-labelledby="mk-target-h">
      <h2 id="mk-target-h" className="pm-h2">Or start from what you need</h2>
      <div className="pm-panel mk-target" style={{ '--share': `${share * 100}%` } as CSSProperties}>
        <Dial kind="money" stops={AMOUNT.slice(5)} label={`To have in ${years(at.years)}`} value={target} onChange={onChange} />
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
