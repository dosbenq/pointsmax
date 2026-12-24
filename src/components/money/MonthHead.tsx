'use client'

import { monthName, monthShort } from '@/lib/money/dates'
import type { Month } from '@/lib/money/model'
import { Amount } from './amount'
import { percent } from './words'

const PARTS = [
  { key: 'planned', name: 'Bills, rent and trips' },
  { key: 'everyday', name: 'Everyday' },
  { key: 'invested', name: 'Invested' },
  { key: 'left', name: 'Left over' },
] as const

/** Where a month's money went, as one bar: ink went out, jade was kept. */
function MonthBar({ m }: { m: Month }) {
  const value = { planned: Math.max(0, m.planned), everyday: Math.max(0, m.everyday), invested: Math.max(0, m.invested), left: Math.max(0, m.in - m.out - m.invested) }
  const total = value.planned + value.everyday + value.invested + value.left
  const over = m.out + m.invested - m.in
  return (
    <div className="mo-bar">
      <div className="mo-bar__track" aria-hidden>
        {PARTS.map((p) => (value[p.key] > 0 ? <span key={p.key} data-part={p.key} style={{ flexGrow: Math.max(value[p.key] / total, 0.004) }} /> : null))}
      </div>
      <dl className="mo-bar__key">
        {PARTS.map((p) => (
          <div key={p.key}>
            <dt><i data-part={p.key} aria-hidden />{p.name}</dt>
            <dd><Amount paise={value[p.key]} /></dd>
          </div>
        ))}
      </dl>
      {over > 0 && m.in > 0 ? <p className="mo-bar__over">Together that is <Amount paise={over} /> more than came in this month.</p> : null}
    </div>
  )
}

/** The year as twelve columns of what went out. It is also how a month is chosen. */
function MonthPicker({ months, chosen, onChoose }: { months: Month[]; chosen: string; onChoose(m: string): void }) {
  const most = Math.max(...months.map((m) => m.out), 1)
  return (
    <div className="mo-months" role="group" aria-label="Choose a month">
      {months.map((m) => (
        <button key={m.month} type="button" className="mo-month" aria-pressed={m.month === chosen} aria-label={`${monthName(m.month)} ${m.month.slice(0, 4)}`} onClick={() => onChoose(m.month)}>
          <span className="mo-month__col" aria-hidden><i style={{ height: `${Math.max(4, (Math.max(0, m.out) / most) * 100)}%` }} /></span>
          <span className="mo-month__name" aria-hidden>{monthShort(m.month)[0]}<span>{monthShort(m.month).slice(1)}</span></span>
        </button>
      ))}
    </div>
  )
}

/** The page's one headline: what this month came to. */
export function MonthHead({ months, chosen, partial, onChoose, actions, about, salary }: { months: Month[]; chosen: string; partial: boolean; onChoose(m: string): void; actions: React.ReactNode; /** What the page is about: money kept, or money spent. */ about: 'kept' | 'spent'; /** A salary came in this month. */ salary: boolean }) {
  const at = months.findIndex((m) => m.month === chosen)
  const m = months[at]
  const shown = months.slice(-12)
  const name = monthName(m.month)
  const left = m.in - m.out - m.invested
  // Only when it came out of this month's money: savings moved into funds are not this month's doing.
  const working = m.invested > 0 && left >= 0
  return (
    <section className="mo-head" aria-labelledby="mo-h">
      <div className="mo-head__top">
        <div className="mo-head__text">
          <p className="pm-eyebrow">{name} {m.month.slice(0, 4)}{partial ? ', so far' : ''}</p>
          <h1 id="mo-h" className="pm-display" aria-live="polite">
            {about === 'spent' ? <>You spent <span key={m.month} className="pm-settle"><Amount paise={m.out} /></span></> : working ? <>You put <span key={m.month} className="pm-settle"><Amount paise={m.invested} /></span> {salary ? 'of your salary ' : ''}to work</> : m.kept >= 0 ? <>You kept <span key={m.month} className="pm-settle"><Amount paise={m.kept} /></span></> : <>You spent <span key={m.month} className="pm-settle"><Amount paise={-m.kept} /></span> more than came in</>}
          </h1>
          {about === 'spent' ? <p className="pm-lead"><Amount paise={m.planned} /> on bills, rent and trips, and <Amount paise={m.everyday} /> on everyday things.</p> : working ? <p className="pm-lead">That is {percent(m.invested / m.in, 0)} of what came in. Another <Amount paise={left} /> stayed in your bank.</p> : <p className="pm-lead"><Amount paise={m.in} /> came in and <Amount paise={m.out} /> went out.{m.invested > 0 && m.kept > 0 ? <> You invested <Amount paise={m.invested} />.</> : null}</p>}
        </div>
        <div className="mo-head__actions">{actions}</div>
      </div>
      <div className="pm-panel mo-head__panel">
        <MonthBar m={m} />
        {shown.length > 1 ? (
          <div className="mo-head__months">
            <p className="mo-head__label">What went out, by month</p>
            <MonthPicker months={shown} chosen={chosen} onChoose={onChoose} />
          </div>
        ) : null}
      </div>
    </section>
  )
}
