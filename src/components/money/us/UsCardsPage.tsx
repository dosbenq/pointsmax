'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { CardFace } from '@/components/ui/CardFace'
import { fundPlan } from '@/lib/money/plan/plans'
import { bestPair, carriedUs, guessMix, US_CARDS, US_SPENDS, usEarn, type UsMix, type UsSpend } from '@/lib/money/us/cards'
import { CARD_APR, US_RULES_CHECKED } from '@/lib/money/us/rules'
import { Countries } from '../Countries'
import { MoneyNav } from '../MoneyNav'
import { Dial, US_AMOUNT, US_MONTHLY, US_MOST_MONTHLY } from '../plan/Dial'
import { usePlanMoney } from '../plan/use-plan-money'
import { useWords } from '../region'
import { percent } from '../words'

const YEARS = 15
const FUND = 0.07
const nameOf = (id: UsSpend): string => US_SPENDS.find((s) => s.id === id)!.name

/** American cash back cards: what each pays back in a year on a month like the visitor's own, the best two together, and what carrying a balance undoes. */
export function UsCardsPage() {
  const { said, rupees, inFull } = useWords()
  const { example, own } = usePlanMoney()
  const [typed, setTyped] = useState<UsMix | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [have, setHave] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [owed, setOwed] = useState(3_000_00)
  const [apr, setApr] = useState(CARD_APR)

  const mix = useMemo((): UsMix => {
    if (typed) return typed
    const total = own?.spends?.amount ?? 2_000_00
    const guess = guessMix(total)
    const groceries = own?.groceries
    return groceries ? { ...guess, groceries, other: Math.max(0, guess.other + guess.groceries - groceries) } : guess
  }, [typed, own])
  const spend = US_SPENDS.reduce((n, s) => n + mix[s.id], 0)
  const rows = useMemo(() => US_CARDS.map((card) => ({ card, year: usEarn(card, mix) })).sort((a, b) => b.year.net - a.year.net), [mix])
  const at = rows.find((r) => r.card.id === picked) ?? rows[0]
  const pair = useMemo(() => bestPair(mix, have ? US_CARDS.filter((c) => c.id === have) : []), [mix, have])
  const most = Math.max(...rows.map((r) => Math.max(0, r.year.net) + r.year.fee), 1)
  const setKind = (id: UsSpend, amount: number) => { setPicked(at.card.id); setTyped({ ...mix, [id]: amount }) }
  const setSpend = (total: number) => {
    const times = spend ? total / spend : 0
    const next = spend ? (Object.fromEntries(US_SPENDS.map((s) => [s.id, Math.round((mix[s.id] * times) / 500) * 500])) as UsMix) : guessMix(total)
    setTyped({ ...next, other: Math.max(0, next.other + total - US_SPENDS.reduce((n, s) => n + next[s.id], 0)) })
  }
  const monthly = Math.max(0, Math.round(at.year.net / 12))
  const grown = fundPlan({ start: 0, monthly, step: 0, years: YEARS, rate: FUND }).worth
  const shown = US_SPENDS.filter((s) => all || mix[s.id] > 0)
  const cost = carriedUs(owed, apr)
  const real = carriedUs(1_000_000_00, apr) / 1_000_000_00

  return (
    <div className="mo mk ph-no-capture">
      <MoneyNav page="cards" example={example} />
      <header className="mk-head"><h1 className="pm-h1">See what your cards pay you</h1></header>

      <section className="mk-pay" data-plan="fund" aria-labelledby="mk-card-h">
        <div className="mk-pic mo-hero-block">
          <div className="mk-hand">
            <div>
              <p className="mk-hand__name">{at.card.face.bankName} {at.card.name}</p>
              <h2 id="mk-card-h" className="mk-pic__figure">{said(at.year.net)}</h2>
              <p className="mk-pic__line" aria-live="polite">{spend ? <>{at.year.net >= 0 ? 'cash back a year, after the fee' : 'a year: the fee is more than it gives back'}, on {rupees(spend)} of spending a month.</> : 'Set what you spend in a month to see what it earns.'}</p>
            </div>
            <span className="pm-cardpic pm-card__face" aria-hidden><CardFace card={at.card.face} priority /></span>
          </div>
          <div className="mk-into">
            {monthly ? <>
              <p>Put that into an index fund, <b>{rupees(monthly)}</b> a month, and in {YEARS} years it could be <b>{said(grown)}</b>, at {percent(FUND, 0)} a year before tax.</p>
              <Link href={`/us/money/calculators?plan=fund${example ? '&example=1' : ''}`}>Open the calculator</Link>
            </> : <p>{spend ? 'At this spending there is nothing left to invest. Try a card with no fee from the list.' : null}</p>}
          </div>
          <dl className="mk-sums">
            <div><dt>Gives back</dt><dd>{said(at.year.back)}</dd></div>
            <div><dt>Yearly fee</dt><dd>{at.card.fee ? rupees(at.card.fee) : 'None'}</dd></div>
            <div><dt>On each $100</dt><dd>${spend ? ((at.year.back / 12 / spend) * 100).toFixed(2) : '0'}</dd></div>
          </dl>
        </div>

        <div className="pm-panel mk-set">
          <p className="mk-live" aria-hidden><b>{said(at.year.net)}</b><span>a year on {at.card.name}</span></p>
          <Dial kind="money" stops={US_MONTHLY.slice(1)} most={US_MOST_MONTHLY} label="Spent on cards each month" value={spend} onChange={setSpend} hint={!typed && own?.spends ? `The usual everyday spending in ${example ? 'the example’s' : 'your'} accounts.` : undefined} />
          {at.year.chose ? <p className="mk-fixed"><b>{percent(at.card.choice!.rate, 0)}</b> on {nameOf(at.year.chose).toLowerCase()}, {at.card.id === 'custom' ? 'your biggest kind' : 'the best one to choose'}.</p> : null}
          {at.card.note ? <p className="mk-fixed">{at.card.note}</p> : null}
          <p className="mk-own"><a className="pm-link" href={at.card.url} target="_blank" rel="noreferrer">{at.card.face.bankName}’s page</a></p>
        </div>
      </section>

      <section className="mo-section" aria-labelledby="mk-earns-h" data-plan="fund">
        <h2 id="mk-earns-h" className="pm-h2">What {at.card.name} pays on</h2>
        <p className="mo-say">{typed ? null : 'The split is our guess.'}</p>
        <div className="pm-panel mk-earns">
          <ul>
            {shown.map(({ id, name }) => {
              const back = Math.round(at.year.kinds[id] / 12)
              const share = mix[id] ? at.year.kinds[id] / 12 / mix[id] : 0
              const better = mix[id] ? rows.filter((r) => r.card !== at.card).map((r) => ({ name: r.card.name, back: usEarn(r.card, { ...mix, ...Object.fromEntries(US_SPENDS.filter((s) => s.id !== id).map((s) => [s.id, 0])) } as UsMix).back / 12 })).sort((a, b) => b.back - a.back)[0] : null
              return (
                <li key={id} data-state={share > at.card.plain + 0.0005 ? 'earns' : 'capped'} data-idle={mix[id] ? undefined : ''}>
                  <Dial kind="money" stops={US_MONTHLY} most={US_MOST_MONTHLY} label={name} value={mix[id]} onChange={(n) => setKind(id, n)} />
                  <p className="mk-earns__what">
                    <b>{mix[id] ? `${rupees(back)} back` : 'Nothing spent'}</b>
                    <small>{mix[id] ? `${percent(share, Math.abs(share * 100 - Math.round(share * 100)) < 0.05 ? 0 : 1)}. ` : ''}{better && better.back > back + 1_00 ? `${better.name} would pay ${rupees(Math.round(better.back))}.` : ''}</small>
                  </p>
                </li>
              )
            })}
          </ul>
          {shown.length < US_SPENDS.length ? <div className="mk-earns__add"><button type="button" className="pm-chip" onClick={() => setAll(true)}>Add another kind</button></div> : null}
          <p className="mk-earns__sum"><span>A month</span><b>{rupees(Math.round(at.year.back / 12))} back</b></p>
        </div>
      </section>

      <section className="mo-section" aria-labelledby="mk-list-h">
        <h2 id="mk-list-h" className="pm-h2">The same spending on each card</h2>
        <p className="mo-say">{rupees(spend)} a month, after the fee. Cash back cards only.</p>
        <ul className="pm-panel mk-cards">
          {rows.map(({ card, year }) => (
            <li key={card.id}>
              <button type="button" aria-pressed={card.id === at.card.id} onClick={() => setPicked(card.id)}>
                <span className="pm-cardpic pm-card__face" aria-hidden><CardFace card={card.face} /></span>
                <span className="mk-cards__name">{card.name}<small>{card.face.bankName}. {card.fee ? `${rupees(card.fee)} fee` : 'No yearly fee'}</small></span>
                <span className="mk-cards__bar" aria-hidden><i data-part="net" style={{ width: `${(Math.max(0, year.net) / most) * 100}%` }} /><i data-part="fee" style={{ width: `${(year.fee / most) * 100}%` }} /></span>
                <span className="mk-cards__fig" data-under={year.net < 0 ? '' : undefined}>{rupees(Math.round(year.net / 100) * 100)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mk-key"><span><i data-part="net" />Left for you</span><span><i data-part="fee" />Goes on the fee</span></p>
        <p className="mo-note">Rates and fees from each bank’s page, checked {inFull(US_RULES_CHECKED)}. Welcome offers are not counted.</p>
      </section>

      <section className="mo-section" aria-labelledby="mk-pair-h" data-plan="fund">
        <h2 id="mk-pair-h" className="pm-h2">The best two together</h2>
        <p className="mo-say" aria-live="polite"><strong>{pair.cards[0].name}</strong> and <strong>{pair.cards[1].name}</strong> would leave you <strong>{rupees(Math.round(pair.net / 100) * 100)}</strong> a year, {rupees(Math.max(0, Math.round((pair.net - rows[0].year.net) / 100) * 100))} more than any one card.</p>
        <div className="pm-panel mk-earns">
          <div className="mk-slab" role="group" aria-label="A card you have">
            <span>A card you have</span>
            <div className="pm-chips">{US_CARDS.map((c) => <button key={c.id} type="button" className="pm-chip" aria-pressed={have === c.id} onClick={() => setHave(have === c.id ? null : c.id)}>{c.name}</button>)}</div>
          </div>
          <dl className="mk-pair">
            {([0, 1] as const).map((n) => <div key={n}><dt>Use {pair.cards[n].name} for</dt><dd>{US_SPENDS.filter((s) => mix[s.id] > 0 && pair.by[s.id] === n).map((s) => s.name.toLowerCase()).join(', ') || 'nothing here'}</dd></div>)}
          </dl>
        </div>
      </section>

      <section id="carried" className="mo-section" aria-labelledby="mk-owed-h">
        <h2 id="mk-owed-h" className="pm-h2">Clear the card before you invest</h2>
        <p className="mo-say">{rupees(owed)} carried for a year costs {rupees(Math.round(cost / 100) * 100)}. To earn that back at {percent(FUND, 0)} a year, you would need {said(cost / FUND)} invested.</p>
        <div className="pm-panel mk-owed">
          <div className="mk-owed__set">
            <Dial kind="money" stops={US_AMOUNT.slice(1, 40)} label="Left unpaid on the card" value={owed} onChange={setOwed} />
            <Dial kind="percent" min={0.08} max={0.36} step={0.0025} label="Your card’s APR" value={apr} onChange={setApr} hint={`${percent(CARD_APR, 2)} is the average (Federal Reserve, August 2026).`} />
          </div>
          <ul className="mk-owed__rows" aria-label="Rates a year">
            <li data-owed=""><span>Card balance</span><span aria-hidden><i style={{ width: `${(real / Math.max(real, FUND)) * 100}%` }} /></span><b>{percent(real, 0)}</b></li>
            <li data-plan="fund"><span>Index fund, a guess</span><span aria-hidden><i style={{ width: `${(FUND / Math.max(real, FUND)) * 100}%` }} /></span><b>{percent(FUND, 0)}</b></li>
          </ul>
        </div>
      </section>
      <Countries path="/cards" />
    </div>
  )
}
