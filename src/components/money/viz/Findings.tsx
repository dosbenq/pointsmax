'use client'

import { useRef } from 'react'
import type { Behaviours, Finding, Track } from '@/lib/money/insight'
import type { Point } from '@/lib/money/portfolio'
import { Amount } from '../amount'
import { inShort, monthYear, percent } from '../words'
import { curve, useSeen } from './kit'

const [W, H] = [320, 128]
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

/** Heights for some values, the largest at the top. */
function heights(values: number[], pad = 12): (v: number) => number {
  const [low, high] = [Math.min(...values), Math.max(...values)]
  return (v) => H - pad - ((v - low) / (high - low || 1)) * (H - pad * 2)
}
const across = (n: number, left = 6, right = 14): number[] => range(n).map((i) => left + (i / Math.max(1, n - 1)) * (W - left - right))
const grow = (rates: (number | null)[]): number[] => rates.reduce<number[]>((l, r) => [...l, l.at(-1)! * (1 + (r ?? 0))], [1])

function Picture({ f, t, tracks, b }: { f: Finding; t: Track; tracks: Map<string, Track>; b: Behaviours }) {
  if (f.kind === 'heavy') {
    // Areas, not widths, stand for the two shares.
    const big = 52
    const small = big * Math.sqrt(f.share / f.risk)
    return (
      <>
        <circle cx={78} cy={H / 2} r={small} className="mf-kept" />
        <circle cx={214} cy={H / 2} r={big} className="mf-down" data-pop />
        <text x={78} y={H / 2 + small + 16} textAnchor="middle">{percent(f.share, 0)} of the money</text>
        <text x={214} y={H / 2 + 1} textAnchor="middle" data-on data-big>{percent(f.risk, 0)}</text>
        <text x={214} y={H / 2 + 17} textAnchor="middle" data-on>of the swings</text>
      </>
    )
  }
  if (f.kind === 'shield') {
    const falls = b.market.flatMap((r, i) => (r !== null && r < -0.005 && t.rates[i] !== null ? [{ m: r, own: t.rates[i]! }] : [])).slice(-12)
    const most = Math.max(...falls.flatMap((x) => [Math.abs(x.m), Math.abs(x.own)]))
    const step = (W - 16) / falls.length
    const size = (v: number) => (Math.abs(v) / most) * (H / 2 - 12)
    return (
      <>
        <line x1={4} x2={W - 4} y1={H / 2} y2={H / 2} className="mf-axis" />
        {falls.map((x, i) => (
          <g key={i} data-grow style={{ transitionDelay: `${i * 35}ms` }}>
            <rect x={8 + i * step} y={H / 2 + 1} width={step * 0.38} height={size(x.m)} rx={2} className="mf-down" opacity={0.45} />
            <rect x={8 + i * step + step * 0.42} y={x.own >= 0 ? H / 2 - 1 - size(x.own) : H / 2 + 1} width={step * 0.38} height={Math.max(1.5, size(x.own))} rx={2} className={x.own >= 0 ? 'mf-up' : 'mf-down'} />
          </g>
        ))}
      </>
    )
  }
  if (f.kind === 'engine') {
    const gains = [...tracks.values()].map((x) => ({ key: x.key, g: Math.max(0, x.value ? x.position.gain : 0) })).filter((x) => x.g > 0).sort((x, y) => y.g - x.g)
    const all = gains.reduce((n, x) => n + x.g, 0)
    const lefts = gains.map((_, i) => 6 + (gains.slice(0, i).reduce((n, x) => n + x.g, 0) / all) * (W - 12))
    return <>{gains.map((x, i) => <rect key={x.key} x={lefts[i]} y={x.key === f.key ? 26 : 44} width={Math.max(1, (x.g / all) * (W - 12) - 2)} height={x.key === f.key ? 76 : 40} rx={3} className={x.key === f.key ? 'mf-up' : 'mf-kept'} data-pop={x.key === f.key ? '' : undefined} />)}</>
  }
  if (f.kind === 'streak') {
    const list = t.rates.slice(-Math.max(12, f.months + 4)).map((r) => r ?? 0)
    const most = Math.max(...list.map(Math.abs))
    const step = (W - 12) / list.length
    return (
      <>
        <line x1={4} x2={W - 4} y1={H * 0.7} y2={H * 0.7} className="mf-axis" />
        {list.map((r, i) => {
          const tall = (Math.abs(r) / most) * (H * 0.7 - 12) * (r < 0 ? 0.4 : 1)
          return <rect key={i} data-grow x={6 + i * step} y={r < 0 ? H * 0.7 + 1 : H * 0.7 - 1 - tall} width={step * 0.7} height={Math.max(1.5, tall)} rx={3} className={r < 0 ? 'mf-down' : 'mf-up'} opacity={i >= list.length - f.months ? 1 : 0.3} style={{ transitionDelay: `${i * 30}ms` }} />
        })}
      </>
    )
  }

  // The rest are lines through time.
  const early = f.kind === 'bought' && f.purchase.on < t.position.points[0].asOf ? [f.purchase.price] : []
  const prices = [...early, ...t.prices.slice(t.from, t.to + 1).map((p) => p ?? 0)]
  if (f.kind === 'fallen' || f.kind === 'bought') {
    const xs = across(prices.length)
    const y = heights(prices, 16)
    const ys = prices.map(y)
    const top = prices.indexOf(Math.max(...prices))
    const bought = f.kind === 'bought' && !early.length ? Math.max(0, t.position.points.findIndex((p) => p.asOf >= f.purchase.on)) : 0
    const end = prices.length - 1
    const mark = f.kind === 'fallen' ? top : Math.min(bought, end - 1)
    return (
      <>
        {f.kind === 'fallen' ? <path d={`${curve(xs.slice(top), ys.slice(top))}L${xs[end]},${ys[top]}Z`} className="mf-gap" /> : <path d={`${curve(xs.slice(mark), ys.slice(mark))}L${xs[end]},${ys[mark]}Z`} className="mf-gap" data-up />}
        <line x1={xs[mark]} x2={xs[end]} y1={ys[mark]} y2={ys[mark]} className="mf-axis" data-dash />
        <path d={curve(xs, ys)} pathLength={1} className="mf-line" data-draw />
        <circle cx={xs[mark]} cy={ys[mark]} r={4.5} className="mf-dot" />
        <circle cx={xs[end]} cy={ys[end]} r={5} className={f.kind === 'fallen' ? 'mf-down' : 'mf-up'} data-pop />
      </>
    )
  }
  const from = f.kind === 'twins' ? Math.max(t.from, tracks.get(f.other)!.from) : t.from
  const own = grow(t.rates.slice(from + 1))
  const other = grow((f.kind === 'twins' ? tracks.get(f.other)!.rates : b.market).slice(from + 1))
  const y = heights([...own, ...other], 14)
  const xs = across(own.length)
  const [a, z] = [own.map(y), other.map(y)]
  const end = own.length - 1
  return (
    <>
      {f.kind === 'asleep' ? <path d={`${curve(xs, z)}L${xs[end]},${a[end]}${curve([...xs].reverse(), [...a].reverse()).replace(/^M/, 'L')}Z`} className="mf-gap" /> : null}
      <path d={curve(xs, z)} pathLength={1} className="mf-line" data-draw data-quiet />
      <path d={curve(xs, a)} pathLength={1} className="mf-line" data-draw data-kind={f.kind} />
      <circle cx={xs[end]} cy={z[end]} r={4} className="mf-kept" />
      <circle cx={xs[end]} cy={a[end]} r={5} className={f.kind === 'asleep' ? 'mf-down' : 'mf-up'} data-pop />
    </>
  )
}

