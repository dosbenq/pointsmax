'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useMemo, useState, type PointerEvent } from 'react'
import { dayName, monthName, monthShort } from '@/lib/money/dates'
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

const inFull = (d: string): string => `${Number(d.slice(8))} ${monthName(d)} ${d.slice(0, 4)}`
const inShort = (d: string): string => `${monthShort(d)} ${d.slice(0, 4)}`

/** What the statements came to, one point each. */
function WorthOverTime({ history }: { history: NonNullable<Money['holdings']>['history'] }) {
  const [on, setOn] = useState<number | null>(null)
  const [W, H, PAD] = [600, 120, 10]
  const times = history.map((h) => Date.parse(h.asOf))
  const [t0, t1] = [times[0], times.at(-1)!]
  const top = Math.max(...history.map((h) => h.total)) || 1
  const points = history.map((h, i) => ({ x: PAD + ((times[i] - t0) / (t1 - t0)) * (W - 2 * PAD), y: H - PAD - (h.total / top) * (H - 2 * PAD) }))
  const [first, last] = [history[0], history.at(-1)!]
  const shown = on === null ? null : history[on]
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * W
    setOn(points.reduce((best, p, i) => (Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best), 0))
  }
  return (
    <div className="mo-worth">
      <p className="mo-worth__line">
        {shown ? <><Amount paise={shown.total} /> on {inFull(shown.asOf)}</> : <><Amount paise={last.total - first.total} plus /> since {inFull(first.asOf)}, with what you added or took out</>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setOn(null)}>
        <line x1="0" x2={W} y1={H - PAD} y2={H - PAD} />
        <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} />
        {on === null ? null : <line data-on x1={points[on].x} x2={points[on].x} y1="0" y2={H - PAD} />}
      </svg>
      <p className="mo-worth__ends" aria-hidden><span>{inShort(first.asOf)}</span><span>{inShort(last.asOf)}</span></p>
      <details>
        <summary>All {history.length} statements</summary>
        <ul>{[...history].reverse().map((h) => <li key={h.asOf}><span>{inFull(h.asOf)}</span><Amount paise={h.total} /></li>)}</ul>
      </details>
    </div>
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
        {holdings.history.length > 1 ? <WorthOverTime history={holdings.history} /> : null}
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
