'use client'

import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { beats, type Purchase } from '@/lib/money/insight'
import { Amount } from '../amount'
import { inFull, monthYear, signed } from '../words'
import { byMouse, clamp, useSeen, useSize } from './kit'

const YEAR = 365 * 86_400_000
/** Past this many, purchases of one thing in one month are drawn as one. */
const MANY = 700

function gathered(list: Purchase[]): Purchase[] {
  if (list.length <= MANY) return list
  const by = new Map<string, Purchase>()
  for (const x of list) {
    const id = `${x.key} ${x.on.slice(0, 7)}`
    const had = by.get(id)
    const [paid, now] = [(had?.paid ?? 0) + x.paid, (had?.now ?? 0) + x.now]
    by.set(id, { ...x, paid, now, times: now / paid, exact: x.exact && !had })
  }
  return [...by.values()]
}

/** Every purchase ever made, by its day and by what it became, with a steady yearly rate to pull across them. */
export function Purchases({ purchases, today, onOpen }: { purchases: Purchase[]; today: string; onOpen(key: string): void }) {
  const [box, { w, h }] = useSize<HTMLDivElement>()
  const [rate, setRate] = useState(0.07)
  const [on, setOn] = useState<number | null>(null)
  const pulling = useRef(false)
  const seen = useSeen(box)
  const list = useMemo(() => gathered(purchases).sort((a, b) => b.paid - a.paid), [purchases])
  const first = Math.min(...list.map((x) => Date.parse(x.on)))
  const last = Date.parse(today)
  const most = Math.max(1, ...list.map((x) => x.paid))
  const [low, high] = [Math.max(0.05, Math.min(0.75, ...list.map((x) => x.times)) * 0.9), Math.max(1.6, ...list.map((x) => x.times))]
  const wide = w > 700
  const [L, R, T, B] = [wide ? 44 : 34, w - 12, 30, h - 26]
  const x = (day: number) => L + ((day - first) / (last - first || 1)) * (R - L)
  const y = (times: number) => B - (Math.log(Math.max(times, low) / low) / Math.log(high / low)) * (B - T)
  const won = list.filter((p) => beats(p, rate, today))
  const line = Array.from({ length: 61 }, (_, i) => {
    const day = first + ((last - first) * i) / 60
    return { x: x(day), y: y((1 + rate) ** ((last - day) / YEAR)) }
  })
  const path = line.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('')
  // The handle rides the line, a quarter of the way in.
  const hold = line.find((p) => p.y >= T - 6) ?? line[0]
  const grip = line[Math.max(10, line.indexOf(hold))]
  const said = `${Number((rate * 100).toFixed(1))}%`
  const pull = (e: PointerEvent<SVGElement>) => {
    const r = box.current!.getBoundingClientRect()
    const [px, py] = [clamp(e.clientX - r.left, L, R - 40), clamp(e.clientY - r.top, T - 10, B)]
    const years = (last - (first + ((px - L) / (R - L)) * (last - first))) / YEAR
    const times = low * (high / low) ** ((B - py) / (B - T))
    setRate(clamp(Math.round((times ** (1 / Math.max(0.2, years)) - 1) * 200) / 200, 0, 0.4))
  }
  const point = (e: PointerEvent<HTMLElement>) => {
    if (pulling.current) return
    const r = e.currentTarget.getBoundingClientRect()
    const [px, py] = [e.clientX - r.left, e.clientY - r.top]
    let [best, far] = [-1, 18]
    list.forEach((p, i) => {
      const d = Math.hypot(x(Date.parse(p.on)) - px, y(p.times) - py)
      if (d < far) [best, far] = [i, d]
    })
    setOn(best < 0 ? null : best)
  }
  const one = on === null ? null : list[on]
  const [ox, oy] = one ? [x(Date.parse(one.on)), y(one.times)] : [0, 0]
  const years = Array.from({ length: new Date(last).getUTCFullYear() - new Date(first).getUTCFullYear() + 1 }, (_, i) => new Date(first).getUTCFullYear() + i).map((n) => ({ n, x: x(Date.parse(`${n}-01-01`)) })).filter((v) => v.x >= L)
  const ticks = [0.25, 0.5, 1, 1.5, 2, 3, 5, 10, 20].filter((v) => v >= low && v <= high)

  return (
    <section className="mo-section" aria-labelledby="mo-pu">
      <div className="mu__head">
        <div>
          <h2 id="mo-pu" className="pm-h2">Every time you bought</h2>
          <p className="mo-sub" aria-live="polite"><strong>{won.length} of {list.length}</strong> have grown faster than {said} a year. Drag the line to ask for more.</p>
        </div>
        <label className="mu__rate">
          <span>Yearly rate</span>
          <span className="mb__if"><input type="range" min={0} max={40} step={0.5} value={rate * 100} onChange={(e) => setRate(Number(e.target.value) / 100)} aria-valuetext={`${said} a year`} style={{ '--at': '50%' } as React.CSSProperties} /></span>
        </label>
      </div>
      <div ref={box} className="mu__stage" data-over={one ? '' : undefined} onPointerMove={point} onPointerDown={point} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOn(null) }} onClick={(e) => { if (one && byMouse(e)) onOpen(one.key) }}>
        {w && h ? (
          <svg width={w} height={h} role="img" aria-label="Every purchase by its day and by what it has become">
            {ticks.map((v) => <g key={v}><line x1={L} x2={R} y1={y(v)} y2={y(v)} className={v === 1 ? 'mf-axis' : 'mh-grid'} /><text x={0} y={y(v) + 4}>{v === 1 ? '1×' : `${v}×`}</text></g>)}
            {years.map((v) => <text key={v.n} x={v.x} y={h - 4}>{wide || v.n % 2 === 0 ? v.n : ''}</text>)}
            <clipPath id="mu-clip"><rect x={L - 20} y={T - 24} width={R - L + 32} height={B - T + 30} /></clipPath>
            <g clipPath="url(#mu-clip)">
              <path d={`${path}V${B}H${L}Z`} className="mu-under" />
              {list.map((p, i) => <circle key={`${p.key}${p.on}${i}`} cx={x(Date.parse(p.on))} cy={seen ? y(p.times) : y(1)} r={2.5 + 11 * Math.sqrt(p.paid / most)} className="mu-one" data-way={beats(p, rate, today) ? 'up' : 'down'} data-on={on === i ? '' : undefined} data-quiet={one && one.key !== p.key ? '' : undefined} />)}
              <path d={path} className="mu-rate" />
            </g>
            <g onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); pulling.current = true; setOn(null); pull(e) }} onPointerMove={(e) => { if (pulling.current) { e.stopPropagation(); pull(e) } }} onPointerUp={() => { pulling.current = false }} onPointerCancel={() => { pulling.current = false }} onClick={(e) => e.stopPropagation()}>
              <path d={path} className="mu-hit" style={{ fill: 'none', stroke: 'transparent', strokeWidth: 22 }} clipPath="url(#mu-clip)" />
              <rect x={grip.x - 44} y={grip.y - 14} width={88} height={28} rx={14} className="mu-grab" />
              <text x={grip.x} y={grip.y + 4.5} textAnchor="middle" className="mu-tag">{said} a year</text>
              <rect x={grip.x - 52} y={grip.y - 22} width={104} height={44} className="mu-hit" />
            </g>
          </svg>
        ) : null}
        {one ? (
          <div className="mr__tip" style={{ transform: `translate(${ox + (ox > w - 240 ? -16 : 16)}px, ${clamp(oy - 50, 0, h - 120)}px)` }} data-flip={ox > w - 240 ? '' : undefined}>
            <div>
              <strong>{one.short}, {one.exact ? inFull(one.on) : monthYear(one.on)}</strong>
              <span className="mr__tip-big">{signed(one.times - 1)}</span>
              <span><Amount paise={one.paid} /> is now <Amount paise={one.now} /></span>
            </div>
            <button type="button" className="mr__tip-open" onClick={() => onOpen(one.key)}>Open {one.short}</button>
          </div>
        ) : null}
      </div>
      <p className="mo-note">A dot is a purchase, larger for more money, placed by its day and by what it has become. Pointing at one lights up every other purchase of the same thing.</p>
    </section>
  )
}
