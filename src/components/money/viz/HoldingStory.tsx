'use client'

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { GOOGLE_NEWS_SEARCH_URL } from '@/config/google'
import { averagePaid, purchasesOf, type Behaviours, type Purchase, type Track } from '@/lib/money/insight'
import { addMonths } from '@/lib/money/dates'
import { type Point } from '@/lib/money/portfolio'
import type { RegionId } from '@/lib/money/region'
import type { Trade } from '@/lib/money/trades'
import { Amount, useHidden } from '../amount'
import { axisSteps, inShort, monthYear, percent, signed } from '../words'
import { clamp, curve, kindColour, useSeen, useSize } from './kit'
import { useRegion, useWords } from '../region'

export interface HoldingStoryProps {
  track: Track
  tracks: Track[]
  points: Point[]
  b: Behaviours
  trades: Trade[]
  /** Made-up names lead nowhere, so the example has no links out. */
  example: boolean
  onOpen(key: string): void
  onBack(): void
}

type Look = 'price' | 'market'
const time = (day: string): number => Date.parse(day)

/** A price without its currency, for an axis. */
const priceText = (paise: number, locale: string): string => (paise / 100).toLocaleString(locale, { maximumFractionDigits: paise < 100_00 ? 1 : 0 })

/** One holding, in full: its price against what was paid, and everything its months say about it. */
export function HoldingStory({ track: t, tracks, points, b, trades, example, onOpen, onBack }: HoldingStoryProps) {
  const write = useWords()
  const x = t.position
  const own = b.all.get(t.key)!
  const buys = useMemo(() => purchasesOf(x, trades), [x, trades])
  const paid = useMemo(() => averagePaid(x, trades), [x, trades])
  const [at, setAt] = useState<number | null>(null)
  const [look, setLook] = useState<Look>('price')
  const held = tracks.filter((o) => o.value > 0).sort((p, q) => q.value - p.value)
  const place = held.findIndex((o) => o.key === t.key)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [t.key])

  const list = x.points.filter((p) => p.price > 0)
  const end = list.length - 1
  const here = at ?? end
  const point = list[here]
  const average = paid.line[x.points.indexOf(point)]
  const over = average ? point.price / average - 1 : null
  const i = points.findIndex((p) => p.asOf === point.asOf)
  const rate = t.rates[i]
  const lastAverage = paid.line[x.points.indexOf(list[end])]
  const total = lastAverage ? list[end].price / lastAverage - 1 : 0

  return (
    <article className="mh">
      <nav className="mh__way" aria-label="Holdings">
        <button type="button" className="pm-textbtn" onClick={onBack}>Back to your portfolio</button>
        {place >= 0 && held.length > 1 ? (
          <span>
            <button type="button" className="mh__step" onClick={() => onOpen(held[(place + held.length - 1) % held.length].key)} aria-label={`Larger: ${held[(place + held.length - 1) % held.length].short}`}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path d="M10 3 5 8l5 5" /></svg></button>
            <span>{place + 1} of {held.length}</span>
            <button type="button" className="mh__step" onClick={() => onOpen(held[(place + 1) % held.length].key)} aria-label={`Smaller: ${held[(place + 1) % held.length].short}`}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden><path d="m6 3 5 5-5 5" /></svg></button>
          </span>
        ) : null}
      </nav>

      <PriceStory
        key={t.key}
        t={t}
        list={list}
        average={list.map((p) => paid.line[x.points.indexOf(p)])}
        buys={buys}
        market={list.map((p) => { const j = points.findIndex((q) => q.asOf === p.asOf); return b.market.slice(t.from + 1, j + 1).reduce<number>((n, r) => n * (1 + (r ?? 0)), 1) })}
        marketName={b.marketName}
        look={look}
        at={at}
        onAt={setAt}
        tools={
          t.key === b.marketKey || list.length < 2 ? null : (
            <div className="mp-switch" role="group" aria-label="Show">
              <button type="button" aria-pressed={look === 'price'} onClick={() => setLook('price')}>Price and what you paid</button>
              <button type="button" aria-pressed={look === 'market'} onClick={() => setLook('market')}>Against the market</button>
            </div>
          )
        }
      >
        <p className="pm-eyebrow mh__kind"><i style={{ background: kindColour(t.asset) }} aria-hidden />{write.asset(t.asset)}{x.plan ? `, ${x.plan} plan` : ''}{x.value ? '' : ', sold'}</p>
        <h1 className="pm-h1" tabIndex={-1} ref={title}>{t.short}</h1>
        <p className="mh__worth"><Amount paise={at === null && x.value ? x.value : point.value} />{at === null ? x.value ? null : <span>when you last held it</span> : <span>{write.inFull(point.asOf)}</span>}</p>
        <p className="pm-lead mp-story">
          {at === null ? (
            x.value ? <>{lastAverage ? <>{Math.abs(total) < 0.005 ? 'Level with' : <>{percent(Math.abs(total), 0)} {total < 0 ? 'below' : 'above'}</>} what you paid{paid.exact ? '' : ', counting from your first statement'}. </> : null}{own.below > 0.03 ? <>It is {percent(own.below, 0)} under its high of {monthYear(points[t.prices.indexOf(own.high)].asOf)}.</> : 'It is at or near its highest yet.'}</> : <>You sold this. It {x.gain >= 0 ? 'gained' : 'lost'} <Amount paise={Math.abs(x.gain)} /> while you held it.</>
          ) : (
            <>{rate === null ? 'Where your statements begin' : <>{signed(rate, 1)} that month{b.market[i] !== null && t.key !== b.marketKey ? <>; the market {signed(b.market[i]!, 1)}</> : null}</>}. {over === null ? null : <><Amount paise={Math.round(point.price)} exact={point.price < 1000_00} /> each, {Math.abs(over) < 0.005 ? 'level with' : `${percent(Math.abs(over), 0)} ${over < 0 ? 'below' : 'above'}`} your average.</>}</>
          )}
        </p>
      </PriceStory>

      <div className="mh__grid">
        {buys.length ? <Buys buys={buys} exact={paid.exact} units={x.units} /> : null}
        {own.months >= 3 ? <Months t={t} own={own} b={b} points={points} /> : null}
        {x.value ? <Part t={t} own={own} tracks={tracks} b={b} /> : null}
        {own.months >= 6 ? <BigMonths t={t} b={b} points={points} example={example} /> : null}
        {own.months >= 3 ? <Below t={t} own={own} points={points} /> : null}
        {own.others.length >= 3 ? <Company own={own} tracks={tracks} onOpen={onOpen} /> : null}
      </div>
      {x.splits.length ? <p className="mo-note mo-section">{x.splits.map((s) => `Its shares were split or a bonus was given by ${write.inFull(s.asOf)}: one became ${Number(s.by.toFixed(2))}.`).join(' ')} Earlier prices are shown in today’s shares.</p> : null}
      <p className="mo-note mh__full">{x.name}. {x.isin}. {x.value ? `${x.units.toLocaleString(write.locale, { maximumFractionDigits: 3 })} held.` : ''}</p>
    </article>
  )
}

