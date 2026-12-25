'use client'

import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { OwnFigures } from '@/lib/money/plan/own-figures'
import { enoughFor, paysOut, TAKE, together, TOGETHER, type TogetherId, type TogetherInput } from '@/lib/money/plan/together'
import { rupees } from '../amount'
import { axisAmount, axisSteps, percent } from '../words'
import { Dial, MONTHLY, MOST_MONTHLY } from './Dial'
import { said } from './said'

const NAMES: Record<TogetherId, string> = { fund: 'Mutual funds', nps: 'NPS', epf: 'EPF', ppf: 'PPF', fd: 'Deposits' }

/** Every place at once, year by year, against the line where it could pay for a month like the visitor's own. */
export function Together({ input, own, example, today }: { input: Omit<TogetherInput, 'years'>; own: OwnFigures | null; example: boolean; today: string }) {
  const [years, setYears] = useState(25)
  const [typed, setTyped] = useState<number | null>(null)
  const [chosen, setChosen] = useState<TogetherId[] | null>(null)
  const [at, setAt] = useState<number | null>(null)
  const has: TogetherId[] = TOGETHER.filter((id) => (id === 'fund' ? own?.invests || own?.funds : own?.typed[id]))
  const on = chosen ?? (has.length ? has : ['fund', 'ppf', 'epf'])
  const month = typed ?? own?.month ?? 60_000_00
  const rows = together({ ...input, years }, on)
  const need = enoughFor(month)
  const reach = rows.findIndex((r) => r.total >= need)
  const steps = axisSteps(Math.max(rows.at(-1)!.total, need, 1), 3)
  const top = steps.at(-1) || 1
  const first = Number(today.slice(0, 4))
  const every = years > 24 ? 5 : years > 12 ? 3 : 2
  const end = rows.at(-1)!
  const seen = at !== null ? rows[at] : null
  const read = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setAt(Math.min(years - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * years))))
  }
  const keys = (e: KeyboardEvent) => {
    const now = at ?? years - 1
    const next = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: years - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    setAt(Math.min(years - 1, Math.max(0, next)))
  }
  const said1 = (r: typeof end) => `${first + r.year}: ${said(r.total)}, enough to pay ${rupees(paysOut(r.total))} a month`
  return (
    <section className="mo-section" aria-labelledby="mk-all-h">
      <h2 id="mk-all-h" className="pm-h2">All of it together, against a month of your life</h2>
      <p className="mo-say mk-all__say" aria-live="polite">
        {seen ? <>{said1(seen)}.</>
          : !on.length ? 'Choose at least one place below.'
          : reach >= 0 ? <>By <strong>{first + reach + 1}</strong> your savings could pay for a month that costs {rupees(month)} today, every month, without your salary.</>
          : <>In {years} years your savings could pay for <strong>{percent(paysOut(end.total) / (month || 1), 0)}</strong> of a month that costs {rupees(month)} today.</>}
      </p>
      <div className="pm-panel mk-all">
        <div className="mk-all__set">
          <Dial kind="money" stops={MONTHLY.slice(1)} most={MOST_MONTHLY} label="A month costs you" value={month} onChange={(n) => { setAt(null); setTyped(n) }} hint={typed === null && own?.month ? `The usual month in ${example ? 'the example’s' : 'your'} statements, everything included.` : undefined} />
          <Dial kind="years" min={5} max={40} step={1} label="Years ahead" value={years} onChange={(n) => { setAt(null); setYears(n) }} />
          <div className="mk-all__on" role="group" aria-label="What to count">
            {[...TOGETHER].reverse().map((id) => (
              <button key={id} type="button" data-plan={id} aria-pressed={on.includes(id)} onClick={() => setChosen(on.includes(id) ? on.filter((x) => x !== id) : [...on, id])}>
                <span>{NAMES[id]}</span><b>{on.includes(id) ? said((seen ?? end).parts[id]) : 'Add'}</b>
              </button>
            ))}
          </div>
        </div>
        <div className="mk-all__pic" data-reading={at !== null ? '' : undefined}>
          <div className="mk-all__plot">
            {steps.slice(1).map((s) => <span key={s} className="mk-all__rule" style={{ bottom: `${(s / top) * 100}%` }} aria-hidden><b>{axisAmount(s)}</b></span>)}
            <div
              className="mk-all__bars" style={{ '--n': years } as CSSProperties} tabIndex={0} role="slider" aria-label="All your savings, year by year" aria-valuemin={1} aria-valuemax={years} aria-valuenow={(at ?? years - 1) + 1} aria-valuetext={said1(seen ?? end)}
              onPointerMove={read} onPointerDown={read} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null) }} onKeyDown={keys} onBlur={() => setAt(null)}
            >
              {rows.map((r, i) => (
                <span key={r.year} data-at={at === i ? '' : undefined} data-enough={r.total >= need ? '' : undefined}>
                  {[...TOGETHER].reverse().map((id) => (r.parts[id] ? <i key={id} data-plan={id} style={{ height: `${(r.parts[id] / top) * 100}%` }} /> : null))}
                </span>
              ))}
            </div>
            <span className="mk-all__need" style={{ bottom: `${(need / top) * 100}%` }} aria-hidden><b>Enough: {said(need)}</b></span>
          </div>
          <div className="mk-growth__names mk-all__names" style={{ '--n': years } as CSSProperties} aria-hidden>
            {rows.map((r, i) => <span key={r.year} data-at={at === i ? '' : undefined}>{at === i || (at === null || Math.abs(at - i) > every / 2) && (years - 1 - i) % every === 0 ? first + r.year : ''}</span>)}
          </div>
        </div>
      </div>
      <p className="mo-note mk-after">In today’s money, with prices rising {percent(input.inflation, 0)} a year, before the tax due when it is taken out. “Enough” means taking out {percent(TAKE)} of it a year, a cautious rule of thumb for savings that have to last. It uses the figures set in each calculator above. EPF and NPS mostly stay locked until you stop work.</p>
    </section>
  )
}
