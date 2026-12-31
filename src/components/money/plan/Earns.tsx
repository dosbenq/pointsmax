'use client'

import Link from 'next/link'
import { useState, type CSSProperties } from 'react'
import { MONEY_SOURCES } from '@/config/money-sources'
import { cardMonth, cardValue, type CardBack } from '@/lib/money/plan/cards'
import { SPEND_KINDS, type KindEarn, type Mix, type SpendKind } from '@/lib/money/plan/spending'
import { rupees } from '../amount'
import { Dial, MONTHLY, MOST_MONTHLY } from './Dial'

interface Better { name: string; back: number; mine: boolean }
type State = 'earns' | 'capped' | 'none'
const ORDER: State[] = ['earns', 'capped', 'none']
const stateOf = (k: KindEarn): State => k.stops ?? 'earns'
const nameOf = (id: SpendKind): string => SPEND_KINDS.find((k) => k.id === id)!.name

/** The card that pays the most on one kind of spending by itself: the visitor's own first, and only when it beats this one. */
function better(kind: SpendKind, amount: number, here: number, card: CardBack, held: CardBack[], cards: CardBack[], use: 'best' | 'plain'): Better | null {
  const only = Object.fromEntries(SPEND_KINDS.map((k) => [k.id, k.id === kind ? amount : 0])) as Mix
  const top = (from: CardBack[]) => from.filter((c) => c.slug !== card.slug).map((c) => ({ name: c.name, back: cardMonth(c, only, use).back })).sort((a, b) => b.back - a.back)[0]
  const own = top(held)
  if (own && own.back > here + 100) return { ...own, mine: true }
  const any = top(cards)
  return any && any.back > here + 100 ? { ...any, mine: false } : null
}

