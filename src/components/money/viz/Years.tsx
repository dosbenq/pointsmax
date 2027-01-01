'use client'

import { useState } from 'react'
import type { Portfolio } from '@/lib/money/portfolio'
import { Amount, useHidden } from '../amount'
import { inShort, percent, signed } from '../words'
import { useSeen, useSize } from './kit'
import { useWords } from '../region'

/** Each year as two steps: what you added, and what the market did with everything you had. */
export function Years({ p }: { p: Portfolio }) {
  const write = useWords()
  const [box, { w, h }] = useSize<HTMLDivElement>()
  const [on, setOn] = useState<number | null>(null)
  const seen = useSeen(box)
  const hidden = useHidden()
  if (!p.years.length) return null
  const years = p.years.map((y) => ({ ...y, start: y.end - y.added - y.grew }))
  const best = years.reduce((a, b) => (b.rate > a.rate ? b : a))
  const most = Math.max(...years.flatMap((y) => [y.start, y.start + y.added, y.end])) || 1
  const [T, B] = [38, h - 28]
  const y = (v: number) => B - (v / most) * (B - T)
  const slot = w / (years.length + 0.6)
  const bar = Math.min(92, slot * 0.36)
  const x0 = Math.min(92, slot * 0.4)
  const at = (i: number) => x0 + 14 + (w - x0 - 14) * (i / years.length)
  const each = (w - x0 - 14) / years.length
  const one = on === null ? null : years[on]
  const [first, last] = [years[0], years.at(-1)!]
  return (
    <section className="mo-section" aria-labelledby="mo-years-h">
      <h2 id="mo-years-h" className="pm-h2">Year by year</h2>
      <p className="mo-sub mb__line" aria-live="polite">{one ? <><strong>{one.year}</strong>: you added <Amount paise={one.added} />, and the market {one.grew < 0 ? 'took' : 'added'} <Amount paise={Math.abs(one.grew)} />, {signed(one.rate, 1)} on what you had.</> : <>{best.year} was the best, {signed(best.rate, 0)}.</>}</p>
      <div ref={box} className="mv" data-seen={seen ? '' : undefined} onPointerLeave={() => setOn(null)}>
        {w && h ? (
          <svg width={w} height={h} role="img" aria-label="What was added and what the market did, a step for each">
            <line x1={0} x2={w} y1={B} y2={B} className="mf-axis" />
            <rect x={0} y={y(first.start)} width={x0 - 10} height={B - y(first.start)} rx={3} className="mv-start" />
            <text x={(x0 - 10) / 2} y={h - 8}>{inShort(first.from)}</text>
            {hidden ? null : <text x={(x0 - 10) / 2} y={y(first.start) - 8} data-on>{write.axisAmount(first.start)}</text>}
            {years.map((v, i) => {
              const x = at(i) + (each - bar * 2 - 3) / 2
              const [a, b, c] = [y(v.start), y(v.start + v.added), y(v.end)]
              return (
                <g key={v.year} data-on={on === i ? '' : undefined} data-quiet={on !== null && on !== i ? '' : undefined} style={{ '--i': i } as React.CSSProperties} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
                  <rect x={at(i)} y={0} width={each} height={h} fill="transparent" />
                  <line x1={i ? at(i - 1) + (each + bar * 2 + 3) / 2 : x0 - 10} x2={x} y1={a} y2={a} className="mv-join" />
                  <rect className="mv-step" x={x} y={Math.min(a, b)} width={bar} height={Math.max(2, Math.abs(a - b))} rx={3} data-way="kept" />
                  <line x1={x + bar} x2={x + bar + 3} y1={b} y2={b} className="mv-join" />
                  <rect className="mv-step" x={x + bar + 3} y={Math.min(b, c)} width={bar} height={Math.max(2, Math.abs(b - c))} rx={3} data-way={v.grew < 0 ? 'down' : 'up'} />
                  <text x={x + bar * 1.5 + 3} y={Math.min(b, c) - 9} data-on>{signed(v.rate, 0)}</text>
                  <text x={at(i) + each / 2} y={h - 8}>{v.year}</text>
                </g>
              )
            })}
          </svg>
        ) : null}
      </div>
      <ul className="mo-key"><li><i style={{ background: 'rgb(var(--pm-rule-strong))' }} />You added</li><li><i style={{ background: 'rgb(var(--pm-up))' }} />The market added</li>{years.some((v) => v.grew < 0) ? <li><i style={{ background: 'rgb(var(--pm-down))' }} />The market took</li> : null}</ul>
      {last.to.slice(5, 7) !== '12' ? <p className="mo-note">{last.year} is up to {inShort(last.to)}. It has grown {percent(p.change)} in all since {inShort(first.from)}, before allowing for when money went in.</p> : null}
    </section>
  )
}
