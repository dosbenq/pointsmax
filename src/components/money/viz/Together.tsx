'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ifMarket, type Behaviours, type Track } from '@/lib/money/insight'
import { assetName, type AssetId } from '@/lib/money/portfolio'
import { Amount } from '../amount'
import { percent, signed } from '../words'
import { byMouse, calm, clamp, kindColour, useSeen, useSize } from './kit'
import { scatter, step, type Bubble } from './pack'

export interface TogetherProps {
  tracks: Track[]
  b: Behaviours
  onOpen(key: string): void
}

/** Kinds pale enough to carry dark letters. */
const PALE: AssetId[] = ['gold', 'debt', 'cash']
/** A name broken into the lines a circle has room for; null when it has none. */
function linesIn(name: string, r: number): string[] | null {
  const parts = name.split(' ')
  for (let n = 1; n <= Math.min(3, parts.length); n++) {
    const width = 2 * Math.sqrt(Math.max(0, r * r - (n * 7.5) ** 2)) - 6
    const lines: string[] = []
    for (const p of parts) {
      const last = lines.at(-1)
      if (last !== undefined && (last.length + p.length + 1) * 6.7 <= width) lines[lines.length - 1] = `${last} ${p}`
      else lines.push(p)
    }
    if (lines.length <= n && lines.every((l) => l.length * 6.7 <= width)) return lines
  }
  return null
}

