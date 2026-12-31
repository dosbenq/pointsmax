'use client'

import { useState } from 'react'
import { monthShort } from '@/lib/money/dates'
import type { Row } from '@/lib/money/model'
import type { OwnTrip, Trip } from '@/lib/money/trips'
import { Amount } from '../amount'
import { CategoryIcon } from '../look'
import { TripForm } from './TripForm'
import { count, span } from './words'

const FIRST = 6

function Paid({ title, rows, spent, onOut }: { title: string; rows: Row[]; spent: number; onOut(r: Row): void }) {
  const [all, setAll] = useState(false)
  if (!rows.length) return null
  const biggest = [...rows].sort((a, b) => a.amount - b.amount)
  return (
    <div className="mt-paid">
      <h4 className="mo-cats__head"><span>{title}</span><Amount paise={spent} /></h4>
      <ul>
        {(all ? biggest : biggest.slice(0, FIRST)).map((r) => (
          <li key={r.id}>
            <CategoryIcon id={r.category} small />
            <span className="mt-paid__name">{r.payee.name}<span className="pm-muted"> {Number(r.date.slice(8))} {monthShort(r.date)}</span></span>
            <Amount paise={-r.amount} />
            <button type="button" className="mt-out" aria-label={`Leave out ${r.payee.name}, ${Number(r.date.slice(8))} ${monthShort(r.date)}`} title="Not part of this trip" onClick={() => onOut(r)}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
          </li>
        ))}
      </ul>
      {rows.length > FIRST ? <button type="button" className="pm-textbtn mt-paid__more" onClick={() => setAll((a) => !a)}>{all ? 'Show the biggest only' : `Show all ${rows.length}`}</button> : null}
    </div>
  )
}

export interface TripListProps {
  trips: Trip[]
  today: string
  open: string | null
  onOpen(id: string | null): void
  onSave(trip: Trip, next: Omit<OwnTrip, 'id'>): void
  onRemove(trip: Trip): void
  onOut(r: Row): void
}

/** Every trip and what it cost: what was booked ahead, and what was paid there. */
export function TripList({ trips, today, open, onOpen, onSave, onRemove, onOut }: TripListProps) {
  const [editing, setEditing] = useState<string | null>(null)
  const most = Math.max(...trips.map((t) => t.spent), 1)
  return (
    <ul className="pm-panel mt-trips">
      {trips.map((t) => {
        const isOpen = t.id === open
        return (
          <li key={t.id} id={`trip-${t.id}`} data-open={isOpen ? '' : undefined}>
            <button type="button" className="mt-trip" aria-expanded={isOpen} onClick={() => { onOpen(isOpen ? null : t.id); setEditing(null) }}>
              <CategoryIcon id="travel" />
              <span className="mo-cat__name">{t.name}</span>
              <span className="mo-cat__amt">{t.read ? <Amount paise={t.spent} /> : <span className="mt-trip__none">No statement</span>}</span>
              <span className="mt-trip__when">{span(t.from, t.to)}, {count(t.days, 'day')}</span>
              {t.read ? <span className="mt-trip__bar" aria-hidden><i data-part="planned" style={{ width: `${(t.bookedSpent / most) * 100}%` }} /><i data-part="everyday" style={{ width: `${(t.thereSpent / most) * 100}%` }} /></span> : null}
            </button>
            {isOpen ? (
              <div className="mt-more">
                {editing === t.id ? (
                  <TripForm trip={t} today={today} onCancel={() => setEditing(null)} onSave={(next) => { setEditing(null); onSave(t, next) }} />
                ) : (
                  <>
                    {!t.read ? <p className="mt-more__say">Add the bank statement for these days to see what the trip cost.</p> : t.spent === 0 ? <p className="mt-more__say">Nothing was paid from the accounts read here on these days.</p> : <p className="mt-more__say">{t.bookedSpent ? <><Amount paise={t.bookedSpent} /> before you left, and </> : null}<Amount paise={Math.round(t.thereSpent / t.days)} /> a day while you were there.</p>}
                    {t.booked.length || t.there.length ? (
                      <div className="mt-more__paid">
                        <Paid title="Booked before" rows={t.booked} spent={t.bookedSpent} onOut={onOut} />
                        <Paid title="Paid on the trip" rows={t.there} spent={t.thereSpent} onOut={onOut} />
                      </div>
                    ) : null}
                    <div className="mt-more__acts">
                      <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setEditing(t.id)}>Change place or days</button>
                      <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onRemove(t)}>{t.by === 'you' ? 'Remove' : 'This was not a trip'}</button>
                    </div>
                  </>
                )}
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
