'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CardFace } from '@/components/ui/CardFace'
import { showToast } from '@/components/ui/Toast'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { useWallet } from '@/lib/guide/store/wallet-store'
import type { Goal, OwnKind } from '@/lib/money/own'
import { cardYear, type CardBack } from '@/lib/money/plan/cards'
import { epfMonth, epfPlan, fdPlan, fundPlan, growthTakesOver, inTodaysMoney, moneyYear, monthlyFor, npsPlan, paidInTodaysMoney, ppfEnds, ppfPartFrom, ppfPlan, sideBySide, ssyPlan, type NpsPlan, type Plan, type PlanId } from '@/lib/money/plan/plans'
import { EPF, GAINS, PPF, RULES, RULES_CHECKED, SSY } from '@/lib/money/plan/rules'
import { mixOf } from '@/lib/money/plan/spending'
import { rupees } from '../amount'
import { MoneyNav } from '../MoneyNav'
import { inFull, percent } from '../words'
import { said } from './said'
import { AMOUNT, Dial, MONTHLY, MOST_MONTHLY, YEARLY } from './Dial'
import { Growth } from './Growth'
import { DEFAULTS, rate, years, type Inputs } from './inputs'
import { Loan } from './Loan'
import { Retire } from './Retire'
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
/** The two that are not a place to save, but the question saving is for. */
type AskId = 'loan' | 'retire'
const ASKS: { id: AskId; tab: string }[] = [{ id: 'loan', tab: 'Home loan' }, { id: 'retire', tab: 'Stop working' }]
const isPlan = (x: string | null): x is PlanId => PLACES.some((p) => p.id === x)
const isAsk = (x: string | null): x is AskId => ASKS.some((a) => a.id === x)

/** What the visitor's own statements can fill in for each. */
const USES: Record<PlanId | AskId, (keyof Inputs)[]> = {
  fund: ['fundMonthly', 'fundStart'], ppf: ['ppfStart'], nps: ['npsStart'], epf: ['epfStart', 'basic'], fd: ['fdStart'], ssy: [],
  loan: ['loanAmount'], retire: ['cost', 'saved', 'saves'],
}

const HEAD: Record<AskId | 'save', { title: string; lead: string }> = {
  save: { title: 'See what your saving becomes', lead: 'Each one is worked out the way it really pays, and the way it is really taxed.' },
  loan: { title: 'See what a home loan really costs', lead: 'What each payment is made of, and how much a little more each month takes away.' },
  retire: { title: 'See when you could stop working', lead: 'The first age your savings could pay for a month like yours, for the rest of your life.' },
}

const SLABS = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3]

interface Note { figure: string; line: ReactNode }

function Slab({ value, onChange }: { value: number; onChange(v: number): void }) {
  return (
    <div className="mk-slab" role="group" aria-label="Your income tax rate">
      <span>Your income tax rate</span>
      <div className="pm-chips">{SLABS.map((s) => <button key={s} type="button" className="pm-chip" aria-pressed={s === value} onClick={() => onChange(s)}>{percent(s, 0)}</button>)}</div>
    </div>
  )
}

