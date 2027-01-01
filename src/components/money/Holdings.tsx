'use client'

import { useState } from 'react'
import { type Portfolio } from '@/lib/money/portfolio'
import { Amount } from './amount'
import { percent } from './words'
import { useWords } from './region'

type Sort = 'value' | 'gain' | 'rate'
const SORTS: { id: Sort; name: string }[] = [
  { id: 'value', name: 'Largest' },
  { id: 'gain', name: 'Most gained' },
  { id: 'rate', name: 'Best return' },
]

export function AllHoldings({ p, onOpen }: { p: Portfolio; onOpen(key: string): void }) {
  const write = useWords()
  const [sort, setSort] = useState<Sort>('value')
  const [sold, setSold] = useState(false)
  const list = [...(sold ? p.sold : p.positions)].sort((a, b) => (sort === 'rate' ? (b.rate ?? -9) - (a.rate ?? -9) : b[sort] - a[sort]))
  const five = p.positions.slice(0, 5).reduce((n, x) => n + x.share, 0)
  const regular = p.positions.filter((x) => x.plan === 'regular')
  return (
    <section className="mo-section" aria-labelledby="mo-all-h">
      <h2 id="mo-all-h" className="pm-h2">Everything you hold</h2>
      <p className="mo-say">
        {p.positions.length} {p.positions.length === 1 ? 'holding' : 'holdings'}.{p.positions.length > 5 ? <> The five largest are {percent(five, 0)} of the total.</> : null}
        {regular.length ? <> <Amount paise={regular.reduce((n, x) => n + x.value, 0)} /> is in {regular.length === 1 ? 'a regular plan' : `${regular.length} regular plans`}, which pay a distributor out of your money each year.</> : null}
      </p>
      <div className="mo-pick-row">
        <div className="pm-chips" role="group" aria-label="Sort by">{SORTS.map((s) => <button key={s.id} type="button" className="pm-chip" aria-pressed={sort === s.id} onClick={() => setSort(s.id)}>{s.name}</button>)}</div>
        {p.sold.length ? <button type="button" className="pm-textbtn" onClick={() => setSold((x) => !x)}>{sold ? 'Show what you hold' : `Show ${p.sold.length} sold`}</button> : null}
      </div>
      <table className="pm-table mo-hold">
        <thead><tr><th scope="col">Holding</th><th scope="col" className="pm-table__num">Worth</th><th scope="col" className="pm-table__num">Share</th><th scope="col" className="pm-table__num">Gain</th><th scope="col" className="pm-table__num">Return a year</th></tr></thead>
        <tbody>
          {list.map((x) => (
            <tr key={x.key}>
              <td data-head><button type="button" className="mo-hold__open" onClick={() => onOpen(x.key)}>{x.name}</button><span className="mo-row__meta">{write.asset(x.asset)}{x.plan === 'regular' ? <span className="pm-tag">Regular plan</span> : null}</span></td>
              <td className="pm-table__num" data-label="Worth"><Amount paise={x.value} /></td>
              <td className="pm-table__num" data-label="Share">{percent(x.share)}</td>
              <td className="pm-table__num" data-label="Gain"><Amount paise={x.gain} plus /></td>
              <td className="pm-table__num" data-label="Return a year">{x.rate === null ? <span className="pm-muted">Under a year</span> : percent(x.rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function YearTable({ p }: { p: Portfolio }) {
  const write = useWords()
  if (!p.years.length) return null
  return (
    <section className="mo-section" aria-labelledby="mo-year-t">
      <h2 id="mo-year-t" className="pm-h2">Each year</h2>
      <table className="pm-table mo-hold">
        <thead><tr><th scope="col">Year</th><th scope="col" className="pm-table__num">You added</th><th scope="col" className="pm-table__num">The market</th><th scope="col" className="pm-table__num">Growth</th><th scope="col" className="pm-table__num">Year end</th></tr></thead>
        <tbody>
          {[...p.years].reverse().map((y) => (
            <tr key={y.year}>
              <td data-head>{y.year}{y.to.slice(5, 7) !== '12' ? <span className="mo-row__meta">to {write.inFull(y.to)}</span> : y.from.slice(0, 4) === y.year ? <span className="mo-row__meta">from {write.inFull(y.from)}</span> : null}</td>
              <td className="pm-table__num" data-label="You added"><Amount paise={y.added} /></td>
              <td className="pm-table__num" data-label="The market"><Amount paise={y.grew} plus /></td>
              <td className="pm-table__num" data-label="Growth">{percent(y.rate)}</td>
              <td className="pm-table__num" data-label="Year end"><Amount paise={y.end} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
