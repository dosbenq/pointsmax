'use client'

import { useDeferredValue, useMemo, useState } from 'react'
import { monthName } from '@/lib/money/dates'
import type { Money, Row } from '@/lib/money/model'
import { CATEGORIES, categoryOf, type CategoryId } from '@/lib/money/payees'
import { Amount } from './amount'
import { CategoryIcon } from './look'
import { useWords } from './region'

const PAGE = 10
type Way = 'all' | 'out' | 'in'
const WAYS: { id: Way; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'out', label: 'Went out' }, { id: 'in', label: 'Came in' }]
const OUT = CATEGORIES.filter((c) => c.group !== 'in')
const IN = CATEGORIES.filter((c) => c.group === 'in' || c.id === 'moved' || c.id === 'invested')

function CategoryPick({ row, onPick }: { row: Row; onPick(id: CategoryId): void }) {
  const write = useWords()
  const list = row.amount < 0 ? OUT : IN
  // A refund keeps the category of what it refunds, which the list for money in does not have.
  const options = list.some((c) => c.id === row.category) ? list : [categoryOf(row.category), ...list]
  return (
    <select className="mo-pick" aria-label={`What ${row.payee.name} is`} value={row.category} onChange={(e) => onPick(e.target.value as CategoryId)}>
      {options.map((c) => <option key={c.id} value={c.id}>{write.category(c.id)}</option>)}
    </select>
  )
}

/** Every payment of the chosen month; a search looks through all of them. */
export function Payments({ money, month, onCategory }: { money: Money; month: string; onCategory(row: Row, id: CategoryId): void }) {
  const write = useWords()
  const [text, setText] = useState('')
  const [way, setWay] = useState<Way>('all')
  const [more, setMore] = useState({ of: '', pages: 1 })
  const query = useDeferredValue(text.trim().toLowerCase())
  const list = useMemo(() => {
    const words = query.split(/\s+/).filter(Boolean)
    return money.rows
      .filter((r) => (words.length ? true : r.date.startsWith(month)) && (way === 'all' || (way === 'out') === r.amount < 0))
      .filter((r) => {
        if (!words.length) return true
        const about = `${r.payee.name} ${r.text} ${write.category(r.category)}`.toLowerCase()
        return words.every((w) => about.includes(w))
      })
      .reverse()
  }, [money, month, query, way, write])
  // A new list starts from its top.
  const of = `${month}/${query}/${way}`
  const pages = more.of === of ? more.pages : 1
  const shown = list.slice(0, pages * PAGE)
  const total = list.reduce((n, r) => n + r.amount, 0)
  return (
    <section className="mo-section" aria-labelledby="mo-pay-h">
      <div className="mo-pay__head">
        <h2 id="mo-pay-h" className="pm-h2">{query ? 'Payments found' : `Payments in ${monthName(month)}`}</h2>
        <p className="mo-pay__count" role="status">{list.length} {list.length === 1 ? 'payment' : 'payments'}{query && list.length ? <>, <Amount paise={Math.abs(total)} /> {total < 0 ? 'out' : 'in'}</> : null}</p>
      </div>
      <div className="mo-pay__bar">
        <input type="search" className="pm-input" aria-label="Search all payments" placeholder="Search the whole year" value={text} onChange={(e) => setText(e.target.value)} />
        <div className="pm-chips" role="group" aria-label="Which payments">
          {WAYS.map((w) => <button key={w.id} type="button" className="pm-chip" aria-pressed={way === w.id} onClick={() => setWay(w.id)}>{w.label}</button>)}
        </div>
      </div>
      {shown.length ? (
        <table className="pm-table mo-table">
          <thead><tr><th scope="col">Day</th><th scope="col">Payment</th><th scope="col">What it is</th><th scope="col" className="pm-table__num">Amount</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td data-label="Day"><span title={write.dayName(r.date)}>{write.dayShort(r.date)}</span></td>
                <td data-head><span className="mo-table__who">{r.payee.name}</span><span className="pm-table__sub mo-table__text">{r.text}</span></td>
                <td data-label="What"><span className="mo-table__pick"><CategoryIcon id={r.category} small /><CategoryPick row={r} onPick={(id) => onCategory(r, id)} /></span></td>
                <td className="pm-table__num" data-in={r.amount > 0 ? '' : undefined}><Amount paise={r.amount} exact plus /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="pm-panel mo-none">{query ? `Nothing matches “${text.trim()}”. Try the shop’s name as your bank writes it.` : 'No payments here.'}</p>
      )}
      {list.length > shown.length ? <button type="button" className="pm-btn pm-btn--quiet mo-pay__more" onClick={() => setMore({ of, pages: pages + 1 })}>Show more</button> : null}
    </section>
  )
}
