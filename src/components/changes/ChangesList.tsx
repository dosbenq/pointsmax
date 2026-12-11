'use client'

import Link from 'next/link'
import { useState } from 'react'
import { daysBetween, daysText, formatDate, formatNumber, transfer, unitWord } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { useToday } from '@/lib/hooks/use-today'
import { PointsField } from '@/components/wallet/PointsField'
import { CardPic } from '@/components/ui/CardPic'
import { LiveRegion } from '@/components/ui/live-region'
import { ChangeTable } from './ChangeTable'
import { eventLabel, heldFirst, type ChangeEvent } from './model'

function cardNames(slugs: string[]): string {
  const list = slugs.map((s) => data.card(s)?.name ?? s)
  return list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
}

function Change({ e, today, points, mine }: { e: ChangeEvent; today: string; points: number | null; mine: boolean }) {
  const ahead = e.effective >= today
  return (
    <article id={e.id} className="ch-item" aria-labelledby={`${e.id}-h`} {...(mine ? { 'data-mine': '' } : {})}>
      <p className="ch-when">
        <time dateTime={e.effective}>{formatDate(e.effective)}</time>
        <span className="pm-muted"> · {ahead ? daysText(daysBetween(today, e.effective)) : 'in force'}</span>
        {mine ? <span className="ch-mine"> · In your wallet</span> : null}
      </p>
      <h2 id={`${e.id}-h`} className="pm-h2 ch-title">{eventLabel(data, e)}</h2>
      <ul className="ch-cards" aria-label="Cards affected">
        {e.cards.map((slug) => {
          const c = data.card(slug)
          return c ? (
            <li key={slug}>
              <Link href={`/cards/${slug}`} className="ch-card pm-grow">
                <span className="ch-card__pic"><CardPic card={c} /></span>
                <span className="ch-card__name">{c.name}</span>
              </Link>
            </li>
          ) : null
        })}
      </ul>
      {e.text ? <p className="ch-text">{e.text}</p> : null}
      {e.transfer ? <ChangeTable index={data} change={e.transfer} points={points} id={e.id} /> : null}
    </article>
  )
}

/**
 * Every announced change, soonest first, with one points field that fills
 * each before-and-after table. Once the saved wallet is read, changes to the
 * reader's own cards come first (the page hides the list before paint for
 * those readers, so it never jumps; see app/changes/page.tsx).
 */
export function ChangesList({ events }: { events: ChangeEvent[] }) {
  const { state, hydrated } = useWallet()
  const today = useToday()
  const [points, setPoints] = useState<number | null>(null)
  const held = hydrated ? state.cards.map((c) => c.card) : []
  const ordered = heldFirst(events, held, today)
  const mine = (e: ChangeEvent) => e.effective >= today && e.cards.some((c) => held.includes(c))
  const yours = [...new Set(ordered.filter(mine).flatMap((e) => e.cards.filter((c) => held.includes(c))))]

  const first = ordered.find((e) => e.transfer)?.transfer
  const band = first?.bands.find((b) => b.after)
  let live = ''
  if (points && first && band) {
    const p = data.programme(band.programmes[0])
    const before = transfer(data, first.card, band.programmes[0], points, 'today').miles
    const after = transfer(data, first.card, band.programmes[0], points, first.effective).miles
    live = `${data.card(first.card)?.shortName}: ${formatNumber(before)} ${unitWord(p?.kind ?? 'airline', before)} in ${p?.shortName} today, ${formatNumber(after)} from ${formatDate(first.effective)}.`
  }

  return (
    <div className="ch-list" {...(hydrated ? { 'data-hydrated': '' } : {})}>
      <div className="ch-field">
        <label htmlFor="ch-points" className="pm-fieldlabel">Points on the card</label>
        <PointsField id="ch-points" value={points} onChange={setPoints} placeholder="Type a balance" aria-describedby="ch-points-hint" />
        <p id="ch-points-hint" className="ch-hint">Fills every table below with what that balance becomes before and after, within each limit.</p>
      </div>
      <LiveRegion text={live} />
      <div className="ch-items">
        {yours.length ? <p className="ch-yours">Your wallet holds {cardNames(yours)}, so {ordered.filter(mine).length === 1 ? 'its change comes' : 'those changes come'} first.</p> : null}
        {ordered.map((e) => <Change key={e.id} e={e} today={today} points={points} mine={mine(e)} />)}
      </div>
    </div>
  )
}