/** A month on one card, kind by kind: what earns, what stops, what never does, and the card that would pay for it. */
export function Earns({ card, mix, use, cards, held, guessed, onSet, winner }: {
  card: CardBack; mix: Mix; use: 'best' | 'plain'; cards: CardBack[]; held: CardBack[]
  /** The split still has our own guess in it. */
  guessed: boolean
  onSet(kind: SpendKind, amount: number): void
  /** The card that leaves the most for this month, when it is another one. */
  winner: { name: string; net: number; onLook(): void } | null
}) {
  const [opened, setOpened] = useState<SpendKind[]>([])
  const [on, setOn] = useState<SpendKind | null>(null)
  const month = cardMonth(card, mix, use)
  const per100 = cardValue(card, use).per100
  const total = Object.values(mix).reduce((n, v) => n + v, 0)
  const dead = total - month.earning
  const shown = SPEND_KINDS.filter((k) => k.id === 'other' || mix[k.id] > 0 || opened.includes(k.id))
  const folded = SPEND_KINDS.filter((k) => !shown.includes(k))
  const parts = SPEND_KINDS.filter((k) => mix[k.id] > 0).sort((a, b) => ORDER.indexOf(stateOf(month.kinds[a.id])) - ORDER.indexOf(stateOf(month.kinds[b.id])))
  const says = (id: SpendKind) => {
    const k = month.kinds[id]
    return k.stops === 'none' ? 'nothing back' : `${rupees(k.back)} back${k.stops === 'capped' ? ', its limit' : ''}`
  }
  const { assumed } = card.limits
  const hdfc = card.slug.startsWith('hdfc-')
  // When the card stops as a whole, no one kind has a limit of its own to name.
  const whole = card.limits.all !== null && month.back >= card.limits.all * (cardValue(card, use).perPoint ?? 1) * 100 - 1 ? month.back : null
  const left = assumed.filter((k) => k !== 'rent' || !hdfc).map((id) => nameOf(id).toLowerCase()).join(' and ')
  return (
    <section className="mo-section" aria-labelledby="mk-earns-h" data-plan="fund">
      <h2 id="mk-earns-h" className="pm-h2">Where {card.name} stops paying</h2>
      <p className="mo-say" aria-live="polite">{dead ? <><strong>{rupees(dead)}</strong> of this month earns nothing on it.</> : 'All of this month earns something on it.'} {guessed ? 'The split is our guess, so set your own.' : ''}</p>
      <div className="pm-panel mk-earns">
        <p className="mk-live" aria-hidden><b>{rupees(month.back)} back</b><span>on {rupees(total)} this month</span></p>
        <div className="mk-earns__bar" onPointerLeave={() => setOn(null)} aria-hidden>
          {parts.map((k) => <i key={k.id} data-state={stateOf(month.kinds[k.id])} data-on={on === k.id ? '' : undefined} style={{ '--w': `${(mix[k.id] / total) * 100}%` } as CSSProperties} onPointerEnter={() => setOn(k.id)} onPointerDown={() => setOn(k.id)} />)}
        </div>
        <p className="mk-key" aria-hidden>{on ? <span className="mk-earns__read"><b>{nameOf(on)}</b>, {rupees(mix[on])}: {says(on)}</span> : <><span><i data-state="earns" />Earns</span><span><i data-state="capped" />At its limit</span><span><i data-state="none" />Earns nothing</span></>}</p>
        <ul>
          {shown.map(({ id, name }) => {
            const k = month.kinds[id]
            const other = k.stops && k.spent ? better(id, k.spent, k.back, card, held, cards, use) : null
            return (
              <li key={id} data-state={stateOf(k)} data-idle={k.spent ? undefined : ''} data-on={on === id ? '' : undefined}>
                {id === 'other' ? <p className="mk-earns__rest"><span>{name}</span><b>{rupees(mix.other)}</b></p>
                  : <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label={name} value={mix[id]} onChange={(n) => onSet(id, n)} />}
                <p className="mk-earns__what">
                  <b>{k.stops === 'none' ? 'Nothing' : k.spent ? `${rupees(k.back)} back` : `Earns Rs\u00a0${Number(per100.toFixed(2))} on Rs\u00a0100`}</b>
                  <small>{k.stops === 'capped' ? whole ? `The card stops at ${rupees(whole)} a month in all. ` : `Stops at ${rupees(k.back)} a month. ` : ''}{other ? other.mine ? `Your ${other.name} pays ${rupees(other.back)}.` : `${other.name} would pay ${rupees(other.back)}.` : k.stops === 'none' && k.spent ? 'No card here does better.' : ''}</small>
                </p>
              </li>
            )
          })}
        </ul>
        {folded.length ? (
          <div className="mk-earns__add" role="group" aria-label="Add a kind of spending">
            <span>Also on the card?</span>
            {folded.map((k) => <button key={k.id} type="button" className="pm-chip" onClick={() => setOpened([...opened, k.id])}>{k.name}</button>)}
          </div>
        ) : null}
        <p className="mk-earns__sum"><span>This month</span><b>{rupees(month.back)} back</b></p>
        {winner ? <p className="mk-fixed">For a month like this, <b>{winner.name}</b> leaves you more: {rupees(winner.net)} a year after its fee. <button type="button" className="pm-textbtn" onClick={winner.onLook}>Look at it</button></p> : null}
        <p className="mk-earns__small">{card.excluded.length ? <>The bank’s own list of what earns nothing: {card.excluded.join(', ')}.</> : 'This card’s page prints no list of what earns nothing.'} {hdfc ? <><a className="pm-link" href={MONEY_SOURCES.hdfcCards.url} target="_blank" rel="noreferrer">HDFC Bank says</a> rent earns nothing on any of its cards, and groceries stop at {card.limits.points.groceries!.toLocaleString('en-IN')} points a month on this one. </> : null}{left ? `We leave out ${left}, because nearly every other card does.` : ''} Counted at the card’s ordinary rate, without the higher rates some banks pay on their own travel sites, or points for reaching a yearly target. <Link className="pm-link" href={`/cards/${card.slug}`}>More about the card</Link></p>
      </div>
    </section>
  )
}
