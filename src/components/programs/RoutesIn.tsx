import Link from 'next/link'
import type { CSSProperties } from 'react'
import type { DataIndex } from '@/lib/guide/calc'
import { formatDate, ratioText } from '@/lib/guide/calc/format'
import { timePill } from '@/lib/guide/calc/labels'
import { bankAccent } from '@/lib/guide/accents'
import { CardObject } from '../ui/CardObject'
import { StatusMark } from '../ui/StatusMark'
import { capAmountText, capScope, minimumWords, roomText, type ProgrammeFacts } from './facts'
import './programs.css'

/**
 * "All routes in": every card that reaches the programme, grouped by bank,
 * as a compact departures-board list: rate, allowance, minimum, arrival.
 * For readers who want the overview rather than a target.
 */
export function RoutesIn({ index, facts }: { index: DataIndex; facts: ProgrammeFacts }) {
  const kind = facts.programme.kind
  return (
    <div className="pr-banks">
      {facts.banks.map((b) => (
        <section key={b.bank} className="pr-bank pm-accent" style={{ '--accent': bankAccent(b.bank) } as CSSProperties} aria-labelledby={`pr-${b.bank}`}>
          <h3 id={`pr-${b.bank}`} className="pr-bank__title">
            {b.name} <span>{b.lines.reduce((n, l) => n + l.cards.length, 0)}</span>
          </h3>
          <div className="pr-head" aria-hidden>
            <span>Card</span><span>Rate</span><span>Allowance</span><span>Minimum</span><span>Arrives</span>
          </div>
          <ul className="pr-lines">
            {b.lines.map((l) => {
              const cards = l.cards.map((c) => index.card(c)).filter((c) => c !== undefined)
              const time = timePill(l.route.time)
              const unconfirmed = l.tier === 'unconfirmed'
              const a = l.room.allowance
              return (
                <li key={l.route.id} className="pr-line" data-tier={l.tier}>
                  <div className="pr-line__cards">
                    <span className="pr-line__objs" aria-hidden>
                      {cards.slice(0, 3).map((c) => <CardObject key={c.slug} card={c} size="xs" tilt={false} shadow={false} />)}
                    </span>
                    <span className="pr-line__names">
                      {cards.map((c, i) => (
                        <span key={c.slug}>{i > 0 ? (i === cards.length - 1 ? ' and ' : ', ') : null}<Link href={`/cards/${c.slug}`}>{c.name}</Link></span>
                      ))}
                      {cards.length > 1 ? <span className="pr-line__same">Same terms on all {cards.length}</span> : null}
                    </span>
                  </div>
                  {unconfirmed ? (
                    <div className="pr-line__unconf"><StatusMark tier="unconfirmed" /> <span>No rate: we could not confirm this route.</span></div>
                  ) : (
                    <>
                      <div className="pr-cell pr-cell--rate" data-label="Rate">
                        <span className="pm-num">{l.ratio ? ratioText(l.ratio) : ''}</span> <StatusMark tier={l.tier} compact />
                        {l.route.change ? <span className="pr-cell__note">{l.route.change.ratio ? `${ratioText(l.route.change.ratio)} from ${formatDate(l.route.change.effective)}` : `Changes from ${formatDate(l.route.change.effective)}`}</span> : null}
                      </div>
                      <div className="pr-cell" data-label="Allowance">
                        <span>{l.room.kind === 'capped' && a ? capAmountText(index, l.cards[0], a) : roomText(l.room, kind)}</span>
                        {l.room.kind === 'capped' && a ? <span className="pr-cell__note">{capScope(index, l.cards[0], a)}</span> : null}
                      </div>
                      <div className="pr-cell" data-label="Minimum"><span>{minimumWords(index, l.cards[0], l.route)}</span></div>
                      <div className="pr-cell" data-label="Arrives"><span>{time ? time.text : 'Not published'}</span></div>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
