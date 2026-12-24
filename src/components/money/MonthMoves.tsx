'use client'

import { monthName } from '@/lib/money/dates'
import type { Portfolio } from '@/lib/money/portfolio'
import { Amount } from './amount'
import { inFull, inShort, monthYear, percent } from './words'

/** What the market did each month: up in jade, down in grey, and a tap to open the month below. */
export function MonthMoves({ p, chosen, onChoose }: { p: Portfolio; chosen: number; onChoose(i: number): void }) {
  const list = p.points.slice(1)
  if (!list.length) return null
  const most = Math.max(...list.map((m) => Math.abs(m.grew)), 1)
  const point = p.points[Math.max(1, chosen)]
  const before = p.points[Math.max(1, chosen) - 1]
  const up = list.filter((m) => m.grew >= 0).length
  const best = list.reduce((a, b) => (b.rate > a.rate ? b : a))
  const worst = list.reduce((a, b) => (b.rate < a.rate ? b : a))
  const moved = [...point.moves].filter((m) => m.grew || m.added).sort((a, b) => Math.abs(b.grew) - Math.abs(a.grew))
  const bought = moved.filter((m) => m.added > 0)
  const long = point.missing.length > 0
  return (
    <section className="mo-section" aria-labelledby="mo-moves-h">
      <h2 id="mo-moves-h" className="pm-h2">Month by month</h2>
      <p className="mo-say">The market lifted your holdings in {up} of {list.length} months. The best was {monthYear(best.asOf)}, up {percent(best.rate)}{worst.rate < 0 ? <>, and the worst was {monthYear(worst.asOf)}, down {percent(-worst.rate)}</> : null}.</p>
      <div className="pm-panel">
        <div className="mo-moves" role="group" aria-label="Choose a month" style={{ '--n': list.length } as React.CSSProperties}>
          {list.map((m, i) => (
            <button key={m.asOf} type="button" aria-pressed={i + 1 === Math.max(1, chosen)} aria-label={`${monthYear(m.asOf)}, ${m.grew >= 0 ? 'up' : 'down'} ${percent(Math.abs(m.rate))}`} title={`${inShort(m.asOf)}: ${percent(m.rate)}`} onClick={() => onChoose(i + 1)}>
              <span className="mo-moves__up"><i style={{ height: m.grew > 0 ? `${(m.grew / most) * 100}%` : 0 }} /></span>
              <span className="mo-moves__down"><i style={{ height: m.grew < 0 ? `${(-m.grew / most) * 100}%` : 0 }} /></span>
            </button>
          ))}
        </div>
        <p className="mo-chart__ends" aria-hidden><span>{inShort(list[0].asOf)}</span><span>{inShort(list.at(-1)!.asOf)}</span></p>
        <div className="mo-steps-row">
          <dl>
            <div><dt>{inFull(before.asOf)}</dt><dd><Amount paise={before.total} /></dd></div>
            <div><dt>{point.added < 0 ? 'You took out' : 'You added'}</dt><dd data-sign={point.added < 0 ? '−' : '+'}><Amount paise={Math.abs(point.added)} /></dd></div>
            <div><dt>{point.grew < 0 ? 'The market took' : 'The market added'}</dt><dd data-sign={point.grew < 0 ? '−' : '+'}><Amount paise={Math.abs(point.grew)} /></dd></div>
            <div><dt>{inFull(point.asOf)}</dt><dd data-sign="="><Amount paise={point.total} /></dd></div>
          </dl>
          {long ? <p className="mo-note">There is no statement for {point.missing.map((m) => monthYear(m)).join(' or ')}, so this covers {point.missing.length + 1} months.</p> : null}
        </div>
        <div className="mo-month2">
          <div>
            <h3>What moved most in {monthName(point.asOf)}</h3>
            <ul className="mo-lines">{moved.filter((m) => m.grew).slice(0, 5).map((m) => <li key={m.key}><span>{m.name}{m.split ? <em> split its shares</em> : null}</span><Amount paise={m.grew} plus /></li>)}</ul>
          </div>
          <div>
            <h3>What you bought</h3>
            {bought.length ? <ul className="mo-lines">{bought.sort((a, b) => b.added - a.added).slice(0, 6).map((m) => <li key={m.key}><span>{m.name}</span><Amount paise={m.added} /></li>)}</ul> : <p className="mo-note">Nothing new that month.</p>}
          </div>
        </div>
      </div>
    </section>
  )
}