interface Dot { x: number; y: number; buy: Purchase }

function PriceStory({ t, list, average, buys, market, marketName, look, at, onAt, children, tools }: { t: Track; list: Track['position']['points']; average: (number | null)[]; buys: Purchase[]; market: number[]; marketName: string; look: Look; at: number | null; onAt(i: number | null): void; children: React.ReactNode; tools: React.ReactNode }) {
  const write = useWords()
  const [stage, { w, h }] = useSize<HTMLDivElement>()
  const [words, clear] = useSize<HTMLDivElement>()
  const [buy, setBuy] = useState<number | null>(null)
  const seen = useSeen(stage)
  const hidden = useHidden()
  const id = useId()
  const wide = w >= 900
  const margin = Math.max(0, (w - 1152) / 2) + clamp(w * 0.02 + 12.8, 20, 48)
  const end = list.length - 1
  const before = look === 'price' && buys.some((x) => x.on < list[0].asOf)
  const [left, right, top, floor] = [wide ? (before ? margin + 8 : 0) : 20, wide ? w - margin - 150 : w - 20, wide ? 70 : 24, h - 30]
  const here = at ?? end

  const first = Math.min(time(list[0].asOf), ...(look === 'price' ? buys.map((x) => time(x.on)) : []))
  const last = time(list[end].asOf)
  const px = (d: number) => left + ((d - first) / (last - first || 1)) * (right - left)
  const xs = list.map((p) => px(time(p.asOf)))
  const own = look === 'price' ? list.map((p) => p.price) : list.map((p) => p.price / list[0].price)
  const line = look === 'price' ? average : market
  const all = [...own, ...line.filter((v): v is number => v !== null), ...(look === 'price' ? buys.map((x) => x.price) : [])]
  const [low, high] = [Math.min(...all), Math.max(...all)]
  // The words sit over the upper left; the line is kept out from under them.
  const roof = (() => {
    if (!wide) return top
    const under = Math.max(...own.filter((_, i) => xs[i] < margin + clear.w + 24), ...line.filter((v, i): v is number => v !== null && xs[i] < margin + clear.w + 24), low)
    const room = floor - 16 - (clear.h + 50)
    const share = (under - low) / (high - low || 1)
    return share > 0 ? Math.max(top, floor - 16 - room / share) : top
  })()
  const y = (v: number) => floor - 16 - ((v - low) / (high - low || 1)) * (floor - 16 - roof)
  const ys = own.map(y)
  const path = curve(xs, ys)
  // What was paid changes on the day something is bought, so it moves in steps; the market moves in a line.
  const steps = look === 'price' ? line.map((v, i) => (v === null ? '' : i && line[i - 1] !== null ? `H${xs[i]}V${y(v)}` : `M${xs[i]},${y(v)}`)).join('') : curve(xs, market.map(y))
  const back = look === 'price' ? [...line].map((v, i) => [xs[i], y(v ?? own[i])]).reverse().map(([a, c], i, l) => (i ? `V${c}H${a}` : `L${a},${c}`) + (i === l.length - 1 ? '' : '')).join('') : `L${xs[end]},${y(market[end])}${curve([...xs].reverse(), market.map(y).reverse()).replace(/^M/, 'L')}`
  const region = `${path}${back}Z`
  const lineShape = steps.replace(/^M[^HVLC]*/, '')
  const startLine = `${xs[0]},${y(line[0] ?? own[0])}`
  const dots = look === 'price' ? buys.map((x): Dot => ({ x: px(time(x.on)), y: y(x.price), buy: x })) : []
  const most = Math.max(1, ...buys.map((x) => x.paid))
  const early = dots.filter((d) => d.x < xs[0] - 1)
  const many = dots.length > 16

  const move = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const [mx, my] = [e.clientX - box.left, e.clientY - box.top]
    onAt(xs.reduce((m, v, i) => (Math.abs(v - mx) < Math.abs(xs[m] - mx) ? i : m), 0))
    const near = dots.map((d, i) => ({ i, far: Math.hypot(d.x - mx, d.y - my) })).sort((p, q) => p.far - q.far)[0]
    setBuy(near && near.far < 26 ? near.i : null)
  }
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowLeft: here - 1, ArrowRight: here + 1, Home: 0, End: end }[e.key]
    if (to === undefined) return
    e.preventDefault()
    onAt(clamp(to, 0, end) === end ? null : clamp(to, 0, end))
  }
  const shown = buy === null ? null : dots[buy]
  const ticks = look === 'price' ? axisSteps(high, 5).filter((v) => v >= low && v <= high) : [0.25, 0.5, 1, 1.5, 2, 3, 5, 8].filter((v) => v >= low && v <= high)
  const years = Array.from({ length: Number(list[end].asOf.slice(0, 4)) - new Date(first).getUTCFullYear() + 1 }, (_, i) => new Date(first).getUTCFullYear() + i).map((n) => ({ n, x: px(time(`${n}-01-01`)) })).filter((v) => v.x > (wide ? 24 : 0))

  return (
    <div className="mr mh__hero" data-wide={wide ? '' : undefined}>
      <div className="mr__words" ref={words}>{children}</div>
      {tools ? <div className="mr__tools">{tools}</div> : null}
      <div
        ref={stage}
        className="mr__stage"
        role="slider"
        tabIndex={0}
        aria-label={`${t.short}, month by month. Use the left and right arrow keys.`}
        aria-valuemin={0}
        aria-valuemax={end}
        aria-valuenow={here}
        aria-valuetext={`${inShort(list[here].asOf)}, ${write.sign === '$' ? `$${priceText(list[here].price, write.locale)}` : `${priceText(list[here].price, write.locale)} rupees`} each`}
        onKeyDown={keys}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') { onAt(null); setBuy(null) } }}
      >
        {w ? (
          <svg width={w} height={h} aria-hidden data-seen={seen ? '' : undefined}>
            <defs>
              <clipPath id={`${id}u`}><path d={`M${startLine}${lineShape}V0H${xs[0]}Z`} /></clipPath>
              <clipPath id={`${id}d`}><path d={`M${startLine}${lineShape}V${h}H${xs[0]}Z`} /></clipPath>
            </defs>
            {ticks.map((v) => <g key={v}><line className="mh-grid" x1={0} x2={right} y1={y(v)} y2={y(v)} /></g>)}
            <path d={region} className="mh-over" clipPath={`url(#${id}u)`} />
            <path d={region} className="mh-under" clipPath={`url(#${id}d)`} />
            {early.length ? <path className="mh-early" d={`M${early.map((d) => `${d.x},${d.y}`).join('L')}L${xs[0]},${ys[0]}`} /> : null}
            <path d={steps} className="mh-paid" data-market={look === 'market' ? '' : undefined} />
            <path d={path} pathLength={1} className="mh-price" />
            {shown ? <line className="mh-thread" x1={shown.x} y1={shown.y} x2={xs[end]} y2={ys[end]} data-down={shown.buy.times < 1 ? '' : undefined} /> : null}
            {at === null ? null : <line className="mh-at" x1={xs[here]} x2={xs[here]} y1={Math.min(ys[here], roof) - 8} y2={floor} />}
            {dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={many ? 2.5 + 2 * Math.sqrt(d.buy.paid / most) : 4 + 5 * Math.sqrt(d.buy.paid / most)} className="mh-buy" data-on={buy === i ? '' : undefined} />)}
            <circle cx={xs[here]} cy={ys[here]} r={6} className="mh-now" />
          </svg>
        ) : null}
        {ticks.map((v) => <span key={v} className="mr__tick" style={{ top: y(v), left: wide ? undefined : 'auto', right: wide ? undefined : 8 }} aria-hidden>{look === 'price' ? priceText(v, write.locale) : `${v}×`}</span>)}
        <div className="mr__years" style={{ top: floor + 8 }} aria-hidden>{years.map((v) => <span key={v.n} style={{ left: v.x }}>{v.n}</span>)}</div>
        {wide && w ? (
          <div className="mh__ends" style={{ left: right + 16 }} aria-hidden>
            <span style={{ top: ys[end] - (Math.abs(ys[end] - y(line[end] ?? own[end])) < 34 && ys[end] > y(line[end] ?? own[end]) ? -8 : 0) }}><b>{look === 'price' ? priceText(own[end], write.locale) : t.short}</b>{look === 'price' ? t.value ? 'price now' : 'last price seen' : signed(own[end] - 1)}</span>
            {line[end] === null ? null : <span style={{ top: y(line[end]!) + (Math.abs(ys[end] - y(line[end]!)) < 36 ? (ys[end] <= y(line[end]!) ? 36 : -36) : 0) }}><b>{look === 'price' ? priceText(line[end]!, write.locale) : 'The market'}</b>{look === 'price' ? 'you paid, on average' : `${signed(market[end] - 1)}, ${marketName}`}</span>}
          </div>
        ) : null}
        {shown ? (
          <div className="mr__tip" style={{ transform: `translate(${shown.x + (shown.x > right - 240 ? -14 : 14)}px, ${clamp(shown.y - 90, 4, h - 130)}px)` }} data-flip={shown.x > right - 240 ? '' : undefined}>
            <div>
              <strong>You bought, {shown.buy.exact ? write.inFull(shown.buy.on) : monthYear(shown.buy.on)}</strong>
              <span className="mr__tip-big">{signed(shown.buy.times - 1)}</span>
              <span><Amount paise={shown.buy.paid} /> is now <Amount paise={shown.buy.now} /></span>
              {hidden ? null : <span className="pm-muted">at {write.sign}{write.sign === '$' ? '' : ' '}{priceText(shown.buy.price, write.locale)} each</span>}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

/** Every purchase as a column: what went in, and what it gained or lost since. */
function Buys({ buys, exact, units }: { buys: Purchase[]; exact: boolean; units: number }) {
  const write = useWords()
  const [on, setOn] = useState<number | null>(null)
  const shown = buys.slice(-60)
  const most = Math.max(...shown.map((x) => Math.max(x.paid, x.now)))
  const x = on === null ? null : shown[on]
  const won = shown.filter((y) => y.times >= 1).length
  const best = shown.reduce((p, q) => (q.times > p.times ? q : p))
  return (
    <section className="pm-panel mh__card" data-span="2">
      <h2 className="pm-h3">What each purchase became</h2>
      <p className="mh__say">{x ? <><strong>{exact ? write.inFull(x.on) : monthYear(x.on)}:</strong> <Amount paise={x.paid} /> is now <Amount paise={x.now} />, {signed(x.times - 1)}.</> : shown.length === 1 ? <>One purchase, {signed(best.times - 1)} since.</> : <>{won} of {shown.length} are worth more than you paid. The best was {monthYear(best.on)}, {signed(best.times - 1)}.</>}{units ? '' : ' You have since sold it.'}</p>
      <div className="mh__cols" data-few={shown.length <= 8 ? '' : undefined} onPointerLeave={() => setOn(null)} style={{ '--n': shown.length } as React.CSSProperties}>
        {shown.map((y, i) => (
          <button key={y.on + i} type="button" data-on={on === i ? '' : undefined} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)} aria-label={`${monthYear(y.on)}, ${signed(y.times - 1)}`}>
            {shown.length <= 8 ? <b>{signed(y.times - 1)}</b> : null}
            <i data-way={y.times < 1 ? 'down' : 'up'} style={{ height: `${(Math.abs(y.now - y.paid) / most) * 82}%` }} />
            <i style={{ height: `${(Math.min(y.now, y.paid) / most) * 82}%` }} />
          </button>
        ))}
      </div>
      {shown.length <= 8 ? <p className="mh__names" aria-hidden style={{ '--n': shown.length } as React.CSSProperties}>{shown.map((y, i) => <span key={y.on + i}>{inShort(y.on)}</span>)}</p> : <p className="mh__ends-row" aria-hidden><span>{inShort(shown[0].on)}</span><span>{inShort(shown.at(-1)!.on)}</span></p>}
      <ul className="mo-key"><li><i className="mh-k" />Put in</li><li><i className="mh-k" data-way="up" />Gained since</li>{won < shown.length ? <li><i className="mh-k" data-way="down" />Lost since</li> : null}</ul>
    </section>
  )
}