/** Six ways India saves, a home loan and the age work can stop: set the figures, see the years. */
export function Calculators({ cards }: { cards: CardBack[] }) {
  const search = useSearch()
  const params = new URLSearchParams(search)
  const asked = params.get('plan')
  const ask = isAsk(asked) ? asked : null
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
  }, [asked])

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
    if (own.typed.ppf) f.ppfHave = true
    if (own.homeLoan) f.loanAmount = own.homeLoan
    if (own.month) f.cost = own.month
    // EPF never reaches the bank, so it is guessed from the pay, as the EPF calculator does.
    const epfIn = own.typed.epf && f.basic ? epfMonth(f.basic) : null
    if (own.invests || epfIn) f.saves = Math.round(((own.invests ?? 0) + (epfIn ? epfIn.you + epfIn.employer : 0)) / 500_00) * 500_00
    const saved = (own.portfolio ?? 0) + (['ppf', 'nps', 'epf', 'fd'] as const).reduce((n, k) => n + (own.typed[k] ?? 0), 0)
    if (saved) f.saved = saved
    return f
  }, [own])
  const v: Inputs = { ...DEFAULTS, ...(usesOwn ? known : {}), ...touched }
  const set = <K extends keyof Inputs>(key: K) => (value: Inputs[K]) => { setAt(null); setTouched((t) => ({ ...t, [key]: value })) }
  const choose = (id: PlanId | AskId) => {
    params.set('plan', id)
    setAt(null)
    replaceSearch(`?${params}`)
  }

  // A card sent over from the cards page, or the first one in the wallet, pays what it gives back into the fund.
  const sent = cards.find((c) => c.slug === params.get('card'))
  const held = wallet.cards.map((w) => cards.find((c) => c.slug === w.card)).find((c) => c !== undefined)
  const card = sent ?? held
  const spend = Number(params.get('spend')) * 100 || own?.spends?.amount || 40_000_00
  // The cards page sends what it worked out, from the visitor's own split of the spending.
  const paysSent = Number(params.get('pays')) * 100
  const cardPays = !card ? 0 : sent && paysSent > 0 ? Math.min(paysSent, spend) : cardYear(card, mixOf(spend, own?.groceries ? { groceries: own.groceries, bills: 0 } : {}), 'best').monthly
  const withCard = plan === 'fund' && sent !== undefined && !cardOff && cardPays > 0
  const setCard = (on: boolean) => {
    setCardOff(!on)
    if (on && !sent && card) { params.set('card', card.slug); params.set('spend', String(spend / 100)); replaceSearch(`?${params}`) }
  }

  const fundAt = { start: v.fundStart, monthly: v.fundMonthly, step: v.fundStep, years: v.fundYears, rate: v.fundRate }
  const npsAt = { start: v.npsStart, monthly: v.npsMonthly, step: v.npsStep, age: v.age, until: Math.max(v.until, v.age + 1), rate: v.npsRate, pensionShare: v.npsPension, pensionRate: v.pensionRate, slab: v.slab }
  // An account that is running counts in April-to-March years, this one's payment made.
  const nowYear = moneyYear(today)
  const opened = Math.min(nowYear, v.ppfOpened || nowYear - 5)
  const ppfFree = ppfEnds(opened, nowYear)
  const ppfAt = v.ppfHave ? { start: v.ppfStart, yearly: v.ppfYearly, years: ppfFree - nowYear + v.ppfMore, running: true } : { start: 0, yearly: v.ppfYearly, years: v.ppfYears }
  const ssyRun = v.ssyHave ? Math.min(SSY.years - 1, nowYear - Math.min(nowYear, v.ssyOpened || nowYear - 5)) : null
  // The scheme began in January 2015, so its first accounts all come back in 2036.
  const ssyFirst = ssyRun !== null && nowYear - ssyRun === 2014
  const running = (plan === 'ppf' && v.ppfHave) || (plan === 'ssy' && v.ssyHave)
  const result: Plan = plan === 'fund' ? fundPlan(fundAt)
    : plan === 'ppf' ? ppfPlan({ ...ppfAt, when: 'april' })
    : plan === 'ssy' ? ssyPlan({ start: v.ssyHave ? v.ssyStart : 0, yearly: v.ppfYearly, when: 'april', run: ssyRun })
    : plan === 'epf' ? epfPlan({ start: v.epfStart, basic: v.basic, raise: v.epfRaise, years: v.epfYears, slab: v.slab })
    : plan === 'fd' ? fdPlan({ start: v.fdStart, monthly: v.fdMonthly, years: v.fdYears, rate: v.fdRate, slab: v.slab })
    : npsPlan(npsAt)
  const boosted = withCard ? fundPlan({ ...fundAt, monthly: v.fundMonthly + cardPays, step: v.fundStep }) : null
  const all = boosted ?? result

  const span = result.years.length
  // An account that is running is part of the way through its first year here.
  const gone = running ? ((Number(today.slice(5, 7)) + 8) % 12) / 12 : 0
  const now = (amount: number, year = span) => (real ? inTodaysMoney(amount, year - gone, v.inflation) : amount)
  const mid = plan === 'ppf' || plan === 'ssy' ? -gone : 0.5
  const realPaid = paidInTodaysMoney(result, v.inflation, mid)
  const paidBy = (i: number) => (real ? (realPaid[i] ?? result.paid) : (result.years[i]?.paid ?? result.paid))
  const firstYear = running ? nowYear : Number(today.slice(0, 4))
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
    : plan === 'ppf' ? v.ppfHave ? `from your PPF on 1 April ${nowYear + span}, with no tax to pay` : `from PPF in ${years(v.ppfYears)}, with no tax to pay`
    : plan === 'ssy' ? v.ssyHave ? `for your daughter from ${nowYear + span + (ssyFirst ? 1 : 0)}, with no tax to pay` : 'for your daughter after 21 years, with no tax to pay'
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
    result.years.every((y) => !y.added) ? { figure: 'No more', line: 'payments to make before it comes free. This year’s is taken as made.' } : { figure: said(now(result.keep - ppfPlan({ ...ppfAt, when: 'monthly' }).keep)), line: 'more by paying the whole year in by 5 April, not month by month. This picture assumes April.' },
    { figure: said(now(ppfPlan({ ...ppfAt, when: 'april', years: ppfAt.years + PPF.block }).keep, ppfAt.years + PPF.block)), line: 'is what it becomes if you keep it going five years more.' },
    v.ppfHave && opened + PPF.years + 1 <= nowYear ? { figure: '60%', line: 'of what was there when these five years began is the most you can take out during them, if you still pay in.' } : v.ppfHave ? { figure: ppfPartFrom(opened) <= nowYear ? 'Now' : `April ${ppfPartFrom(opened)}`, line: `${ppfPartFrom(opened) <= nowYear ? 'you can' : 'is when you can first'} take part of it out, once a year: up to half of what was there last March or three Marches before that, whichever is less.` } : { figure: percent(PPF.rate / (1 - v.slab * (1 + GAINS.cess))), line: `is what a deposit would have to pay to match it, for someone taxed at ${percent(v.slab, 0)}.` },
  ] : plan === 'ssy' ? [
    ssyRun !== null && ssyRun + 1 >= SSY.paysFor ? { figure: 'Nothing more', line: 'to pay in. The last six years grow on their own.' } : { figure: ssyRun === null ? '15 of 21' : `${SSY.paysFor - ssyRun - 1} more`, line: 'years are paid in. The last six grow on their own.' },
    { figure: percent(SSY.rate), line: `a year, the joint best of the small savings schemes today.${v.ssyHave ? '' : ' An account can be opened for a girl under 10.'}` },
    { figure: said(now(result.worth) - paidBy(span - 1)), line: v.ssyHave ? 'of interest is still to come, and none of it is taxed.' : 'of it is interest, and none of that is taxed.' },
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
  const addGoal = (name: string, target: number, by: string, from: string[]) => {
    const goal: Goal = { id: crypto.randomUUID(), name, target: Math.round(target / 1000_00) * 1000_00, unit: 'amount', by, from }
    if (change((s) => ({ ...s, goals: [...s.goals, goal] }))) showToast({ text: example ? 'With your own money, this becomes a goal on Net worth.' : `${goal.name} is now a goal.`, link: example ? undefined : { label: 'See your goals', href: '/money/worth' } })
  }
  const keepGoal = () => addGoal(`${place.name} by ${firstYear + span}`, headline, running ? `${firstYear + span}-04` : `${firstYear + span}-${today.slice(5, 7)}`, ownKind ? (own?.typedIds[ownKind] ?? []) : (own?.fundIds ?? []))
  // Only what this one starts from: a line that says "your statements" has to be about these figures.
  const uses = USES[ask ?? plan].filter((k) => known[k] !== undefined)
  const fills = own !== null && usesOwn && uses.length > 0
  const filled = fills ? <p className="mk-own">Filled in from {example ? 'the example’s' : 'your'} statements. <button type="button" className="pm-textbtn" onClick={() => setUsesOwn(false)}>Start blank</button></p>
    : own && uses.length ? <p className="mk-own"><button type="button" className="pm-textbtn" onClick={() => { setTouched({}); setUsesOwn(true) }}>Fill in from {example ? 'the example’s' : 'your'} statements</button></p>
    : ask ? <p className="mk-own">These are figures to start from. Set your own.</p> : null

  return (
    <div className="mo mk ph-no-capture">
      <MoneyNav page="calculators" example={example} />
      <header className="mk-head">
        <h1 className="pm-h1">{HEAD[ask ?? 'save'].title}</h1>
        <p className="pm-lead">{HEAD[ask ?? 'save'].lead}</p>
      </header>

      <div ref={tabs} className="mk-tabs" role="group" aria-label="What to work out">
        {[...PLACES, ...ASKS].map((p) => <button key={p.id} type="button" data-plan={p.id} aria-pressed={p.id === (ask ?? plan)} onClick={() => choose(p.id)}>{p.tab}</button>)}
      </div>

      {ask === 'loan' ? <Loan {...{ v, set, own, example, today, filled }} /> : null}
      {ask === 'retire' ? <Retire {...{ v, set, own, example, today, filled }} savesNote={fills && known.saves === v.saves ? own.typed.epf && known.basic ? 'What you usually invest, and EPF guessed from your pay.' : 'What you usually invest. Add what goes into EPF.' : null} onGoal={(name, target, by) => addGoal(name, target, by, [...(own?.portfolioIds ?? []), ...(['ppf', 'nps', 'epf', 'fd'] as const).flatMap((k) => own?.typedIds[k] ?? [])])} /> : null}
      {ask ? null : <>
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
          {filled}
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
            <div className="mk-slab" role="group" aria-label="Which account">
              <span>{plan === 'ppf' ? 'Which account' : 'Her account'}</span>
              <div className="pm-chips">
                {[false, true].map((have) => <button key={String(have)} type="button" className="pm-chip" aria-pressed={running === have} onClick={() => set(plan === 'ppf' ? 'ppfHave' : 'ssyHave')(have)}>{have ? 'One already open' : 'A new one'}</button>)}
              </div>
            </div>
            {plan === 'ppf' && v.ppfHave ? <>
              <Dial kind="money" stops={AMOUNT} label="In it now" value={v.ppfStart} onChange={set('ppfStart')} hint={v.ppfStart ? 'With what you have paid in since April.' : 'Add this first. Until you do, the answer leaves out what is already there.'} />
              <Dial kind="years" min={nowYear - 40} max={nowYear} step={1} label="Year it was opened" value={opened} onChange={set('ppfOpened')} hint={`${v.ppfOpened ? '' : 'Our guess: the date is in your passbook. '}${ppfFree > opened + PPF.years + 1 ? `Its 15 years ended on 1 April ${opened + PPF.years + 1}. If you have kept it going, these five end on 1 April ${ppfFree}.` : `April ${opened} to March ${opened + 1}. It comes free on 1 April ${ppfFree}.`}`} />
              <Dial kind="years" min={0} max={20} step={5} label="Years to keep it going after that" value={v.ppfMore} onChange={(n) => set('ppfMore')(Math.round(n / 5) * 5)} hint="Five at a time. Ask within a year of its coming free." />
            </> : plan === 'ppf' ? <Dial kind="years" min={15} max={40} step={5} label="Years" value={v.ppfYears} onChange={(n) => set('ppfYears')(Math.max(15, Math.round(n / 5) * 5))} hint={`15 payments, one a year. Opened today, it comes free on 1 April ${nowYear + PPF.years + 1}. After that, five more at a time.`} /> : null}
            {plan === 'ssy' && v.ssyHave ? <>
              <Dial kind="money" stops={AMOUNT} label="In it now" value={v.ssyStart} onChange={set('ssyStart')} hint={v.ssyStart ? 'With what you have paid in since April.' : 'Add this first. Until you do, the answer leaves out what is already there.'} />
              <Dial kind="years" min={Math.max(2014, nowYear - SSY.years + 1)} max={nowYear} step={1} label="Year it was opened" value={nowYear - ssyRun!} onChange={set('ssyOpened')} hint={`${v.ssyOpened ? '' : 'Our guess: the date is in your passbook. '}${ssyFirst ? 'January' : 'April'} ${nowYear - ssyRun! + (ssyFirst ? 1 : 0)} to March ${nowYear - ssyRun! + 1}. It is paid into for 15 years and comes back 21 years after the day it was opened.`} />
            </> : null}
            <Dial kind="money" stops={YEARLY} most={PPF.most} label="Each year" value={v.ppfYearly} onChange={set('ppfYearly')} hint={<>The most it takes in a year is Rs 1.5 lakh. That is <span className="mk-hide">{rupees(Math.round(v.ppfYearly / 12))}</span> a month.</>} />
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
            <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label="Basic pay a month" value={v.basic} onChange={set('basic')} hint={fills && known.basic === v.basic ? 'A guess: half the pay in the statements. Your payslip has the real one.' : 'With dearness allowance. It is on your payslip.'} />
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
          {own ? <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm mk-goal" onClick={keepGoal}>Make <span className="mk-hide">{said(headline)}</span> a goal</button> : null}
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
        own={own} example={example} today={today} onAge={(from) => { setTouched((t) => ({ ...t, ...from, stopAt: 0 })); choose('retire'); window.scrollTo({ top: 0 }) }}
        input={{
          inflation: v.inflation, slab: v.slab,
          fund: { start: v.fundStart, monthly: v.fundMonthly + (withCard ? cardPays : 0), step: v.fundStep, rate: v.fundRate },
          nps: { start: v.npsStart, monthly: v.npsMonthly, step: v.npsStep, rate: v.npsRate },
          ppf: { start: v.ppfHave ? v.ppfStart : 0, yearly: v.ppfYearly },
          epf: { start: v.epfStart, basic: v.basic, raise: v.epfRaise },
          fd: { start: v.fdStart, monthly: v.fdMonthly, rate: v.fdRate },
        }}
      />

      </>}

      <section className="mo-section" aria-labelledby="mk-rules-h">
        <h2 id="mk-rules-h" className="pm-h2">The rates and rules used</h2>
        <p className="mo-say mk-plain">Checked on {inFull(RULES_CHECKED)}. These are sums, not advice, and any of these can change.</p>
        <ul className="pm-panel mk-rules">
          {RULES.filter((r) => (ask === 'loan' ? r.id.startsWith('loan') : ask === 'retire' ? ['fund', 'epf', 'nps', 'ppf'].includes(r.id) : !r.id.startsWith('loan'))).map((r) => <li key={r.id}><strong>{r.name}</strong><span>{r.value}<small>{r.since}. <a className="pm-link" href={r.source.url} target="_blank" rel="noreferrer">{r.source.name}</a></small></span></li>)}
        </ul>
        {own ? null : <p className="mo-note mk-after">Nothing you set here leaves your browser. <Link className="pm-link" href="/money">Add your statements</Link> and these start from your own figures, or <Link className="pm-link" href={`/money/calculators?plan=${ask ?? plan}&example=1`}>see that with an example</Link>.</p>}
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
