'use client'

import { useId, useState } from 'react'
import { PLACE_NAMES, stopsIn, type OwnTrip } from '@/lib/money/trips'
import { countryById } from '@/lib/geo/world'

/** Where and when. The payments of those days come along by themselves. */
export function TripForm({ trip, today, onSave, onCancel }: { trip: { name: string; from: string; to: string } | null; today: string; onSave(t: Omit<OwnTrip, 'id'>): void; onCancel(): void }) {
  const id = useId()
  const [name, setName] = useState(trip?.name ?? '')
  const [from, setFrom] = useState(trip?.from ?? '')
  const [to, setTo] = useState(trip?.to ?? '')
  const [tried, setTried] = useState(false)
  const stops = stopsIn(name)
  const problem = !name.trim() ? 'Say where you went.' : !from || !to ? 'Choose the first and the last day.' : to < from ? 'The last day is before the first.' : from > today ? 'This trip has not begun yet.' : null
  return (
    <form
      className="pm-panel mo-form mt-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (problem) setTried(true)
        // "Osaka, Japan" is kept as Osaka.
        else onSave({ name: stops.length === 1 ? stops[0].name : name.trim().slice(0, 80), from, to })
      }}
    >
      <div className="mt-form__row">
        <div className="mo-field">
          <label className="pm-fieldlabel" htmlFor={`${id}w`}>Where</label>
          <input id={`${id}w`} className="pm-input" list={`${id}l`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Goa, or Paris and Zurich" autoComplete="off" autoFocus aria-describedby={`${id}k`} />
          <datalist id={`${id}l`}>{PLACE_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
        </div>
        <div className="mo-field">
          <label className="pm-fieldlabel" htmlFor={`${id}f`}>First day</label>
          <input id={`${id}f`} className="pm-input" type="date" max={today} value={from} onChange={(e) => { setFrom(e.target.value); if (!to) setTo(e.target.value) }} />
        </div>
        <div className="mo-field">
          <label className="pm-fieldlabel" htmlFor={`${id}t`}>Last day</label>
          <input id={`${id}t`} className="pm-input" type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      <p id={`${id}k`} className="mo-form__note">{name.trim().length > 2 ? (stops.length ? `On your map: ${stops.map((s) => (countryById.get(s.isoN)?.name === s.name ? s.name : `${s.name}, ${countryById.get(s.isoN)?.name}`)).join('; ')}.` : 'We do not know this place, so it stays off the map. Add its country after a comma to colour it in.') : 'Everyday payments on these days, UPI too, are added up for you, with the flights and stays booked before.'}</p>
      {tried && problem ? <p className="mt-form__problem" role="alert">{problem}</p> : null}
      <div className="mo-form__acts">
        <button type="submit" className="pm-btn pm-btn--sm">Save the trip</button>
        <button type="button" className="pm-textbtn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