/** Its months as dots, piled up by how far it moved: the shape of what is usual, and what was not. */
function Months({ t, own, b, points }: { t: Track; own: ReturnType<Behaviours['all']['get']> & object; b: Behaviours; points: Point[] }) {
  const [on, setOn] = useState<number | null>(null)
  const months = t.rates.flatMap((r, i) => (r === null ? [] : [{ i, r }]))
  const most = Math.max(...months.map((m) => Math.abs(m.r)), 0.02)
  const W = 320
  // The width of a pile that leaves room for the largest dots.
  const { step, bins, size } = [0.0025, 0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2].map((step) => {
    const bins = Math.ceil(most / step + 1e-9)
    const count = new Map<number, number>()
    for (const m of months) count.set(Math.floor(m.r / step), (count.get(Math.floor(m.r / step)) ?? 0) + 1)
    return { step, bins, size: Math.min(W / (bins * 2), 132 / Math.max(...count.values())) }
  }).reduce((p, q) => (q.size > p.size ? q : p))
  const piles = new Map<number, number>()
  const dots = [...months].sort((p, q) => p.r - q.r).map((m) => {
    const bin = clamp(Math.floor(m.r / step), -bins, bins - 1)
    const high = piles.get(bin) ?? 0
    piles.set(bin, high + 1)
    return { ...m, bin, high }
  })
  const market = b.all.get(b.marketKey ?? '')?.swing
  const latest = months.at(-1)!.i
  const x = on === null ? null : months.find((m) => m.i === on)!
  return (
    <section className="pm-panel mh__card">
      <h2 className="pm-h3">Its months</h2>
      <p className="mh__say">{x ? <><strong>{monthYear(points[x.i].asOf)}:</strong> {signed(x.r, 1)}{b.market[x.i] !== null && t.key !== b.marketKey ? `, and the market ${signed(b.market[x.i]!, 1)}` : ''}.</> : <>It rose in {own.up} of {own.months}. {own.swing !== null ? <>A usual month moves it {percent(own.swing, own.swing < 0.02 ? 1 : 0)} either way{market && t.key !== b.marketKey && own.swing > market * 1.25 ? `, ${(own.swing / market).toFixed(1)} times the market` : ''}.</> : null}</>}</p>
      <svg viewBox={`0 0 ${W} 160`} className="mh__dots" role="img" aria-label="Its months, piled up by how far it moved" onPointerLeave={() => setOn(null)}>
        <line x1={W / 2} x2={W / 2} y1={4} y2={138} className="mf-axis" />
        {dots.map((m) => <circle key={m.i} cx={W / 2 + (m.bin + 0.5) * (W / (bins * 2))} cy={134 - (m.high + 0.5) * size} r={Math.max(1.5, size / 2 - 0.9)} data-way={m.r < 0 ? 'down' : 'up'} data-on={on === m.i ? '' : undefined} data-latest={m.i === latest ? '' : undefined} onPointerEnter={() => setOn(m.i)} />)}
        <text x={2} y={156}>−{percent(bins * step, step < 0.01 ? 1 : 0)}</text><text x={W / 2} y={156} textAnchor="middle">0</text><text x={W - 2} y={156} textAnchor="end">+{percent(bins * step, step < 0.01 ? 1 : 0)}</text>
      </svg>
    </section>
  )
}

