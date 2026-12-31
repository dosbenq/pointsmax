'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { cardMonth, type CardBack } from '@/lib/money/plan/cards'
import { SPEND_KINDS, type KindEarn, type Mix, type SpendKind } from '@/lib/money/plan/spending'
import { rupees } from '../amount'
import { Dial, MONTHLY, MOST_MONTHLY } from './Dial'

interface Better { name: string; back: number; mine: boolean }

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
export function Earns({ card, mix, use, cards, held, guessed, onSet }: {
  card: CardBack; mix: Mix; use: 'best' | 'plain'; cards: CardBack[]; held: CardBack[]
  /** Kinds nobody has set: our own guess. */
  guessed: SpendKind[]
  onSet(kind: SpendKind, amount: number): void
}) {
  const month = cardMonth(card, mix, use)
  const total = Object.values(mix).reduce((n, v) => n + v, 0) || 1
  const state = (k: KindEarn) => (k.stops === 'none' ? 'none' : k.stops === 'capped' ? 'capped' : 'earns')
  const dead = SPEND_KINDS.filter((k) => month.kinds[k.id].stops === 'none').reduce((n, k) => n + mix[k.id], 0)
  const assumed = card.limits.assumed.map((id) => SPEND_KINDS.find((k) => k.id === id)!.name.toLowerCase()).join(' and ')
  return (
    <section className="mo-section" aria-labelledby="mk-earns-h" data-plan="fund">
      <h2 id="mk-earns-h" className="pm-h2">Where {card.name} stops paying</h2>
      <p className="mo-say" aria-live="polite">{dead ? <>{rupees(dead)} of this month earns nothing on it.</> : 'All of this month earns something on it.'} {guessed.length ? 'The split is our guess, so set your own.' : ''}</p>
      <div className="pm-panel mk-earns">
        <div className="mk-earns__bar" aria-hidden>
          {SPEND_KINDS.filter((k) => mix[k.id]).map((k) => <i key={k.id} data-state={state(month.kinds[k.id])} style={{ '--w': `${(mix[k.id] / total) * 100}%` } as CSSProperties} />)}
        </div>
        <p className="mk-key"><span><i data-state="earns" />Earns</span><span><i data-state="capped" />Earns up to a limit</span><span><i data-state="none" />Earns nothing</span></p>
        <ul>
          {SPEND_KINDS.map(({ id, name }) => {
            const k = month.kinds[id]
            const other = k.stops && k.spent ? better(id, k.spent, k.back, card, held, cards, use) : null
            return (
              <li key={id} data-state={state(k)} data-idle={k.spent ? undefined : ''}>
                {id === 'other' ? <p className="mk-earns__rest"><span>{name}</span><b>{rupees(mix.other)}</b></p>
                  : <Dial kind="money" stops={MONTHLY} most={MOST_MONTHLY} label={name} value={mix[id]} onChange={(n) => onSet(id, n)} />}
                <p className="mk-earns__what">
                  <b>{k.stops === 'none' ? k.spent ? 'Nothing' : 'Would earn nothing' : k.spent ? `${rupees(k.back)} back` : 'Would earn'}</b>
                  <small>{k.stops === 'capped' ? 'The points have hit their limit. ' : ''}{other ? other.mine ? `Your ${other.name} pays ${rupees(other.back)}.` : `${other.name} would pay ${rupees(other.back)}.` : k.stops === 'none' && k.spent ? 'No card here does better.' : ''}</small>
                </p>
              </li>
            )
          })}
        </ul>
        <p className="mk-fixed">{card.excluded.length ? <>The bank’s own list of what earns nothing: {card.excluded.join(', ')}.</> : 'This card’s page prints no list of what earns nothing.'} {assumed ? `We leave out ${assumed} as well, because nearly every other card does.` : ''} <Link className="pm-link" href={`/cards/${card.slug}`}>More about the card</Link></p>
      </div>
      <p className="mo-note mk-after">At each card’s ordinary rate. Higher rates, such as on a bank’s own travel site, are not counted, and neither are points for reaching a yearly target.</p>
    </section>
  )
}
