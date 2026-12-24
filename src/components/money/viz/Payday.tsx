'use client'

import { useMemo, useState } from 'react'
import type { Money } from '@/lib/money/model'
import { flowOf, payday, type Stream } from '@/lib/money/payday'
import type { Portfolio } from '@/lib/money/portfolio'
import { monthShort } from '@/lib/money/dates'
import { Amount, rupees, useHidden } from '../amount'
import { monthYear, percent, signed } from '../words'
import { kindColour, useSize } from './kit'

const count = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`

const TONE: Record<Stream['kind'], string> = { in: 'rgb(var(--pm-fg-muted))', spent: 'rgb(var(--pm-field))', kept: 'rgb(var(--pm-k-debt))', invested: 'rgb(var(--pm-up))' }

interface Node { id: string; name: string; note: string; colour: string; y: number; h: number }
interface Band { id: string; from: [number, number]; to: [number, number]; colour: string; col: 0 | 1 }

/** Pay beside the market, month by month, and then the way each rupee of it went, down to the holding it bought. */
export function PaydayFlow({ money, p, onOpen }: { money: Money; p: Portfolio; onOpen(key: string): void }) {
  const day = useMemo(() => payday(money, p), [money, p])
  const [month, setMonth] = useState<string | null>(null)
  const [on, setOn] = useState<string | null>(null)
  const [box, { w }] = useSize<HTMLDivElement>()
  const hidden = useHidden()
  const months = useMemo(() => (day ? day.months.slice(Math.max(day.months.length - 12, day.months.findIndex((m) => m.grew !== null))) : []), [day])
  const flow = useMemo(() => flowOf(money, p, month ? [month] : months.map((m) => m.month)), [money, p, month, months])
  if (!day) return null

  const one = months.find((m) => m.month === month)
  const inDays = (paise: number) => Math.round(paise / day.day)
  const [up, down] = [Math.max(4, ...months.map((m) => inDays(m.grew ?? 0))), Math.max(3, ...months.map((m) => -inDays(m.grew ?? 0)))]
  // Whole pixels, so that a day is the same height in every month.
  const each = Math.min(9, Math.max(1, Math.floor(196 / (up + down))))
  const zero = up * each + 24
  const days = inDays(one ? (one.grew ?? 0) : months.reduce((n, m) => n + (m.grew ?? 0), 0))
  const invested = flow.out.find((s) => s.id === 'invested')
  const total = flow.in.reduce((n, s) => n + s.amount, 0) || 1
  const boughtAll = flow.bought.reduce((n, b) => n + b.paid, 0)

  // Three columns: what came in, where it went, and what the invested part bought.
  const wide = w > 760
  const [H, BAR] = [wide ? 430 : 470, 10]
  const gap = 12
  const [x0, x1, x2] = wide ? [0, w * 0.34, w - 210] : [0, w * 0.3, w]
  const lay = (list: { id: string; name: string; note: string; colour: string; size: number }[], room: number, least: number): Node[] => {
    const free = room - gap * Math.max(0, list.length - 1)
    const sum = list.reduce((n, s) => n + s.size, 0) || 1
    // Slivers get the height of their name; the rest share what is left.
    const small = list.filter((s) => (s.size / sum) * free < least)
    const rest = sum - small.reduce((n, s) => n + s.size, 0)
    let y = 0
    return list.map((s) => {
      const h = small.includes(s) ? least : (s.size / (rest || 1)) * (free - small.length * least)
      const node = { ...s, y, h }
      y += h + gap
      return node
    })
  }
  const money_ = (n: number) => (hidden ? '' : rupees(n))
  const ins = lay(flow.in.map((s) => ({ id: s.id, name: s.name, note: money_(s.amount), colour: TONE.in, size: s.amount })), H, 17)
  const outs = lay(flow.out.map((s) => ({ id: s.id, name: s.name, note: `${percent(s.amount / total, 0)}${hidden ? '' : `, ${rupees(s.amount)}`}`, colour: TONE[s.kind], size: s.amount })), H, 17)
  const put = outs.find((n) => n.id === 'invested')
  const top = flow.bought.slice(0, wide ? 8 : 0)
  const holdings = put && top.length ? lay(top.map((b) => ({ id: b.key, name: b.short, note: `${percent(b.paid / boughtAll, 0)} of it, ${signed(b.now / b.paid - 1)} since`, colour: kindColour(b.asset), size: b.paid })), Math.min(H, top.length * 62), 27) : []
  const bands: Band[] = []
  // Everything that came in is one stream by the time it leaves: each part goes out in proportion.
  let from = 0
  const inSum = ins.reduce((n, s) => n + s.h, 0)
  const outSum = outs.reduce((n, s) => n + s.h, 0) || 1
  const spot = (at: number): number => {
    let left = at
    for (const n of ins) {
      if (left <= n.h + 0.01) return n.y + left
      left -= n.h
    }
    return H
  }
  for (const o of outs) {
    const size = (o.h / outSum) * inSum
    bands.push({ id: o.id, from: [spot(from + 0.02), spot(from + size - 0.02)], to: [o.y, o.y + o.h], colour: o.colour, col: 0 })
    from += size
  }
  let taken = 0
  const heldSum = holdings.reduce((n, s) => n + s.h, 0) || 1
  for (const n of holdings) {
    const size = (n.h / heldSum) * put!.h
    bands.push({ id: n.id, from: [put!.y + taken, put!.y + taken + size], to: [n.y, n.y + n.h], colour: n.colour, col: 1 })
    taken += size
  }
  const lit = (id: string) => !on || on === id || (on === 'invested' && holdings.some((n) => n.id === id)) || (id === 'invested' && holdings.some((n) => n.id === on))
  const shape = (b: Band, a: number, z: number) => {
    const m = (a + z) / 2
    return `M${a},${b.from[0]}C${m},${b.from[0]} ${m},${b.to[0]} ${z},${b.to[0]}L${z},${b.to[1]}C${m},${b.to[1]} ${m},${b.from[1]} ${a},${b.from[1]}Z`
  }

  return (
    <section className="mo-section" aria-labelledby="mo-pay">
      <h2 id="mo-pay" className="pm-h2">{one ? <>In {monthYear(`${one.month}-01`)} the market {one.grew === null ? 'is not known' : days >= 0 ? `paid you ${count(days)} of salary` : `took ${count(-days)} of salary`}.</> : days >= 0 ? <>Your holdings earned {days} days of your pay in {months.length} months.</> : <>Your holdings lost {-days} days of your pay in {months.length} months.</>}</h2>
      <p className="mo-sub" aria-live="polite">{one ? <>You were paid <Amount paise={one.pay} />, and your holdings moved by <Amount paise={one.grew ?? 0} plus />.</> : <>Each line is a day of pay, about <Amount paise={Math.round(day.day)} />. Point at a month to follow its money.</>}</p>
      <div className="my__strip" style={{ '--n': months.length, '--zero': `${zero}px`, '--each': `${each}px`, '--rest': each > 2 ? '1px' : '0px', height: (up + down) * each + 52 } as React.CSSProperties} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setMonth(null) }}>
        {months.map((m) => {
          const n = inDays(m.grew ?? 0)
          return (
            <button key={m.month} type="button" data-on={month === m.month ? '' : undefined} aria-pressed={month === m.month} aria-label={`${monthYear(`${m.month}-01`)}: ${m.grew === null ? 'not known' : `${n} days of pay`}`} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setMonth(m.month) }} onClick={() => setMonth(m.month)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setMonth(m.month) }} onBlur={() => setMonth(null)}>
              <i data-way={n < 0 ? 'down' : 'up'} style={{ top: n < 0 ? zero + 2 : zero - n * each - 1, height: Math.abs(n) * each }} />
              <em style={{ top: n < 0 ? zero - n * each + 9 : zero - n * each - 20 }}>{m.grew === null ? '?' : `${n < 0 ? '−' : ''}${Math.abs(n)}`}</em>
            </button>
          )
        })}
      </div>
      <p className="my__names" aria-hidden style={{ '--n': months.length } as React.CSSProperties}>{months.map((m) => <span key={m.month} data-on={month === m.month ? '' : undefined}>{monthShort(`${m.month}-01`)}</span>)}</p>
      <div ref={box} className="my__flow" onPointerLeave={() => setOn(null)}>
        {w ? (
          <svg width={w} height={H} role="group" aria-label="Where your money went">
            {bands.map((b) => <g key={`${b.col}${b.id}`} data-on={on === b.id ? '' : undefined} data-quiet={lit(b.id) ? undefined : ''} onPointerEnter={() => setOn(b.id)}><path className="my-band" style={{ d: `path("${shape(b, b.col ? x1 + BAR : x0 + BAR, b.col ? x2 : x1)}")`, fill: b.colour } as React.CSSProperties} d={shape(b, b.col ? x1 + BAR : x0 + BAR, b.col ? x2 : x1)} /></g>)}
            {ins.map((n) => <g key={n.id}><rect x={x0} y={n.y} width={BAR} height={n.h} rx={2} fill={n.colour} /><text x={x0 + BAR + 10} y={n.y + (n.h < 40 ? 13 : 20)}><tspan>{wide || n.h > 40 ? n.name : ''}</tspan>{n.h > 40 ? <tspan x={x0 + BAR + 10} dy={18}>{n.note}</tspan> : null}</text></g>)}
            {outs.map((n) => <g key={n.id} data-quiet={lit(n.id) ? undefined : ''} onPointerEnter={() => setOn(n.id)}><rect x={x1} y={n.y} width={BAR} height={n.h} rx={2} fill={n.colour} /><text x={x1 + BAR + 10} y={n.y + (n.h < 40 ? n.h / 2 + 4.5 : 20)}><tspan>{n.name}</tspan>{n.h < 40 ? <tspan dx={8}>{n.note}</tspan> : <tspan x={x1 + BAR + 10} dy={18}>{n.note}</tspan>}</text></g>)}
            {holdings.map((n) => <g key={n.id} role="button" tabIndex={0} aria-label={`Open ${n.name}`} data-quiet={lit(n.id) ? undefined : ''} onPointerEnter={() => setOn(n.id)} onClick={() => onOpen(n.id)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(n.id) }}><rect x={x2} y={n.y} width={BAR} height={n.h} rx={2} fill={n.colour} /><text x={x2 + BAR + 10} y={n.y + n.h / 2 - 4}><tspan>{n.name}</tspan><tspan x={x2 + BAR + 10} dy={16}>{n.note}</tspan></text></g>)}
          </svg>
        ) : null}
      </div>
      <p className="mo-note">{invested && holdings.length ? 'How the invested part was shared out comes from your holdings statements, which list what you bought; the rest comes from your bank.' : 'From your bank statements.'} The market’s part is price growth on what you already held.</p>
    </section>
  )
}