/** How far under its high it was, all along. */
function Below({ t, own, points }: { t: Track; own: { below: number }; points: Point[] }) {
  const [on, setOn] = useState<number | null>(null)
  const [box, { w: W, h }] = useSize<HTMLDivElement>()
  const id = useId()
  const line: { i: number; d: number }[] = []
  let high = 0
  for (let i = t.from; i <= t.to; i++) {
    high = Math.max(high, t.prices[i] ?? 0)
    line.push({ i, d: t.prices[i] ? 1 - t.prices[i]! / high : 0 })
  }
  const deep = line.reduce((p, q) => (q.d > p.d ? q : p))
  const H = h - 20
  const most = Math.max(deep.d, 0.05)
  const steps = [most > 0.45 ? 0.25 : most > 0.18 ? 0.1 : 0.05].flatMap((v) => [v, v * 2, v * 3]).filter((v) => v < most * 1.02)
  const xs = line.map((_, k) => (k / Math.max(1, line.length - 1)) * W)
  const ys = line.map((v) => 6 + (v.d / most) * (H - 14))
  const x = on === null ? null : line[on]
  return (
    <section className="pm-panel mh__card" data-span="2">
      <h2 className="pm-h3">Under its high</h2>
      <p className="mh__say">{x ? <><strong>{monthYear(points[x.i].asOf)}:</strong> {x.d < 0.001 ? 'a new high.' : `${percent(x.d, 0)} under.`}</> : own.below > 0.03 ? <>{percent(own.below, 0)} under now. To get back it has to rise {percent(1 / (1 - own.below) - 1, 0)}. The deepest was {percent(deep.d, 0)}, in {monthYear(points[deep.i].asOf)}.</> : deep.d < 0.01 ? <>It has never fallen far between two statements.</> : <>At or near its highest. The deepest it went was {percent(deep.d, 0)}, in {monthYear(points[deep.i].asOf)}.</>}</p>
      <div ref={box} className="mh__below" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOn(clamp(Math.round(((e.clientX - r.left) / r.width) * (line.length - 1)), 0, line.length - 1)) }} onPointerLeave={() => setOn(null)}>
      {W ? <svg width={W} height={h} role="img" aria-label="How far it was under its highest month end">
        <defs><clipPath id={id}><rect x={0} y={0} width={W} height={H} /></clipPath></defs>
        <g clipPath={`url(#${id})`}><path d={`${curve(xs, ys)}L${W},6L0,6Z`} className="mf-gap" data-deep /><path d={curve(xs, ys)} className="mf-line" data-kind="asleep" /></g>
        <line x1={0} x2={W} y1={6} y2={6} className="mf-axis" />
        {on === null ? null : <><line x1={xs[on]} x2={xs[on]} y1={6} y2={ys[on]} className="mh-at" /><circle cx={xs[on]} cy={ys[on]} r={4.5} className="mf-dot" /></>}
        <text x={0} y={H + 14}>{inShort(points[t.from].asOf)}</text><text x={W} y={H + 14} textAnchor="end">{inShort(points[t.to].asOf)}</text>
        {steps.map((v) => <g key={v}><line x1={0} x2={W} y1={6 + (v / most) * (H - 14)} y2={6 + (v / most) * (H - 14)} className="mh-grid" /><text x={0} y={2 + (v / most) * (H - 14)}>{percent(v, 0)}</text></g>)}
      </svg> : null}
      </div>
    </section>
  )
}

