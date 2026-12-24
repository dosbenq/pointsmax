'use client'

import { useState } from 'react'
import { ASSETS, type AssetId, type mixOverTime, type Portfolio } from '@/lib/money/portfolio'
import { Amount } from './amount'
import { inShort, percent } from './words'

type Targets = Partial<Record<AssetId, number>>

/** How the money is spread, against the spread the visitor chose. A kind is also how the page is narrowed. */
export function Mix({ mix, total, targets, onTargets, asset, onAsset }: { mix: Portfolio['mix']; total: number; targets: Targets; onTargets(t: Targets): void; asset: AssetId | null; onAsset(id: AssetId | null): void }) {
  const [editing, setEditing] = useState(false)
  const sum = Object.values(targets).reduce((n, t) => n + t, 0)
  const has = sum > 0
  const rows = ASSETS.map((a) => mix.find((m) => m.id === a.id) ?? { id: a.id, name: a.name, value: 0, share: 0 }).filter((m) => m.value || targets[m.id] || editing).sort((a, b) => b.value - a.value)
  const scale = Math.max(...rows.map((r) => Math.max(r.share, (targets[r.id] ?? 0) / 100)), 0.01)
  const far = has ? [...rows].map((r) => ({ ...r, off: r.share - (targets[r.id] ?? 0) / 100 })).sort((a, b) => Math.abs(b.off) - Math.abs(a.off))[0] : null
  return (
    <section aria-labelledby="mo-mix-h">
      <h2 id="mo-mix-h" className="pm-h2">Your mix</h2>
      <p className="mo-say">
        {far && Math.abs(far.off) >= 0.03 ? <>{far.name} are furthest from your target: <Amount paise={Math.abs(Math.round(far.off * total))} /> {far.off > 0 ? 'over' : 'under'} it.</> : has ? 'Everything is within 3 points of your target.' : mix[0] ? <>{percent(mix[0].share, 0)} is in {mix[0].name.toLowerCase()}. Tap a kind to see only that.</> : null}
      </p>
      <div className="pm-panel">
        <ul className="mo-mix">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" aria-pressed={asset === r.id} disabled={!r.value} onClick={() => onAsset(asset === r.id ? null : r.id)}>
                <span className="mo-mix__top"><span>{r.name}</span><Amount paise={r.value} /></span>
                <span className="mo-mix__bar" aria-hidden><i style={{ width: `${(r.share / scale) * 100}%` }} />{targets[r.id] ? <b style={{ left: `${(targets[r.id]! / 100 / scale) * 100}%` }} /> : null}</span>
                <span className="mo-mix__meta">{percent(r.share, r.share < 0.1 ? 1 : 0)}{targets[r.id] ? `, target ${targets[r.id]}%` : has ? ', no target' : ''}</span>
              </button>
              {editing ? (
                <label className="mo-mix__set">
                  <span className="pm-sr">Target for {r.name}, percent</span>
                  <input className="pm-input pm-input--num" inputMode="numeric" value={targets[r.id] ?? ''} placeholder="0" onChange={(e) => {
                    const n = Math.min(100, Number(e.target.value.replace(/\D/g, '')))
                    const next = { ...targets }
                    if (n) next[r.id] = n
                    else delete next[r.id]
                    onTargets(next)
                  }} />
                  <span aria-hidden>%</span>
                </label>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mo-acc__note mo-mix__foot">
          <span>{editing ? (sum === 100 ? 'Your targets add up to 100%.' : `Your targets add up to ${sum}%. They should come to 100%.`) : has ? 'The upright line is your target.' : 'Set the mix you want, and see how far off you are.'}</span>
          <button type="button" className="pm-textbtn" onClick={() => setEditing((e) => !e)}>{editing ? 'Done' : has ? 'Change targets' : 'Set targets'}</button>
        </p>
      </div>
    </section>
  )
}

/** One small line for each kind: its share of the total, on one shared scale. */
export function MixOverTime({ points }: { points: ReturnType<typeof mixOverTime> }) {
  if (points.length < 3) return null
  const [first, last] = [points[0], points.at(-1)!]
  const kinds = ASSETS.filter((a) => points.some((p) => p.shares[a.id])).sort((a, b) => (last.shares[b.id] ?? 0) - (last.shares[a.id] ?? 0))
  const top = Math.max(...points.flatMap((p) => Object.values(p.shares)))
  const [t0, t1] = [Date.parse(first.asOf), Date.parse(last.asOf)]
  const drift = [...kinds].map((k) => ({ ...k, by: (last.shares[k.id] ?? 0) - (first.shares[k.id] ?? 0) })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0]
  return (
    <section className="mo-section" aria-labelledby="mo-drift-h">
      <h2 id="mo-drift-h" className="pm-h2">How the mix has moved</h2>
      <p className="mo-say">{Math.abs(drift.by) < 0.02 ? `Your mix is much as it was in ${inShort(first.asOf)}.` : `${drift.name} moved most: from ${percent(first.shares[drift.id] ?? 0, 0)} of the total in ${inShort(first.asOf)} to ${percent(last.shares[drift.id] ?? 0, 0)} now.`}</p>
      <ul className="mo-drift">
        {kinds.map((k) => (
          <li key={k.id} className="pm-panel">
            <span className="mo-drift__name">{k.name}</span>
            <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden><line x1="0" x2="200" y1="59" y2="59" /><polyline points={points.map((p) => `${((Date.parse(p.asOf) - t0) / (t1 - t0)) * 200},${59 - ((p.shares[k.id] ?? 0) / top) * 56}`).join(' ')} /></svg>
            <span className="mo-drift__ends"><span>{percent(first.shares[k.id] ?? 0, 0)}</span><strong>{percent(last.shares[k.id] ?? 0, 0)}</strong></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
