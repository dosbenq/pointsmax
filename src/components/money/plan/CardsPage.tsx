'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CardFace } from '@/components/ui/CardFace'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { cardYear, carriedFor, type CardBack } from '@/lib/money/plan/cards'
import { fundPlan } from '@/lib/money/plan/plans'
import { EPF, PPF } from '@/lib/money/plan/rules'
import { rupees } from '../amount'
import { MoneyNav } from '../MoneyNav'
import { axisAmount, percent } from '../words'
import { AMOUNT, Dial, MONTHLY } from './Dial'
import { usePlanMoney } from './use-plan-money'

const YEARS = 15
const FUND = 0.1
const FIRST = 6
const said = (paise: number): string => (Math.abs(paise) >= 1_00_000_00 ? `Rs\u00a0${axisAmount(Math.round(paise / 1000_00) * 1000_00)}` : rupees(paise))

/** The cards, as part of the money: what each pays back a year, where that can go, and what carrying a balance undoes. */
export function CardsPage({ cards }: { cards: CardBack[] }) {
  const { example, own } = usePlanMoney()
  const { state: wallet } = useWallet()
  const [typed, setTyped] = useState<number | null>(null)
  const [use, setUse] = useState<'best' | 'plain'>('best')
  const [picked, setPicked] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [owed, setOwed] = useState(50_000_00)
  const [charge, setCharge] = useState(0.035)

  const spend = typed ?? own?.spends?.amount ?? 40_000_00
  const points = new Map(wallet.cards.map((w) => [w.card, w.balance]))
  const rows = cards.map((card) => ({ card, held: points.has(card.slug), year: cardYear(card, spend, use) })).sort((a, b) => Number(b.held) - Number(a.held) || b.year.net - a.year.net)
  const held = rows.filter((r) => r.held)
  const unknown = wallet.cards.length - held.length
  const at = rows.find((r) => r.card.slug === picked) ?? rows[0]
  const shown = all ? rows : rows.slice(0, Math.max(FIRST, held.length + 3))
  const most = Math.max(...rows.map((r) => Math.max(r.year.back, r.year.fee)), 1)
  const value = (use === 'plain' ? at.card.plain : at.card.best) ?? at.card.best
  const waiting = held.reduce((n, r) => {
    const v = (use === 'plain' ? r.card.plain : r.card.best) ?? r.card.best
    return n + (points.get(r.card.slug) ?? 0) * (v.perPoint ?? 0) * 100
  }, 0)
  const grown = fundPlan({ start: 0, monthly: at.year.monthly, step: 0, years: YEARS, rate: FUND }).worth
  const calc = `/money/calculators?plan=fund&card=${at.card.slug}&spend=${Math.round(spend / 100)}${example ? '&example=1' : ''}`

  const cost = carriedFor(owed, charge)
  const yearly = carriedFor(1_00_000_00, charge) / 1_00_000_00
  const rates = [
    { name: 'Card balance', rate: yearly, plan: undefined },
    { name: 'Mutual fund', rate: FUND, plan: 'fund' },
    { name: 'EPF', rate: EPF.rate, plan: 'epf' },
    { name: 'PPF', rate: PPF.rate, plan: 'ppf' },
  ]

  return (
    <div className="mo mk ph-no-capture">
      <MoneyNav page="cards" example={example} />
      <header className="mk-head">
        <h1 className="pm-h1">See what your cards pay you</h1>
        <p className="pm-lead">What your spending earns in a year, less the fee, and what it becomes if you invest it.</p>
      </header>

      <section className="mk-pay" data-plan="fund" aria-labelledby="mk-card-h">
        <div className="mk-pic mo-hero-block">
          <div className="mk-hand">
            <div>
              <p className="mk-hand__name">{at.card.name}</p>
              <h2 id="mk-card-h" className="mk-pic__figure">{said(at.year.net)}</h2>
              <p className="mk-pic__line" aria-live="polite">{at.year.net >= 0 ? 'a year, after the fee' : 'a year: the fee is more than it gives back'}, on {rupees(spend)} of ordinary spending a month.</p>
            </div>
            <span className="pm-cardpic pm-card__face" aria-hidden><CardFace card={at.card.face} priority /></span>
          </div>
          {at.year.monthly ? (
            <div className="mk-into">
              <p>Put that into a fund, <b>{rupees(at.year.monthly)}</b> a month, and in {YEARS} years it could be <b>{said(grown)}</b>, at {percent(FUND, 0)} a year before tax.</p>
              <Link href={calc}>Add it to your plan</Link>
            </div>
          ) : <div className="mk-into"><p>At this spending there is nothing left to invest. Try a card with a lower fee from the list.</p></div>}
          <dl className="mk-sums">
            <div><dt>Gives back</dt><dd>{said(at.year.back)}</dd></div>
            <div><dt>Yearly fee, with GST</dt><dd>{at.year.waived ? 'Waived' : at.card.fee === null ? 'Not stated' : at.card.fee ? rupees(at.year.fee) : 'None'}</dd></div>
            <div><dt>Back on Rs 100</dt><dd>Rs&nbsp;{Number(value.per100.toFixed(2))}</dd></div>
          </dl>
        </div>

        <div className="pm-panel mk-set">
          <Dial kind="money" stops={MONTHLY.slice(1)} label="Spent on the card each month" value={spend} onChange={setTyped} hint={typed === null && own?.spends ? own.spends.from === 'card' ? `The usual card bill in ${example ? 'the example’s' : 'your'} statements.` : `The usual everyday spending in ${example ? 'the example’s' : 'your'} statements, as if it all went on a card.` : 'Ordinary spending. Fuel, rent and a few other things often earn nothing.'} />
          <div className="mk-slab" role="group" aria-label="How you use the points">
            <span>Points are used</span>
            <div className="pm-chips">
              <button type="button" className="pm-chip" aria-pressed={use === 'best'} onClick={() => setUse('best')}>For the most they fetch</button>
              <button type="button" className="pm-chip" aria-pressed={use === 'plain'} onClick={() => setUse('plain')}>The plainest way</button>
            </div>
          </div>
          <p className="mk-fixed"><b>{value.use[0].toUpperCase() + value.use.slice(1)}</b>{value.perPoint ? `: Rs ${value.perPoint} a point, the bank’s own figure.` : ', at the bank’s own rate.'} Miles are left out, because a mile has no fixed price in rupees.</p>
          {waiting > 0 ? <p className="mk-fixed"><b>{said(waiting)}</b> is waiting in the points you hold now. <Link className="pm-link" href="/wallet">Your wallet</Link></p>
            : <p className="mk-own"><Link className="pm-link" href="/wallet">{wallet.cards.length ? 'Add your points' : 'Add the cards you hold'}</Link> and they lead this page.</p>}
          {unknown ? <p className="mk-own">{unknown === 1 ? 'One card' : `${unknown} cards`} in your wallet {unknown === 1 ? 'is' : 'are'} not here: the bank gives no rupee value for the points.</p> : null}
        </div>
      </section>

      <section className="mo-section" aria-labelledby="mk-list-h">
        <h2 id="mk-list-h" className="pm-h2">The same spending on each card</h2>
        <p className="mo-say">A year of {rupees(spend)} a month. {held.length ? 'Yours come first, then the rest by what is left after the fee.' : 'Sorted by what is left after the fee.'}</p>
        <ul className="pm-panel mk-cards">
          {shown.map(({ card, held: mine, year }) => (
            <li key={card.slug}>
              <button type="button" aria-pressed={card.slug === at.card.slug} onClick={() => setPicked(card.slug)}>
                <span className="pm-cardpic pm-card__face" aria-hidden><CardFace card={card.face} /></span>
                <span className="mk-cards__name">{card.name}{mine ? <span className="pm-tag pm-tag--brand">Yours</span> : null}<small>{year.waived ? 'Fee waived at this spending' : card.fee === null ? 'Fee not stated' : card.fee ? `${rupees(card.fee)} fee${card.waivedAt ? `, waived at ${said(card.waivedAt)} a year` : ''}` : 'No yearly fee'}</small></span>
                <span className="mk-cards__bar" aria-hidden><i data-part="net" style={{ width: `${(Math.max(0, year.net) / most) * 100}%` }} /><i data-part="fee" style={{ width: `${(year.fee / most) * 100}%` }} /></span>
                <span className="mk-cards__fig" data-under={year.net < 0 ? '' : undefined}>{rupees(year.net)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mk-key"><span><i data-part="net" />Left for you</span><span><i data-part="fee" />Goes on the fee</span></p>
        {shown.length < rows.length ? <p className="mk-more"><button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setAll(true)}>Show all {rows.length} cards</button></p> : null}
      </section>

      <section id="carried" className="mo-section" aria-labelledby="mk-owed-h">
        <h2 id="mk-owed-h" className="pm-h2">Clear the card before you invest</h2>
        <p className="mo-say">{rupees(owed)} carried for a year costs {rupees(cost)}. To earn that back at {percent(FUND, 0)} a year, you would need {said(cost / FUND)} invested.</p>
        <div className="pm-panel mk-owed">
          <div className="mk-owed__set">
            <Dial kind="money" stops={AMOUNT.slice(1)} label="Left unpaid on the card" value={owed} onChange={setOwed} />
            <Dial kind="percent" min={0.01} max={0.045} step={0.0005} label="Charge a month" value={charge} onChange={setCharge} hint="Printed on your card statement. The bar adds GST, and each month’s charge being charged on in turn." />
          </div>
          <ul className="mk-owed__rows" aria-label="Rates a year">
            {rates.map((r) => <li key={r.name} data-plan={r.plan} data-owed={r.plan ? undefined : ''}><span>{r.name}</span><span aria-hidden><i style={{ width: `${(r.rate / Math.max(yearly, FUND)) * 100}%` }} /></span><b>{percent(r.rate, r.rate > 0.2 || r.rate === FUND ? 0 : r.rate === EPF.rate ? 2 : 1)}</b></li>)}
          </ul>
        </div>
      </section>

      <section className="mo-section" aria-labelledby="mk-pays-h">
        <h2 id="mk-pays-h" className="pm-h2">Can a card pay for it?</h2>
        <ul className="pm-panel mk-pays">
          <li><strong>NPS, Tier I</strong><span className="pm-tag pm-tag--warn">Yes, at a cost</span><span>It costs 0.885% of what you pay in, and many cards, HDFC Infinia among them, give no points for it. Check yours first. <a className="pm-link" href="https://cardexpress.in/articles/best-credit-cards-nps-payments-rewards-2026" target="_blank" rel="noreferrer">CardExpress</a></span></li>
          <li><strong>NPS, Tier II</strong><span className="pm-tag">No</span><span>Stopped in 2022. <a className="pm-link" href="https://www.moneylife.in/article/you-can-no-longer-use-credit-card-to-make-contributions-in-nps-tierii-accounts/67976.html" target="_blank" rel="noreferrer">Moneylife</a></span></li>
          <li><strong>Mutual funds</strong><span className="pm-tag">No</span><span>They are paid from your own bank account. A card can still help: pay the bill in full and send what it gives back to the fund.</span></li>
        </ul>
      </section>
    </div>
  )
}