function Words({ f, t, tracks, b, points }: { f: Finding; t: Track; tracks: Map<string, Track>; b: Behaviours; points: Point[] }) {
  const lines: Record<Finding['kind'], () => [React.ReactNode, React.ReactNode]> = {
    engine: () => f.kind === 'engine' ? [<>{t.short} made {percent(f.part, 0)} of all your gains.</>, <><Amount paise={f.gain} /> since {monthYear(points[t.from].asOf)}, more than anything else you hold.</>] : [null, null],
    asleep: () => f.kind === 'asleep' ? [<>{t.short} has put you <Amount paise={Math.round(f.behind)} /> behind.</>, <>It {f.rate < 0 ? 'lost' : 'made'} {percent(Math.abs(f.rate), 0)} a year. The same money in {b.marketKey ? b.marketName : 'the rest'} would have {f.market < 0 ? 'lost' : 'made'} {percent(Math.abs(f.market), 0)}.</>] : [null, null],
    heavy: () => f.kind === 'heavy' ? [<>{t.short} shakes you more than its size.</>, <>When your portfolio jumps or drops, it is behind {percent(f.risk, 0)} of the movement.</>] : [null, null],
    twins: () => f.kind === 'twins' ? [<>{t.short} and {tracks.get(f.other)!.short} are nearly one bet.</>, <>They went the same way in {f.same} of {f.of} months. Together they hold {percent(f.share, 0)} of your money.</>] : [null, null],
    fallen: () => f.kind === 'fallen' ? [<>{t.short} is {percent(f.below, 0)} below its high.</>, <>That was {monthYear(points[f.high].asOf)}. It has to rise {percent(1 / (1 - f.below) - 1, 0)} to get back there.</>] : [null, null],
    shield: () => f.kind === 'shield' ? [<>{t.short} holds up when the market falls.</>, <>It rose in {f.up} of the {f.of} months the market fell.</>] : [null, null],
    bought: () => f.kind === 'bought' ? [<>Your best buy: {t.short}, {inShort(f.purchase.on)}.</>, <><Amount paise={f.purchase.paid} /> put in then is <Amount paise={f.purchase.now} /> now.</>] : [null, null],
    streak: () => f.kind === 'streak' ? [<>{t.short} has risen {f.months} months in a row.</>, <>It is up {percent(f.rate, 0)} over that run.</>] : [null, null],
  }
  const [head, line] = lines[f.kind]()
  return <><span className="mf__head">{head}</span><span className="mf__line">{line}</span></>
}

/** The few holdings most worth opening, each with the picture that says why. */
export function Findings({ found, tracks, b, points, onOpen }: { found: Finding[]; tracks: Track[]; b: Behaviours; points: Point[]; onOpen(key: string): void }) {
  const box = useRef<HTMLUListElement>(null)
  const seen = useSeen(box)
  if (!found.length) return null
  const byKey = new Map(tracks.map((t) => [t.key, t]))
  return (
    <section className="mo-section" aria-labelledby="mo-found-h">
      <h2 id="mo-found-h" className="pm-h2">Worth a look</h2>
      <p className="mo-say">What stands out in your holdings right now. Each one opens the holding behind it.</p>
      <ul className="mf" ref={box} data-seen={seen ? '' : undefined}>
        {found.map((f) => (
          <li key={f.kind + f.key}>
            <button type="button" className="pm-panel" onClick={() => onOpen(f.key)}>
              <svg viewBox={`0 0 ${W} ${H}`} aria-hidden><Picture f={f} t={byKey.get(f.key)!} tracks={byKey} b={b} /></svg>
              <Words f={f} t={byKey.get(f.key)!} tracks={byKey} b={b} points={points} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