/** What it moves with, on a line from opposite to in step. Each one is a way to that holding. */
function Company({ own, tracks, onOpen }: { own: { others: { key: string; r: number }[] }; tracks: Track[]; onOpen(key: string): void }) {
  const [on, setOn] = useState<string | null>(null)
  const byKey = new Map(tracks.map((o) => [o.key, o]))
  const list = own.others.filter((o) => byKey.get(o.key)!.value > 0)
  const near = list[0]
  const far = list.at(-1)!
  const named = [...new Set([...list.slice(0, 4), ...list.slice(-3)])]
  const at = (r: number) => `${((r + 1) / 2) * 100}%`
  return (
    <section className="pm-panel mh__card">
      <h2 className="pm-h3">What it moves with</h2>
      <p className="mh__say">Closest to {byKey.get(near.key)!.short}{far.r < -0.1 ? <>, and most often opposite {byKey.get(far.key)!.short}</> : far.r < 0.25 ? <>, and hardly at all with {byKey.get(far.key)!.short}</> : null}.</p>
      <div className="mh__line" aria-hidden>{list.map((o) => <i key={o.key} style={{ left: at(o.r), background: kindColour(byKey.get(o.key)!.asset) }} data-on={on === o.key ? '' : undefined} />)}<b /></div>
      <p className="mh__ends-row" aria-hidden><span>Opposite</span><span>Unrelated</span><span>In step</span></p>
      <ul className="mh__near">
        {named.map((o) => <li key={o.key}><button type="button" onClick={() => onOpen(o.key)} onPointerEnter={() => setOn(o.key)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(o.key)} onBlur={() => setOn(null)}><i style={{ background: kindColour(byKey.get(o.key)!.asset) }} aria-hidden /><span>{byKey.get(o.key)!.short}</span><b>{o.r > 0.8 ? 'In step' : o.r > 0.5 ? 'Mostly together' : o.r > 0.2 ? 'A little' : o.r > -0.2 ? 'Unrelated' : 'Opposite'}</b></button></li>)}
      </ul>
    </section>
  )
}

