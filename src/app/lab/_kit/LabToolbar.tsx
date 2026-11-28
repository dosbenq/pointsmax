'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { SCENARIOS } from './scenarios'

const VIEWS = ['empty', 'loading', 'results', 'error'] as const
const SEATS = ['not_checked', 'checking', 'found_you', 'found_shared', 'none_found', 'failed'] as const

/** Neutral floating panel for switching preview states. Not part of any design. */
export function LabToolbar() {
  const pathname = usePathname()
  const params = useSearchParams()
  const [open, setOpen] = useState(false)

  const href = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString())
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key)
      else next.set(key, value)
    }
    const query = next.toString()
    return query ? `${pathname}?${query}` : pathname
  }
  const current = (key: string, fallback: string) => params.get(key) ?? fallback
  const chip = (active: boolean) =>
    `rounded px-1.5 py-0.5 ${active ? 'bg-black text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'}`

  return (
    <div className="fixed bottom-3 left-3 z-[1000] font-sans text-[11px] leading-tight text-neutral-900" data-lab-toolbar>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-full bg-black px-3 py-1.5 font-medium text-white shadow-lg"
        aria-expanded={open}
      >
        Preview states
      </button>
      {open && (
        <div className="mt-2 w-72 space-y-2 rounded-lg border border-neutral-200 bg-white p-3 shadow-xl">
          <Row label="Wallet">
            {Object.values(SCENARIOS).map((s) => (
              <Link key={s.id} className={chip(current('scenario', 'many') === s.id)} href={href({ scenario: s.id })} title={s.label}>{s.id}</Link>
            ))}
          </Row>
          <Row label="View">
            {VIEWS.map((v) => <Link key={v} className={chip(current('view', 'empty') === v)} href={href({ view: v })}>{v}</Link>)}
          </Row>
          <Row label="Seats (1st card)">
            {SEATS.map((s) => <Link key={s} className={chip(current('seat', 'not_checked') === s)} href={href({ seat: s, view: 'results' })}>{s}</Link>)}
          </Row>
          <Row label="Bonus (1st card)">
            <Link className={chip(params.get('bonus') === '1')} href={href({ bonus: '1', view: 'results' })}>on</Link>
            <Link className={chip(params.get('bonus') !== '1')} href={href({ bonus: null })}>off</Link>
          </Row>
          <p className="text-neutral-500">Seat values and the bonus are examples. Results are real.</p>
        </div>
      )}
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 font-medium text-neutral-500">{label}</p>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  )
}
