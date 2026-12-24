'use client'

import { useState } from 'react'
import { assetName, type Portfolio, type Position } from '@/lib/money/portfolio'
import { Amount } from './amount'
import { axisAmount, inFull, inShort, monthYear, percent } from './words'
import { ValueChart } from './ValueChart'

/** A bar from a middle line: a gain to the right in jade, a loss to the left in grey. */
function GainBar({ gain, most }: { gain: number; most: number }) {
  const w = (Math.abs(gain) / most) * 50
  return <span className="mo-gain" aria-hidden><i data-down={gain < 0 ? '' : undefined} style={{ width: `${w}%`, [gain < 0 ? 'right' : 'left']: '50%' }} /></span>
}

/** The holdings that did the most, either way. */
export function HelpedAndHurt({ p, onOpen }: { p: Portfolio; onOpen(key: string): void }) {
  const all = [...p.positions, ...p.sold].filter((x) => x.gain !== 0).sort((a, b) => b.gain - a.gain)
  if (!all.length) return null
  const helped = all.filter((x) => x.gain > 0).slice(0, 5)
  const hurt = all.filter((x) => x.gain < 0).slice(-3)
  const most = Math.max(...all.map((x) => Math.abs(x.gain)))
  const share = p.grew > 0 && helped[0] ? helped[0].gain / p.grew : 0
  return (
    <section aria-labelledby="mo-did-h">
      <h2 id="mo-did-h" className="pm-h2">What helped and what hurt</h2>
      <p className="mo-say">{share >= 0.15 ? <>{helped[0].name} made {percent(share, 0)} of all the growth on its own.</> : hurt.length ? <>{hurt.at(-1)!.name} cost you the most.</> : 'Nothing you hold has lost money over this time.'}</p>
      <ul className="pm-panel mo-did">
        {[...helped, ...hurt].map((x) => (
          <li key={x.key}>
            <button type="button" onClick={() => onOpen(x.key)}>
              <span className="mo-did__name">{x.name}{x.value ? null : <em>Sold</em>}</span>
              <GainBar gain={x.gain} most={most} />
              <Amount paise={x.gain} plus />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

type Sort = 'value' | 'gain' | 'rate'
const SORTS: { id: Sort; name: string }[] = [
  { id: 'value', name: 'Largest' },
  { id: 'gain', name: 'Most gained' },
  { id: 'rate', name: 'Best return' },
]

export function AllHoldings({ p, onOpen }: { p: Portfolio; onOpen(key: string): void }) {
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
              <td data-head><button type="button" className="mo-hold__open" onClick={() => onOpen(x.key)}>{x.name}</button><span className="mo-row__meta">{assetName(x.asset)}{x.plan === 'regular' ? <span className="pm-tag">Regular plan</span> : null}</span></td>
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

/** One holding, with its own line. It opens in place: what someone holds never goes in an address. */
export function HoldingPage({ x, onBack }: { x: Position; onBack(): void }) {
  const [mode, setMode] = useState<'value' | 'price'>('value')
  const [at, setAt] = useState<number | null>(null)
  const byPrice = mode === 'price'
  const points = x.points.filter((p) => p.units > 0)
  const bought = x.points.filter((p, i) => p.added && (i > 0 || !x.start)).reverse()
  const [low, high] = [points.reduce((a, b) => (b.price < a.price ? b : a)), points.reduce((a, b) => (b.price > a.price ? b : a))]
  const units = x.units.toLocaleString('en-IN', { maximumFractionDigits: 3 })
  return (
    <div className="mo-one">
      <button type="button" className="pm-textbtn mo-one__back" onClick={onBack}>Back to your portfolio</button>
      <p className="pm-eyebrow">{assetName(x.asset)}{x.plan ? `, ${x.plan} plan` : ''}</p>
      <h1 className="pm-h1" tabIndex={-1}>{x.name}</h1>
      <p className="pm-lead">
        {x.value ? <>Worth <Amount paise={x.value} />. It has {x.gain >= 0 ? 'gained' : 'lost'} <Amount paise={Math.abs(x.gain)} /> since {inFull(x.since)}.</> : <>You sold this. It {x.gain >= 0 ? 'gained' : 'lost'} <Amount paise={Math.abs(x.gain)} /> while you held it.</>}
      </p>
      <dl className="pm-panel mo-stats">
        <div><dt>Units</dt><dd className="pm-num">{units}</dd><dd className="mo-stats__note">at <Amount paise={points.at(-1)!.price} exact /> each</dd></div>
        <div><dt>Return a year</dt><dd className="pm-num">{x.rate === null ? 'Too soon' : percent(x.rate)}</dd><dd className="mo-stats__note">{x.rate === null ? 'under a year of statements' : 'allows for when money went in'}</dd></div>
        <div><dt>Share of the total</dt><dd className="pm-num">{percent(x.share)}</dd><dd className="mo-stats__note">of everything shown</dd></div>
        <div><dt>Highest month end</dt><dd><Amount paise={high.price} exact /></dd><dd className="mo-stats__note">{inShort(high.asOf)}, lowest <Amount paise={low.price} exact /></dd></div>
      </dl>
      {points.length > 1 ? (
        <section className="mo-section">
          <div className="mo-pick-row">
            <h2 className="pm-h2">{byPrice ? 'Its price' : 'Its worth, and what you put in'}</h2>
            <div className="pm-chips" role="group" aria-label="Show"><button type="button" className="pm-chip" aria-pressed={!byPrice} onClick={() => setMode('value')}>Worth</button><button type="button" className="pm-chip" aria-pressed={byPrice} onClick={() => setMode('price')}>Price</button></div>
          </div>
          <div className="pm-panel">
            <ValueChart
              points={points.map((p) => ({ asOf: p.asOf, value: byPrice ? p.price : p.value, put: byPrice ? 0 : p.put, gap: false }))}
              chosen={at}
              onChoose={setAt}
              label={`${x.name}, by month`}
              names={byPrice ? undefined : ['Worth', 'Put in']}
              format={(n) => (byPrice ? `${(n / 100).toLocaleString('en-IN')}` : axisAmount(n))}
              read={(i) => <p><strong>{inFull(points[i].asOf)}</strong> {byPrice ? <Amount paise={points[i].price} exact /> : <><Amount paise={points[i].value} />, with <Amount paise={points[i].put} /> put in</>}</p>}
            />
          </div>
        </section>
      ) : null}
      <section className="mo-section">
        <h2 className="pm-h2">What went in and out</h2>
        <ul className="pm-panel mo-lines mo-lines--panel">
          {bought.map((p) => <li key={p.asOf}><span>{monthYear(p.asOf)}</span><span><Amount paise={p.added} plus /></span></li>)}
          {x.start ? <li><span>Already held on {inFull(x.since)}</span><Amount paise={x.start} /></li> : null}
        </ul>
        <p className="mo-note">Worked out from the change in units between statements, at the price on the later one.</p>
      </section>
    </div>
  )
}
