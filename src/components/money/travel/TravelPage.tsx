'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useId, useMemo, useState, useSyncExternalStore } from 'react'
import { showToast } from '@/components/ui/Toast'
import { placeById } from '@/lib/geo/places'
import { CONTINENTS, COUNTRIES, countryById, INDIA } from '@/lib/geo/world'
import { useMap } from '@/lib/guide/store/map-store'
import { addMonths, monthOf } from '@/lib/money/dates'
import type { Money } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { hideTrip, joined, markCountry, stopsIn, travelCost, visited, type OwnTrip, type Travel, type Trip } from '@/lib/money/trips'
import { Amount } from '../amount'
import { monthYear } from '../words'
import { TripForm } from './TripForm'
import { TripList } from './TripList'
import { count } from './words'
import type { ViewId } from './WorldMap'

const WorldMap = dynamic(() => import('./WorldMap').then((m) => m.WorldMap), { ssr: false, loading: () => <div className="mt-map" /> })

const VIEWS: { id: ViewId; name: string }[] = [{ id: 'world', name: 'World' }, { id: 'asia', name: 'Asia' }, { id: 'europe', name: 'Europe' }]
const GOAL = 'next-trip'
const NARROW = '(max-width: 47.99rem)'
const watchNarrow = (l: () => void) => {
  const m = window.matchMedia(NARROW)
  m.addEventListener('change', l)
  return () => m.removeEventListener('change', l)
}
const NAMES = COUNTRIES.filter((c) => c.isoN !== INDIA)

export interface TravelPageProps {
  state: MoneyState
  money: Money
  today: string
  onChange(next: (s: MoneyState) => MoneyState): void
  actions: React.ReactNode
  example: boolean
}

