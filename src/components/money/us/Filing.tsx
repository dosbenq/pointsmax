'use client'

import { FILINGS, type Filing as FilingId } from '@/lib/money/us/rules'

/** How the visitor files their taxes. */
export function Filing({ value, onChange }: { value: FilingId; onChange(v: FilingId): void }) {
  return (
    <div className="mk-slab" role="group" aria-label="How you file">
      <span>How you file</span>
      <div className="pm-chips">{FILINGS.map((f) => <button key={f.id} type="button" className="pm-chip" aria-pressed={f.id === value} onClick={() => onChange(f.id)}>{f.name}</button>)}</div>
    </div>
  )
}
