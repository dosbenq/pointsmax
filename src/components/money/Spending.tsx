'use client'

import { useState } from 'react'
import { monthName } from '@/lib/money/dates'
import type { CategoryTotal, Month, Repeat } from '@/lib/money/model'
import { categoryOf } from '@/lib/money/payees'
import { Amount } from './amount'

const PARTS = [
  { part: 'everyday', name: 'Everyday' },
  { part: 'planned', name: 'Bills, rent and trips' },
] as const

function CategoryRow({ c, most }: { c: CategoryTotal; most: number }) {
  const [open, setOpen] = useState(false)
  const diff = c.usual === null ? 0 : c.spent - c.usual
  const far = c.usual !== null && Math.abs(diff) > Math.max(500_00, c.usual * 0.25)
  return (
    <li>
      <button type="button" className="mo-cat" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="mo-cat__name">{categoryOf(c.id).name}</span>
        <span className="mo-cat__amt"><Amount paise={c.spent} /></span>
        <span className="mo-cat__bar" aria-hidden>
          <i data-part={categoryOf(c.id).group} style={{ width: `${(c.spent / most) * 100}%` }} />
          {c.usual ? <b style={{ left: `${(c.usual / most) * 100}%` }} /> : null}
        </span>
        {far ? <span className="mo-cat__meta"><Amount paise={Math.abs(diff)} /> {diff > 0 ? 'more' : 'less'} than usual</span> : null}
      </button>
      {open ? (
        <ul className="mo-cat__payees">
          {c.payees.slice(0, 8).map((p) => (
            <li key={p.key}><span>{p.name}{p.count > 1 ? <span className="pm-muted"> {p.count} times</span> : null}</span><Amount paise={p.spent} /></li>
          ))}
          {c.payees.length > 8 ? <li className="pm-muted">and {c.payees.length - 8} more places</li> : null}
        </ul>
      ) : null}
    </li>
  )
}

/**
 * One month's spending by category, in the two parts and the two colours of
 * the month's bar. Each part has its own scale, so rent does not flatten
 * everything else. The line on a bar is the usual month.
 */
export function WhereItWent({ month }: { month: Month }) {
  const list = month.categories.filter((c) => c.spent > 0)
  return (
    <section aria-labelledby="mo-where-h" className="mo-where">
      <h2 id="mo-where-h" className="pm-h2">Where it went in {monthName(month.month)}</h2>
      {list.length ? (
        <div className="pm-panel">
          {PARTS.map(({ part, name }) => {
            const own = list.filter((c) => categoryOf(c.id).group === part)
            if (!own.length) return null
            const most = Math.max(...own.flatMap((c) => [c.spent, c.usual ?? 0]))
            return (
              <div key={part} className="mo-cats">
                <h3 className="mo-cats__head"><span>{name}</span><Amount paise={own.reduce((n, c) => n + c.spent, 0)} /></h3>
                <ul>{own.map((c) => <CategoryRow key={c.id} c={c} most={most} />)}</ul>
              </div>
            )
          })}
          {list.some((c) => c.usual) ? <p className="mo-cats__foot"><i aria-hidden /> marks what you usually spend</p> : null}
        </div>
      ) : (
        <p className="pm-panel mo-none">Nothing went out this month.</p>
      )}
    </section>
  )
}

const nth = (n: number): string => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

/** What goes out by itself every month. */
export function EveryMonth({ repeats }: { repeats: Repeat[] }) {
  const total = repeats.reduce((n, r) => n + r.amount, 0)
  return (
    <section aria-labelledby="mo-rep-h" className="mo-repeats">
      <h2 id="mo-rep-h" className="pm-h2">Every month</h2>
      {repeats.length ? (
        <div className="pm-panel">
          <p className="mo-repeats__sum"><Amount paise={total} /> goes out by itself</p>
          <ul className="mo-rows">
            {repeats.map((r) => (
              <li key={r.key}>
                <span className="mo-row__name">{r.name}<span className="mo-row__meta">Around the {nth(Number(r.last.slice(8)))}{r.change > 0 && r.category === 'subscriptions' ? <span className="pm-tag pm-tag--warn">Up <Amount paise={r.change} /></span> : null}</span></span>
                <Amount paise={r.amount} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="pm-panel mo-none">Bills and subscriptions show up here once three months are read.</p>
      )}
    </section>
  )
}