/** What moves together, as bubbles that keep the company they keep; and what a move in the market would do to them. */
export function Together({ tracks, b, onOpen }: TogetherProps) {
  const [stage, { w, h }] = useSize<HTMLDivElement>()
  const [words, clear] = useSize<HTMLDivElement>()
  const [by, setBy] = useState(0)
  const [on, setOn] = useState<string | null>(null)
  const [spots, setSpots] = useState<Bubble[] | null>(null)
  const world = useRef<{ made: string; list: Bubble[] }>({ made: '', list: [] })
  const wake = useRef<(sizes?: Map<string, number>) => void>(() => {})
  const holdOn = useRef<string | null>(null)
  const seen = useSeen(stage)
  const id = useId()

  const held = useMemo(() => tracks.filter((t) => t.value > 0), [tracks])
  const byKey = useMemo(() => new Map(held.map((t) => [t.key, t])), [held])
  const total = held.reduce((n, t) => n + t.value, 0)
  const groupOf = useMemo(() => new Map(b.groups.flatMap((g) => g.keys.map((k) => [k, g.id]))), [b])
  const wide = w >= 900
  const margin = Math.max(0, (w - 1152) / 2) + clamp(w * 0.02 + 12.8, 20, 48)
  const yard = useMemo(() => ({ w: wide ? w - margin + 40 : w, h, clear: wide ? { w: margin + clear.w, h: clear.h + 20 } : { w: 0, h: 0 } }), [w, h, wide, margin, clear.w, clear.h])
  const scale = Math.sqrt(((wide ? (w - margin * 2 - clear.w * 0.62) * h : w * h) * (wide ? 0.44 : 0.42)) / Math.PI / (total || 1))
  const size = (value: number) => Math.max(value > 0 ? 5 : 0, scale * Math.sqrt(value))
  const next = (t: Track) => ifMarket(b.all.get(t.key)!, by)
  const sum = held.reduce((n, t) => n + next(t), 0)

  // The bubbles live outside React; each frame hands their places over. A new box moves them, new holdings start again.
  useEffect(() => {
    if (!w || !h) return
    const made = `${scale.toFixed(3)}${held.map((t) => t.key).join()}`
    if (world.current.made !== made) {
      const list = scatter(held.map((t) => ({ key: t.key, group: groupOf.get(t.key) ?? t.key, r: Math.max(5, scale * Math.sqrt(t.value)) })), yard)
      for (let i = 0; i < 420; i++) step(list, yard, null)
      world.current = { made, list }
    }
    const { list } = world.current
    let id = 0
    const show = () => setSpots(list.map((x) => ({ ...x })))
    const frame = () => {
      const far = Math.max(step(list, yard, holdOn.current), step(list, yard, holdOn.current))
      show()
      id = far > 0.12 ? requestAnimationFrame(frame) : 0
    }
    wake.current = (sizes) => {
      if (sizes) for (const x of list) x.to = sizes.get(x.key) ?? x.to
      if (calm()) {
        for (let i = 0; i < 300; i++) step(list, yard, null)
        show()
      } else if (!id) id = requestAnimationFrame(frame)
    }
    show()
    wake.current()
    return () => cancelAnimationFrame(id)
  }, [held, groupOf, yard, scale, w, h])

  const change = (to: number) => {
    setBy(to)
    wake.current(new Map(held.map((t) => [t.key, size(ifMarket(b.all.get(t.key)!, to))])))
  }
  const point = (key: string | null) => {
    holdOn.current = key
    setOn(key)
  }

  const one = on ? byKey.get(on) : undefined
  const own = one ? b.all.get(one.key)! : null
  const link = new Map(own?.others.map((o) => [o.key, o.r]))
  const at = new Map(spots?.map((s) => [s.key, s]))
  const near = own?.others.find((o) => byKey.has(o.key))
  const many = b.groups.filter((g) => g.keys.length > 1)
  const largest = b.groups[0]

  return (
    <section className="mo-section" aria-labelledby={id}>
      <div className="mr mb" data-wide={wide ? '' : undefined}>
        <div className="mr__words mb__words" ref={words}>
          <h2 id={id} className="pm-h2">You hold {held.length} things. They behave like {b.groups.length}.</h2>
          <p className="mb__say" aria-live="polite">
            {one && own ? (
              <><strong>{one.short}</strong>{near && near.r > 0.35 ? <> moves most like {byKey.get(near.key)!.short}.</> : own.others.length ? <> keeps its own time.</> : <> is too new here to compare.</>} {one.key === b.marketKey ? 'It stands for the market here.' : own.pull === null ? null : Math.abs(own.pull) < 0.1 ? 'What the market does hardly touches it.' : own.pull < 0 ? `When the market falls 10%, it tends to rise about ${percent(-own.pull / 10, 0)}.` : `When the market falls 10%, it tends to fall about ${percent(own.pull / 10, 0)}.`}</>
            ) : <>Each bubble is a holding, as large as its worth. Those that rise and fall in the same months sit together{largest.keys.length > 1 ? <>: {percent(largest.value / total, 0)} of your money is really one bet.</> : '.'}</>}
          </p>
          <div className="mb__if">
            <label htmlFor={`${id}r`}>{by === 0 ? 'Drag to move the market' : `If the market ${by < 0 ? 'fell' : 'rose'} ${percent(Math.abs(by), 0)}`}</label>
            <input id={`${id}r`} type="range" min={-50} max={50} step={1} value={Math.round(by * 100)} onChange={(e) => change(Number(e.target.value) / 100)} aria-valuetext={`${signed(by)}: you would have ${signed(sum / total - 1)}`} style={{ '--at': `${by * 100 + 50}%` } as React.CSSProperties} data-way={by < 0 ? 'down' : by > 0 ? 'up' : undefined} />
            <p className="mb__sum"><b><Amount paise={by ? sum : total} /></b> <span>{by ? `${signed(sum / total - 1)} for you` : 'today'}</span>{by ? <button type="button" className="pm-textbtn" onClick={() => change(0)}>Reset</button> : null}</p>
          </div>
        </div>
        <div ref={stage} className="mb__stage" data-seen={seen ? '' : undefined}>
          {w && spots ? (
            <svg width={w} height={h} role="group" aria-label="Your holdings, by what moves together">
              <g className="mb-hull">{many.flatMap((g) => g.keys).map((k) => { const s = at.get(k); return s ? <circle key={k} cx={s.x} cy={s.y} r={s.r + 11} /> : null })}</g>
              {one ? <g className="mb-links">{spots.map((s) => { const [r, me] = [link.get(s.key) ?? 0, at.get(one.key)!]; return s.key === one.key || Math.abs(r) < 0.25 ? null : <line key={s.key} x1={me.x} y1={me.y} x2={s.x} y2={s.y} strokeWidth={Math.abs(r) ** 2 * 9} data-way={r < 0 ? 'down' : undefined} /> })}</g> : null}
              {spots.map((s, i) => {
                const t = byKey.get(s.key)!
                const r = link.get(s.key) ?? 0
                const first = size(t.value)
                const pale = PALE.includes(t.asset)
                const lines = linesIn(t.short, s.r)
                return (
                  <g key={s.key} transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`} className="mb-one" role="button" tabIndex={0} aria-label={`${t.short}, ${percent(t.share, 0)} of your money. Open it.`} style={{ '--i': i } as React.CSSProperties} onPointerEnter={(e) => { if (e.pointerType === 'mouse') point(s.key) }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') point(null) }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) point(s.key) }} onBlur={() => point(null)} onClick={(e) => { if (byMouse(e) || on === s.key) onOpen(s.key); else point(s.key) }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(s.key) } }}>
                    {by ? <circle r={first} className="mb-was" /> : null}
                    <circle r={s.r} className="mb-base" />
                    <g style={{ opacity: one && one.key !== s.key ? 0.22 + 0.78 * Math.min(1, Math.abs(r) * 1.1) : 1 }}>
                    <circle r={s.r} style={{ fill: pale ? kindColour(t.asset) : `color-mix(in srgb, ${kindColour(t.asset)} 90%, black)` }} className="mb-ball" data-on={on === s.key ? '' : undefined} />
                    {lines ? <text y={4 - (lines.length - 1) * 7.5 - (s.r > 34 ? 7 : 0)} data-pale={pale ? '' : undefined}>{lines.map((l, n) => <tspan key={n} x={0} dy={n ? 15 : 0}>{l}</tspan>)}{s.r > 34 ? <tspan x={0} dy={16} className="mb-small">{by ? signed(next(t) / t.value - 1) : percent(t.share, 0)}</tspan> : null}</text> : null}
                    </g>
                  </g>
                )
              })}
              {many.map((g) => {
                const mine = g.keys.flatMap((k) => at.get(k) ?? [])
                if (!mine.length || / and /.test(g.name)) return null
                const top = mine.reduce((p, q) => (q.y - q.r < p.y - p.r ? q : p))
                const label = `${g.name}, ${percent(g.value / total, 0)}`
                return <text key={g.id} x={clamp(top.x, label.length * 3.6 + 8, w - label.length * 3.6 - 8)} y={top.y - top.r - 18} className="mb-name" style={{ opacity: one ? 0 : 1 }}>{label}</text>
              })}
              {one && at.has(one.key) && !linesIn(one.short, at.get(one.key)!.r) ? <text x={at.get(one.key)!.x} y={at.get(one.key)!.y - at.get(one.key)!.r - 8} className="mb-name" data-on>{one.short}</text> : null}
            </svg>
          ) : null}
        </div>
      </div>
      <p className="mo-note">From how each moved with {b.marketKey ? `your ${b.marketName}, which stands for the market here,` : b.marketName} in the months you held it. A real fall can be worse than any here.</p>
    </section>
  )
}

/** Money on top, ups and downs below: a ribbon that widens on its way down gives you more of a ride than its size suggests. */
export function Swings({ tracks, b, onOpen }: TogetherProps) {
  const [box, { w }] = useSize<HTMLDivElement>()
  const [on, setOn] = useState<string | null>(null)
  const seen = useSeen(box)
  const held = useMemo(() => tracks.filter((t) => t.value > 0), [tracks])
  const felt = held.reduce((n, t) => n + Math.max(0, b.all.get(t.key)!.risk), 0) || 1
  const [H, BAR, TOP] = [300, 14, 34]
  const gap = w > 700 ? 3 : 1.5
  const room = w - gap * (held.length - 1)
  const rows = held.reduce<{ t: Track; risk: number; a: number; aw: number; c: number; cw: number }[]>((list, t) => {
    const last = list.at(-1)
    const risk = b.all.get(t.key)!.risk
    return [...list, { t, risk, a: last ? last.a + last.aw + gap : 0, aw: t.share * room, c: last ? last.c + last.cw + gap : 0, cw: (Math.max(0, risk) / felt) * room }]
  }, [])
  const kinds = [...new Set(held.map((t) => t.asset))].map((asset) => ({ asset, share: held.filter((t) => t.asset === asset).reduce((n, t) => n + t.share, 0), risk: rows.filter((r) => r.t.asset === asset).reduce((n, r) => n + r.risk, 0) }))
  const loud = kinds.reduce((p, q) => (q.risk - q.share > p.risk - p.share ? q : p))
  const calmest = [...rows].sort((p, q) => p.risk - q.risk)[0]
  const x = rows.find((r) => r.t.key === on)
  const letters = (name: string) => name.length * 6.6 + 8
  return (
    <section className="mo-section" aria-labelledby="mo-sw">
      <h2 id="mo-sw" className="pm-h2">Where your ups and downs come from</h2>
      <p className="mo-sub mb__line" aria-live="polite">{x ? <><strong>{x.t.short}</strong> is {percent(x.t.share, x.t.share < 0.1 ? 1 : 0)} of your money and {x.risk < 0 ? 'takes some of the swing out of the rest.' : `${percent(x.risk, x.risk < 0.1 ? 1 : 0)} of the swings.`}</> : <>{assetName(loud.asset)}: {percent(loud.share, 0)} of your money, {percent(loud.risk, 0)} of your swings.{calmest.risk < 0 ? ` ${calmest.t.short} steadies the rest.` : ''}</>}</p>
      <div ref={box} className="ms" data-seen={seen ? '' : undefined} onPointerLeave={() => setOn(null)}>
        {w ? (
          <svg width={w} height={H} role="img" aria-label="Each holding’s part of your money, joined to its part of your ups and downs">
            {rows.map((r) => {
              const [y1, y2] = [TOP + BAR, H - TOP - BAR]
              const mid = (y1 + y2) / 2
              return (
                <g key={r.t.key} style={{ color: kindColour(r.t.asset) }} data-on={on === r.t.key ? '' : undefined} data-quiet={on && on !== r.t.key ? '' : undefined} onPointerEnter={() => setOn(r.t.key)} onPointerDown={() => setOn(r.t.key)} onClick={(e) => { if (byMouse(e)) onOpen(r.t.key) }}>
                  <path className="ms-flow" d={`M${r.a},${y1}C${r.a},${mid} ${r.c},${mid} ${r.c},${y2}H${r.c + r.cw}C${r.c + r.cw},${mid} ${r.a + r.aw},${mid} ${r.a + r.aw},${y1}Z`} />
                  <rect x={r.a} y={TOP} width={r.aw} height={BAR} rx={2} />
                  {r.cw > 0.5 ? <rect x={r.c} y={H - TOP - BAR} width={r.cw} height={BAR} rx={2} /> : null}
                  {letters(r.t.short) < r.aw || on === r.t.key ? <text x={clamp(r.a, 0, w - letters(r.t.short))} y={TOP - 10}>{r.t.short}</text> : null}
                  {r.cw > 0.5 && (letters(r.t.short) < r.cw || on === r.t.key) ? <text x={clamp(r.c, 0, w - letters(r.t.short))} y={H - TOP + 20}>{r.t.short}</text> : null}
                </g>
              )
            })}
          </svg>
        ) : null}
        <p className="ms__side" aria-hidden><span>Your money</span><span>Your swings</span></p>
      </div>
    </section>
  )
}