/** Where they have been, what it cost, and saving for the next one. */
export function TravelPage({ state, money, today, onChange, actions, example }: TravelPageProps) {
  const { state: map } = useMap()
  const { travel } = state
  const { trips } = money
  const marks = useMemo(() => (example ? [] : map.been.flatMap((id) => placeById.get(id)?.isoN ?? [])), [example, map.been])
  const been = useMemo(() => visited(money, travel, marks), [money, travel, marks])
  const cost = useMemo(() => travelCost(trips, money.rows, money.last, money.days), [trips, money])
  const spots = useMemo(() => [...new Map(trips.flatMap((t) => t.stops).filter((s) => !s.id.startsWith('c:')).map((s) => [s.id, s])).values()], [trips])
  const [view, setView] = useState<ViewId | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [typed, setTyped] = useState('')
  const field = useId()
  const narrow = useSyncExternalStore(watchNarrow, () => window.matchMedia(NARROW).matches, () => false)

  const ids = new Set(been.map((b) => b.isoN))
  const continents = CONTINENTS.map((c) => ({ ...c, list: been.filter((b) => countryById.get(b.isoN)!.continent === c.id) })).filter((c) => c.list.length)

  // A phone opens on Asia while everywhere been to is in it: the whole world would be thumbnail-sized.
  const shown = view ?? (narrow && been.length && continents.length === 1 && continents[0].id === 'as' ? 'asia' : 'world')

  /** Any change here can be undone, because each is one tap. */
  const change = (text: string, next: (t: Travel) => Travel) => {
    const before = travel
    onChange((s) => ({ ...s, travel: next(s.travel) }))
    showToast({ text, action: { label: 'Undo', onClick: () => onChange((s) => ({ ...s, travel: before })) } })
  }
  const mark = (isoN: string, yes: boolean) => change(yes ? `${countryById.get(isoN)!.name} is on your map.` : `${countryById.get(isoN)!.name} is off your map.`, (t) => markCountry(t, isoN, yes))
  const withTrip = (t: Travel, trip: Omit<OwnTrip, 'id'>, id: string): Travel => {
    const there = new Set(stopsIn(trip.name).map((s) => s.isoN))
    return { ...t, trips: [...t.trips.filter((x) => x.id !== id), { ...trip, id }], not: t.not.filter((x) => !there.has(x)) }
  }
  const addTrip = (trip: Omit<OwnTrip, 'id'>) => {
    const id = `trip-${Date.now().toString(36)}`
    change(`${trip.name} is in your trips.`, (t) => withTrip(t, trip, id))
    setAdding(false)
    setOpen(id)
  }
  const saveTrip = (old: Trip, next: Omit<OwnTrip, 'id'>) => {
    const id = old.by === 'you' ? old.id : `trip-${Date.now().toString(36)}`
    // The one found in card payments gives way to what the visitor says.
    change(`${next.name} is changed.`, (t) => withTrip(old.by === 'you' ? t : hideTrip(t, old), next, id))
    setOpen(id)
  }

  const at = over ?? chosen
  const here = at ? been.find((b) => b.isoN === at) : undefined
  const line = !at ? null : at === INDIA ? <><strong>India</strong> is home, so it is not counted.</> : here?.trips.length ? <><strong>{here.name}</strong>: {here.trips.length > 1 ? `${here.trips.length} trips, the last in` : 'your trip in'} {monthYear(here.trips[0].from)}{here.trips[0].read && here.trips[0].spent ? <>, <Amount paise={here.trips[0].spent} /></> : null}.</> : here ? <><strong>{here.name}</strong> is on your map.</> : <><strong>{countryById.get(at)!.name}</strong> is not on your map yet.</>
  const act = chosen && chosen !== INDIA && !(over && over !== chosen) ? (
    ids.has(chosen) ? (
      <>
        {here?.trips.length ? <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => { setOpen(here.trips[0].id); requestAnimationFrame(() => document.getElementById(`trip-${here.trips[0].id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })) }}>See the trip</button> : null}
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => mark(chosen, false)}>Take it off</button>
      </>
    ) : <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => mark(chosen, true)}>I have been here</button>
  ) : null

  const pickTyped = (text: string) => {
    const c = NAMES.find((x) => x.name.toLowerCase() === text.trim().toLowerCase()) ?? COUNTRIES.find((x) => stopsIn(text)[0]?.isoN === x.isoN)
    if (!c || c.isoN === INDIA) return false
    setTyped('')
    setChosen(c.isoN)
    if (!ids.has(c.isoN)) mark(c.isoN, true)
    return true
  }

  const saved = state.goals.some((g) => g.id === GOAL)
  const target = cost.usual ? Math.ceil(cost.usual / 1000_00) * 1000_00 : 0
  const by = addMonths(monthOf(today), 6)
  const save = () => {
    onChange((s) => ({ ...s, goals: [...s.goals.filter((g) => g.id !== GOAL), { id: GOAL, name: 'Next trip', target, unit: 'amount', by, from: [] }] }))
    showToast(example ? { text: 'With your own statements, this lands in your goals on Net worth.' } : { text: 'Your next trip is one of your goals.', link: { label: 'See your goals', href: '/money/worth#mo-goals-h' } })
  }

  const nothing = !been.length && !trips.length
  return (
    <>
      <section className={`mo-head${nothing ? ' mo-start' : ''}`} aria-labelledby="mt-h">
        <div className="mo-hero-block mt-hero" data-alone>
          <div className="mo-head__bar">
            <p className="pm-eyebrow">Your travels</p>
            <div className="mo-head__actions">{actions}</div>
          </div>
          <h1 id="mt-h" className="pm-display" aria-live="polite">{been.length ? <>You have been to <span key={been.length} className="pm-settle">{count(been.length, 'country', 'countries')}</span></> : trips.length ? <>{count(trips.length, 'trip')} within India so far</> : 'Colour in where you have been'}</h1>
          <p className="pm-lead">{been.length ? <>On {count(continents.length, 'continent')}{cost.year.spent ? <>. A year of trips came to <Amount paise={cost.year.spent} />, flights and stays included</> : null}.</> : 'Tap a country to add it. Trips paid by card are found in your bank statements, with what each one cost.'}</p>
          <div className="mt-stage" onPointerLeave={() => setOver(null)}>
            <WorldMap view={shown} been={ids} spots={spots} chosen={chosen} onOver={setOver} onChoose={(id) => { setOver(null); setChosen((c) => (c === id ? null : id)) }} label={been.length ? `A world map with ${joined(been.map((b) => b.name))} coloured in` : 'A world map with nothing coloured in yet'} />
          </div>
          <div className="mt-under">
            <div className="mt-under__say"><p aria-live="polite">{line ?? (been.length ? 'Choose any country to see it or add it.' : 'India is home. Everywhere else is waiting.')}</p>{act}</div>
            <div className="mt-views" role="group" aria-label="Part of the world">{VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={shown === v.id} onClick={() => setView(v.id)}>{v.name}</button>)}</div>
          </div>
          {cost.year.trips ? (
            <dl className="mo-glance">
              <div><dt className="mo-glance__name">Trips in the last year</dt><dd><strong>{cost.year.trips}</strong><span className="mo-glance__note">{count(cost.year.days, 'day')} away</span></dd></div>
              <div><dt className="mo-glance__name">What they cost</dt><dd><strong><Amount paise={cost.year.spent} /></strong><span className="mo-glance__note">booked before and paid there</span></dd></div>
              {cost.away ? <div><dt className="mo-glance__name">A day away</dt><dd><strong><Amount paise={cost.away} /></strong><span className="mo-glance__note">{cost.home ? <>against <Amount paise={cost.home} /> on a day at home</> : 'without flights and stays'}</span></dd></div> : null}
            </dl>
          ) : null}
        </div>
      </section>

      <section className="mo-section" aria-labelledby="mt-trips-h">
        <div className="mo-pick-row">
          <h2 id="mt-trips-h" className="pm-h2">What each trip cost</h2>
          {adding ? null : <button type="button" className="pm-btn pm-btn--sm" onClick={() => setAdding(true)}>Add a trip</button>}
        </div>
        {adding ? <TripForm trip={null} today={today} onSave={addTrip} onCancel={() => setAdding(false)} /> : null}
        {trips.length ? (
          <>
            <TripList trips={trips} today={today} open={open} onOpen={setOpen} onSave={saveTrip} onRemove={(t) => { setOpen(null); change(`${t.name} is gone from your trips.`, (s) => hideTrip(s, t)) }} onOut={(r) => change(`${r.payee.name} is left out.`, (s) => ({ ...s, out: [...s.out, r.id] }))} />
            <ul className="mo-key mt-key"><li><i data-part="planned" aria-hidden />Booked before: flights, trains and stays</li><li><i data-part="everyday" aria-hidden />Paid on the trip</li></ul>
          </>
        ) : adding ? null : (
          <p className="pm-panel mo-none">{money.rows.length ? 'No card payments away from home in these statements. If you paid by UPI, add the trip with its days and the payments come along.' : 'Add a trip with its days. Once a bank statement covers them, the cost fills in by itself.'}</p>
        )}
      </section>

      <section className="mo-section" aria-labelledby="mt-all-h">
        <h2 id="mt-all-h" className="pm-h2">Your countries</h2>
        <div className="pm-panel mt-all">
          <form className="mt-all__add" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && !pickTyped(typed)) showToast({ text: `We do not know a country called ${typed.trim().slice(0, 40)}.` }) }}>
            <label className="pm-fieldlabel" htmlFor={field}>Add a country</label>
            <div>
              <input id={field} className="pm-input" list={`${field}l`} value={typed} autoComplete="off" placeholder="Japan" onChange={(e) => setTyped(e.target.value)} />
              <datalist id={`${field}l`}>{NAMES.filter((c) => !ids.has(c.isoN)).map((c) => <option key={c.isoN} value={c.name} />)}</datalist>
              <button type="submit" className="pm-btn pm-btn--quiet">Add</button>
            </div>
          </form>
          {continents.map((c) => (
            <div key={c.id} className="mt-all__part">
              <h3 className="mo-cats__head"><span>{c.name}</span><span>{c.list.length}</span></h3>
              <ul>
                {c.list.map((b) => (
                  <li key={b.isoN}>
                    <span>{b.name}</span>
                    <button type="button" className="mt-out" aria-label={`Take ${b.name} off your map`} onClick={() => mark(b.isoN, false)}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="mo-acc__note">{example ? 'With your own statements, places' : 'Places'} marked as been on <Link className="pm-link" href="/map">the points map</Link> count here too.</p>
        </div>
      </section>

      {target ? (
        <section className="mo-section" aria-labelledby="mt-next-h">
          <h2 id="mt-next-h" className="pm-h2">The next one</h2>
          <div className="pm-panel mo-ask">
            <p>A trip usually costs you about <strong><Amount paise={target} /></strong>. Put away <strong><Amount paise={Math.ceil(target / 6 / 100_00) * 100_00} /></strong> a month and it is paid for in six months.</p>
            {saved ? <Link className="pm-btn pm-btn--quiet pm-btn--sm" href={`/money/worth${example ? '?example=1' : ''}#mo-goals-h`}>It is in your goals</Link> : <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={save}>Make it a goal</button>}
          </div>
        </section>
      ) : null}

      <p className="mo-section mo-note">Trips are found from card payments that name a place. Flights and stays paid in the 90 days before a trip are counted with it. Rent and other monthly payments never are. Correct anything that is wrong and it stays corrected.</p>
    </>
  )
}