/** Its part of the money, of the swings, and of the gains: three sizes that ought to be alike, and seldom are. */
function Part({ t, own, tracks, b }: { t: Track; own: { risk: number }; tracks: Track[]; b: Behaviours }) {
  const gains = tracks.reduce((n, o) => n + (o.value ? Math.max(0, o.position.gain) : 0), 0)
  const gain = gains ? t.position.gain / gains : 0
  const rows = [
    { name: 'of your money', v: t.share, way: 'kept' },
    { name: own.risk < 0 ? 'of your swings: it steadies them' : 'of your swings', v: own.risk, way: own.risk > t.share * 1.3 ? 'down' : 'kept' },
    { name: gain < 0 ? 'of your gains: it took from them' : 'of your gains', v: gain, way: gain < 0 ? 'down' : 'up' },
  ]
  const most = Math.max(...rows.map((r) => Math.abs(r.v)), 0.01)
  const fall = b.all.get(t.key)!.pull
  return (
    <section className="pm-panel mh__card">
      <h2 className="pm-h3">Its part in the whole</h2>
      <p className="mh__say">{fall !== null && t.key !== b.marketKey ? Math.abs(fall) < 0.1 ? 'It pays little attention to the market.' : fall < 0 ? `When the market falls 10%, it has tended to rise about ${percent(-fall / 10, 0)}.` : `When the market falls 10%, it has tended to fall about ${percent(fall / 10, 0)}.` : 'This is the yardstick for everything else here.'}</p>
      <ul className="mh__part">{rows.map((r) => <li key={r.name}><b>{percent(r.v, Math.abs(r.v) < 0.1 ? 1 : 0)}</b><span>{r.name}</span><i data-way={r.way} style={{ width: `${(Math.abs(r.v) / most) * 100}%` }} aria-hidden /></li>)}</ul>
    </section>
  )
}

