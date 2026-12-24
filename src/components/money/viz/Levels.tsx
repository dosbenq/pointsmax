'use client'

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ASSETS, type AssetId, type Portfolio } from '@/lib/money/portfolio'
import { Amount } from '../amount'
import { percent } from '../words'
import { clamp, kindColour, useSeen, useSize } from './kit'

type Targets = Partial<Record<AssetId, number>>

/** Each kind of holding as a level, with a line to drag to where it ought to be. */
export function Levels({ mix, total, targets, onTargets }: { mix: Portfolio['mix']; total: number; targets: Targets; onTargets(t: Targets): void }) {
  const [box, { w }] = useSize<HTMLDivElement>()
  const [draft, setDraft] = useState<Targets | null>(null)
  const [scaleHeld, setScaleHeld] = useState<number | null>(null)
  const pulling = useRef<AssetId | null>(null)
  const seen = useSeen(box)
  const now = draft ?? targets
  const wide = w > 640
  const sum = Object.values(now).reduce((n, t) => n + t, 0)
  const has = sum > 0
  const [open, setOpen] = useState(false)
  const setting = open || has
  const rows = ASSETS.map((a) => mix.find((m) => m.id === a.id) ?? { id: a.id, name: a.name, value: 0, share: 0 }).filter((m) => m.value || now[m.id])
  const scale = scaleHeld ?? Math.min(1, Math.max(0.25, ...rows.map((r) => Math.max(r.share, (now[r.id] ?? 0) / 100))) * 1.18)
  const far = has ? rows.map((r) => ({ ...r, off: r.share - (now[r.id] ?? 0) / 100 })).sort((a, b) => Math.abs(b.off) - Math.abs(a.off))[0] : null

  const set = (id: AssetId, n: number, done: boolean) => {
    const next = { ...now, [id]: clamp(Math.round(n), 0, 100) }
    if (!next[id]) delete next[id]
    if (done) {
      setDraft(null)
      onTargets(next)
    } else setDraft(next)
  }
  const at = (e: PointerEvent<HTMLElement>): number => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect()
    return (wide ? (r.bottom - e.clientY) / r.height : (e.clientX - r.left) / r.width) * scale * 100
  }
  const keys = (id: AssetId, e: KeyboardEvent) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key]
    if (!by) return
    e.preventDefault()
    set(id, (now[id] ?? 0) + by, true)
  }
  const side = (share: number): React.CSSProperties => ({ [wide ? 'bottom' : 'left']: `${clamp(share / scale, 0, 1) * 100}%` })

  return (
    <section className="mo-section" aria-labelledby="mo-mix-h">
      <h2 id="mo-mix-h" className="pm-h2">Your mix, and the one you want</h2>
      <p className="mo-sub mb__line" aria-live="polite">
        {has && sum !== 100 ? `Your lines add up to ${sum}%. ${sum < 100 ? `${100 - sum}% is still to place.` : `That is ${sum - 100}% too much.`}` : far && Math.abs(far.off) >= 0.03 ? <>{far.name} are furthest from your line: <Amount paise={Math.abs(Math.round(far.off * total))} /> {far.off > 0 ? 'over' : 'under'} it.</> : has ? 'Everything is within 3 points of your lines.' : 'Set a line for each kind, and see how far off it you are.'}
      </p>
      <div ref={box} className="ml" data-wide={wide ? '' : undefined} data-seen={seen ? '' : undefined} style={{ '--n': rows.length } as React.CSSProperties}>
        {rows.map((r, i) => {
          const goal = now[r.id]
          const off = goal ? r.share - goal / 100 : 0
          return (
            <div key={r.id} className="ml__one">
              <div className="ml__tank">
                <i style={{ [wide ? 'height' : 'width']: `${(r.share / scale) * 100}%`, background: kindColour(r.id), '--i': i } as React.CSSProperties} aria-hidden />
                {goal && Math.abs(off) > 0.004 ? <s style={wide ? { bottom: `${(Math.min(r.share, goal / 100) / scale) * 100}%`, height: `${(Math.abs(off) / scale) * 100}%` } : { left: `${(Math.min(r.share, goal / 100) / scale) * 100}%`, width: `${(Math.abs(off) / scale) * 100}%` }} data-over={off > 0 ? '' : undefined} aria-hidden /> : null}
                {setting ? (
                  <button type="button" className="ml__line" role="slider" aria-label={`Target for ${r.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal ?? 0} aria-valuetext={goal ? `${goal}%` : 'none'} style={side(goal ? goal / 100 : 0)} data-none={goal ? undefined : ''} onKeyDown={(e) => keys(r.id, e)}
                    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pulling.current = r.id; setScaleHeld(scale) }}
                    onPointerMove={(e) => { if (pulling.current === r.id) set(r.id, at(e), false) }}
                    onPointerUp={(e) => { if (pulling.current === r.id) { pulling.current = null; if (draft) set(r.id, at(e), true); setScaleHeld(null) } }}
                    onPointerCancel={() => { pulling.current = null; setDraft(null); setScaleHeld(null) }}>
                    <b>{goal ?? 0}%</b>
                  </button>
                ) : null}
              </div>
              <p className="ml__name">{r.name}</p>
              <p className="ml__share">{percent(r.share, r.share < 0.1 ? 1 : 0)}</p>
              <p className="ml__off">{goal ? Math.abs(off) < 0.005 ? 'On your line' : <><Amount paise={Math.round(Math.abs(off) * total)} /> {off > 0 ? 'over' : 'under'}</> : <Amount paise={r.value} />}</p>
            </div>
          )
        })}
      </div>
      {has ? <p className="mo-note">Drag a line, or use the arrow keys on it. <button type="button" className="pm-textbtn" onClick={() => { onTargets({}); setOpen(false) }}>Clear the lines</button></p> : <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm ml__start" onClick={() => { setOpen(true); onTargets(Object.fromEntries(rounded(rows).map((r) => [r.id, r.n]))) }}>Start from today’s mix</button>}
    </section>
  )
}

/** Today's shares as whole numbers that add up to 100. */
function rounded(rows: { id: AssetId; share: number }[]): { id: AssetId; n: number }[] {
  const list = rows.map((r) => ({ id: r.id, n: Math.floor(r.share * 100), rest: (r.share * 100) % 1 })).sort((a, b) => b.rest - a.rest)
  const short = 100 - list.reduce((n, r) => n + r.n, 0)
  return list.map((r, i) => ({ id: r.id, n: r.n + (i < short ? 1 : 0) })).filter((r) => r.n)
}
