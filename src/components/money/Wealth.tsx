'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMemo } from 'react'
import { dayName, monthName } from '@/lib/money/dates'
import type { Facts, Money, Trip } from '@/lib/money/model'
import { getMapStore, useMap } from '@/lib/guide/store/map-store'
import { showToast } from '@/components/ui/Toast'
import { Amount } from './amount'

const TripMap = dynamic(() => import('./TripMap').then((m) => m.TripMap), { ssr: false, loading: () => <div className="mo-map" /> })

const shortDay = (d: string): string => `${Number(d.slice(8))} ${monthName(d).slice(0, 3)}`
const dates = (t: Trip): string => `${t.from.slice(0, 7) === t.to.slice(0, 7) ? Number(t.from.slice(8)) : shortDay(t.from)} to ${shortDay(t.to)} ${t.to.slice(0, 4)}`

/** Places paid in by card, on a map, each one a tap away from the travel map. */
export function Trips({ trips, example }: { trips: Trip[]; example: boolean }) {
  const { state } = useMap()
  // The same place twice is one point on the map.
  const places = useMemo(() => [...new Map(trips.map((t) => [t.place.id, t.place])).values()], [trips])
  if (!trips.length) return null
  const add = (t: Trip) => {
    getMapStore().toggle('been', t.place.id)
    showToast({ text: `${t.place.name} is on your map.`, link: { label: 'See your map', href: '/map' } })
  }
  return (
    <section className="mo-section" aria-labelledby="mo-trips-h">
      <h2 id="mo-trips-h" className="pm-h2">Where you went</h2>
      <div className="pm-panel mo-trips">
        <TripMap places={places} />
        <ul className="mo-rows">
          {trips.map((t) => {
            const been = state.been.includes(t.place.id)
            return (
              <li key={`${t.place.id}${t.from}`}>
                <span className="mo-row__name">{t.place.name}<span className="mo-row__meta"><span>{dates(t)}, <Amount paise={t.spent} /> on your card</span></span></span>
                {example ? null : been ? <span className="pm-tag pm-tag--brand">On your map</span> : <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => add(t)}>Add to your map</button>}
              </li>
            )
          })}
          {example ? <li className="mo-trips__example"><span>With your own statements, one tap adds each place to <Link className="pm-link" href="/map">your travel map</Link>.</span></li> : null}
        </ul>
      </div>
    </section>
  )
}

/** Shares and funds, from the depository's own statement. */
export function Investments({ holdings }: { holdings: Money['holdings'] }) {
  if (!holdings) return null
  const top = holdings.items.slice(0, 6)
  const rest = holdings.items.slice(6)
  return (
    <section aria-labelledby="mo-inv-h">
      <h2 id="mo-inv-h" className="pm-h2">Your investments</h2>
      <div className="pm-panel">
        <p className="mo-repeats__sum"><Amount paise={holdings.total} /> on {dayName(holdings.asOf).replace(/^\w+ /, '')} {holdings.asOf.slice(0, 4)}</p>
        <ul className="mo-rows">
          {top.map((h) => (
            <li key={h.isin}>
              <span className="mo-row__name">{h.name}<span className="mo-row__share" aria-hidden><i style={{ width: `${(h.value / holdings.items[0].value) * 100}%` }} /></span></span>
              <Amount paise={h.value} />
            </li>
          ))}
          {rest.length ? <li><span className="mo-row__name">{rest.length} more</span><Amount paise={rest.reduce((n, h) => n + h.value, 0)} /></li> : null}
        </ul>
      </div>
    </section>
  )
}

const DAYS = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays']

/** Small true things about a year, each one a sentence. */
export function GoodToKnow({ facts }: { facts: Facts }) {
  const { favourite, weekday, quietDays, lightest } = facts
  const items = [
    favourite ? { head: `${favourite.count} times`, line: <>you paid {favourite.name}, the most of any place. It came to <Amount paise={favourite.spent} />.</> } : null,
    weekday ? { head: DAYS[weekday.day], line: `are your spending day: ${Math.round(weekday.share * 100)}% of everyday money goes then.` } : null,
    quietDays > 0 ? { head: `${quietDays} ${quietDays === 1 ? 'day' : 'days'}`, line: 'went by without a single payment.' } : null,
    lightest ? { head: monthName(lightest.month), line: <>was your lightest month, with <Amount paise={lightest.out} /> going out.</> } : null,
  ].filter((x) => x !== null)
  if (!items.length) return null
  return (
    <section aria-labelledby="mo-know-h">
      <h2 id="mo-know-h" className="pm-h2">Your year in passing</h2>
      <ul className="pm-panel mo-facts">
        {items.map((f, i) => <li key={i}><strong>{f.head}</strong> <span>{f.line}</span></li>)}
      </ul>
    </section>
  )
}