const newsFor = (name: string, day: string, region: RegionId): string => {
  const month = day.slice(0, 7)
  return `${GOOGLE_NEWS_SEARCH_URL}?q=${encodeURIComponent(`"${name}" after:${month}-01 before:${addMonths(month, 1)}-08`)}&${region === 'us' ? 'hl=en-US&gl=US&ceid=US:en' : 'hl=en-IN&gl=IN&ceid=IN:en'}`
}

/** The months that did the most, and the way to what happened in them. */
function BigMonths({ t, b, points, example }: { t: Track; b: Behaviours; points: Point[]; example: boolean }) {
  const region = useRegion().id
  const months = t.rates.flatMap((r, i) => (r === null ? [] : [{ i, r, own: t.key === b.marketKey ? r : r - (b.market[i] ?? 0) * (b.all.get(t.key)!.pull ?? 1) }])).sort((p, q) => Math.abs(q.r) - Math.abs(p.r)).slice(0, 5).sort((p, q) => q.i - p.i)
  const most = Math.max(...months.map((m) => Math.abs(m.r)))
  const news = t.asset === 'shares'
  return (
    <section className="pm-panel mh__card" data-span="2">
      <h2 className="pm-h3">The months that mattered</h2>
      <ul className="mh__big">
        {months.map((m) => (
          <li key={m.i}>
            <span className="mh__big-day">{inShort(points[m.i].asOf)}</span>
            <span className="mh__big-bar" aria-hidden><i data-way={m.r < 0 ? 'down' : 'up'} style={{ width: `${(Math.abs(m.r) / most) * 50}%` }} /></span>
            <b>{signed(m.r)}</b>
            <span className="mh__big-why">{t.key === b.marketKey ? 'The market itself' : Math.abs(m.own) > Math.abs(m.r) * 0.6 ? 'Mostly its own news' : 'Mostly the market'}</span>
            {news && !example ? <a className="pm-link" href={newsFor(t.short, points[m.i].asOf, region)} target="_blank" rel="noopener noreferrer">News from then</a> : null}
          </li>
        ))}
      </ul>
      {news && !example ? <p className="mo-note">News opens on Google, which sees the company’s name and nothing else from here.</p> : null}
    </section>
  )
}

