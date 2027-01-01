'use client'

import { useState } from 'react'
import { monthName } from '@/lib/money/dates'
import type { CategoryTotal, Money, Month, Repeat } from '@/lib/money/model'
import { categoryOf } from '@/lib/money/payees'
import { Amount } from './amount'
import { categoryColour, CategoryIcon } from './look'
import { useRegion, useWords } from './region'

const PARTS = [
  { part: 'everyday', name: 'Everyday' },
  { part: 'planned', name: 'Bills, rent and trips' },
] as const

function CategoryRow({ c, most }: { c: CategoryTotal; most: number }) {
  const { size } = useRegion()
  const write = useWords()
  const [open, setOpen] = useState(false)
  const diff = c.usual === null ? 0 : c.spent - c.usual
  const far = c.usual !== null && Math.abs(diff) > Math.max(size(500_00), c.usual * 0.25)
  return (
    <li>
      <button type="button" className="mo-cat" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <CategoryIcon id={c.id} />
        <span className="mo-cat__name">{write.category(c.id)}</span>
        <span className="mo-cat__amt"><Amount paise={c.spent} /></span>
        <span className="mo-cat__bar" aria-hidden>
          <i style={{ width: `${(c.spent / most) * 100}%`, background: categoryColour(c.id) }} />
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
          {list.some((c) => c.usual) ? <p className="mo-cats__foot"><i aria-hidden /> Your usual month</p> : null}
        </div>
      ) : (
        <p className="pm-panel mo-none">Nothing went out this month.</p>
      )}
    </section>
  )
}

/** Three figures on the dark block: the biggest thing, an average day, and what leaves by itself. */
export function SpentAtAGlance({ month, money }: { month: Month; money: Money }) {
  const write = useWords()
  const top = month.categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent)[0]
  // Only the days a statement covers, as the first one may start in the middle of a month, and those since then up to the last payment added.
  const lastRow = money.rows.filter((r) => r.date.startsWith(month.month)).at(-1)?.date ?? ''
  const readTo = money.days.at(-1) ?? ''
  const days = Math.max(1, Array.from({ length: 31 }, (_, i) => `${month.month}-${String(i + 1).padStart(2, '0')}`).filter((d) => money.covered(d) || (d > readTo && d <= lastRow)).length)
  const all = month.categories.reduce((n, c) => n + Math.max(0, c.spent), 0)
  const fixed = money.repeats.reduce((n, r) => n + r.amount, 0)
  return (
    <dl className="mo-glance">
      {top ? <div><dt className="mo-glance__name">The biggest part</dt><dd><strong><Amount paise={top.spent} /></strong><span className="mo-glance__note">{write.category(top.id)}, {Math.round((top.spent / (all || 1)) * 100)}% of it</span></dd></div> : null}
      <div><dt className="mo-glance__name">An average day</dt><dd><strong><Amount paise={Math.round(month.everyday / days / 100) * 100} /></strong><span className="mo-glance__note">on everyday things</span></dd></div>
      {fixed ? <div><dt className="mo-glance__name">Goes out by itself</dt><dd><strong><Amount paise={fixed} /></strong><span className="mo-glance__note">a month, investments included</span></dd></div> : null}
    </dl>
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
          <p className="mo-repeats__sum"><Amount paise={total} /> goes out by itself, investments included</p>
          <ul className="mo-rows">
            {repeats.map((r) => (
              <li key={r.key}>
                <CategoryIcon id={r.category} />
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
