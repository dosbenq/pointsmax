'use client'

import { useMemo, useState } from 'react'
import { categoryOf, type CategoryId } from '@/lib/money/payees'
import type { Month } from '@/lib/money/model'
import { monthName } from '@/lib/money/dates'
import { Amount } from '../amount'
import { categoryColour, PARTS, partColour, type PartId } from '../look'
import { percent } from '../words'
import { useSize } from './kit'
import { useWords, type Words } from '../region'

interface End {
  id: string
  part: PartId
  name: string
  colour: string
  value: number
}
interface Placed extends End {
  /** Where the band leaves the part, and where it lands. */
  from: number
  y: number
  h: number
}

/** The picture's height when the names on the right do not need more. */
const TALL = 268
const GAP = 12
const ROW = 24
const BAR = 12
const LABELS = 196

/** What the month's four parts come to. What was left is never below nothing. */
export const partsOf = (m: Month): Record<PartId, number> => ({ planned: Math.max(0, m.planned), everyday: Math.max(0, m.everyday), invested: Math.max(0, m.invested), left: Math.max(0, m.in - m.out - m.invested) })

/** The bands' ends on the right: the biggest categories by name, the rest of each part together. */
function endsOf(m: Month, write: Words): End[] {
  const value = partsOf(m)
  return PARTS.flatMap(({ id, name }): End[] => {
    if (!value[id]) return []
    if (id === 'invested' || id === 'left') return [{ id, part: id, name, colour: partColour(id), value: value[id] }]
    const own = m.categories.filter((c) => c.spent > 0 && categoryOf(c.id).group === id).sort((a, b) => b.spent - a.spent)
    const most = id === 'planned' ? 3 : 4
    const shown = own.length > most + 1 ? own.slice(0, most) : own
    const rest = own.slice(shown.length)
    const quiet: CategoryId = 'other'
    return [
      ...shown.map((c): End => ({ id: c.id, part: id, name: write.category(c.id), colour: categoryColour(c.id), value: c.spent })),
      ...(rest.length ? [{ id: `${id}-rest`, part: id, name: `${rest.length} smaller`, colour: categoryColour(quiet), value: rest.reduce((n, c) => n + c.spent, 0) }] : []),
    ]
  })
}

const band = (x0: number, a: number, x1: number, b: number, h0: number, h1: number): string => {
  const mid = (x0 + x1) / 2
  return `M${x0},${a}C${mid},${a} ${mid},${b} ${x1},${b}V${b + h1}C${mid},${b + h1} ${mid},${a + h0} ${x0},${a + h0}Z`
}

/** Where every band starts and lands, in pixels down the picture. */
function layOut(m: Month, write: Words) {
  const v = partsOf(m)
  const list = endsOf(m, write)
  const all = PARTS.reduce((n, p) => n + v[p.id], 0) || 1
  const used = PARTS.filter((p) => v[p.id] > 0)
  const scale = (TALL - GAP * (used.length - 1)) / all
  let y = 0
  const at = new Map<PartId, { y: number; h: number }>()
  for (const p of used) {
    at.set(p.id, { y, h: Math.max(2, v[p.id] * scale) })
    y += Math.max(2, v[p.id] * scale) + GAP
  }
  // Every end keeps room for its name, however thin its band.
  let top = 0
  const gone = new Map<PartId, number>()
  // A refund can leave a part smaller than the payments in it: its bands then share the height it has.
  const sums = new Map(used.map((p) => [p.id, list.filter((e) => e.part === p.id).reduce((n, e) => n + e.value, 0)]))
  const placed = list.map((e): Placed => {
    const fit = e.value * scale * (v[e.part] / sums.get(e.part)!)
    const h = Math.max(2, fit)
    const slot = Math.max(ROW, h + 4)
    const from = at.get(e.part)!.y + (gone.get(e.part) ?? 0)
    gone.set(e.part, (gone.get(e.part) ?? 0) + fit)
    const out = { ...e, from, y: top + (slot - h) / 2, h }
    top += slot
    return out
  })
  return { ends: placed, parts: used.map((p) => ({ ...p, ...at.get(p.id)! })), height: Math.max(TALL, top), total: all, over: Math.max(0, m.out + m.invested - m.in) }
}

/** Where a month's money went: what came in on the left, flowing to what it became. As thick as the rupees in it. */
export function Flow({ m }: { m: Month }) {
  const [box, { w }] = useSize<HTMLDivElement>()
  const write = useWords()
  const [on, setOn] = useState<string | null>(null)
  const value = partsOf(m)
  const wide = w >= 520
  const { ends, parts, height, total, over } = useMemo(() => layOut(m, write), [m, write])
  const tall = wide ? height : TALL

  const one = ends.find((e) => e.id === on)
  const part = PARTS.find((p) => p.id === on)
  const biggest = ends.filter((e) => !e.id.endsWith('-rest')).sort((a, b) => b.value - a.value)[0]
  const verb = biggest?.id === 'invested' ? 'was invested' : `went on ${biggest?.name.toLowerCase()}`
  const inBar = (parts.at(-1)?.y ?? 0) + (parts.at(-1)?.h ?? 0)
  const right = wide ? w - LABELS : w - BAR
  const middle = wide ? Math.round(right * 0.46) : right
  const lit = (e: { id: string; part: PartId }) => !on || on === e.id || on === e.part
  const litPart = (id: PartId) => !on || on === id || one?.part === id

  return (
    <div className="mflow">
      <p className="mo-read" aria-live="polite">
        {one && !part ? <><strong>{one.name}</strong> took <Amount paise={one.value} />{one.value <= total ? `, ${percent(one.value / total, 0)} of the money that moved in ${monthName(m.month)}` : ''}.</>
          : part ? <><strong>{part.name}</strong> came to <Amount paise={value[part.id]} />, {percent(value[part.id] / total, 0)} of the money that moved in {monthName(m.month)}.</>
            : !biggest ? 'Nothing moved this month.'
              : over > 0 || !m.in ? <>{m.in ? <><Amount paise={m.in} /> came in, and more went out. </> : null}The most, <Amount paise={biggest.value} />, {verb}.</>
                : <><Amount paise={m.in} /> came in. {biggest.id === 'left' ? <><Amount paise={biggest.value} /> of it was left over, more than went on any one thing.</> : <>The biggest part, <Amount paise={biggest.value} />, {verb}.</>}</>}
      </p>
      <div className="mflow__pic" ref={box} style={{ height: tall }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOn(null) }}>
        {w ? (
          <svg width={w} height={tall} aria-hidden>
            <rect x="0" y="0" width={BAR} height={Math.max(2, inBar)} rx="4" fill="rgb(var(--pm-hero))" />
            {parts.map((p) => {
              const share = inBar / parts.reduce((n, x) => n + x.h, 0)
              const before = parts.slice(0, parts.indexOf(p)).reduce((n, x) => n + x.h, 0)
              return <path key={p.id} d={band(BAR, before * share, middle, p.y, p.h * share, p.h)} fill={partColour(p.id)} opacity={litPart(p.id) ? 0.38 : 0.1} onPointerEnter={() => setOn(p.id)} onClick={() => setOn(p.id)} />
            })}
            {wide ? ends.map((e) => <path key={e.id} d={band(middle + BAR, e.from, right - BAR, e.y, Math.max(1.5, e.h), e.h)} fill={partColour(e.part)} opacity={lit(e) ? 0.3 : 0.07} onPointerEnter={() => setOn(e.id)} onClick={() => setOn(e.id)} />) : null}
            {parts.map((p) => <rect key={p.id} x={middle} y={p.y} width={BAR} height={p.h} rx={Math.min(4, p.h / 2)} fill={partColour(p.id)} opacity={litPart(p.id) ? 1 : 0.3} onPointerEnter={() => setOn(p.id)} />)}
            {wide ? ends.map((e) => <rect key={e.id} x={right - BAR} y={e.y} width={BAR} height={e.h} rx={Math.min(4, e.h / 2)} fill={e.colour} opacity={lit(e) ? 1 : 0.3} />) : null}
          </svg>
        ) : null}
        {wide ? (
          <ul className="mflow__names" style={{ left: right + 10 }}>
            {ends.map((e) => <li key={e.id} style={{ top: e.y + e.h / 2 }} data-quiet={lit(e) ? undefined : ''} onPointerEnter={() => setOn(e.id)}><span>{e.name}</span><Amount paise={e.value} /></li>)}
          </ul>
        ) : null}
      </div>
      <div className="mflow__key" role="group" aria-label="The four parts of the month">
        {PARTS.map((p) => (
          <button key={p.id} type="button" aria-pressed={on === p.id} data-quiet={litPart(p.id) ? undefined : ''} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOn(p.id) }} onFocus={() => setOn(p.id)} onBlur={() => setOn(null)} onClick={() => setOn(p.id)}>
            <span><i style={{ background: partColour(p.id) }} aria-hidden />{p.name}</span>
            <strong><Amount paise={value[p.id]} /></strong>
          </button>
        ))}
      </div>
      {over > 0 && m.in > 0 ? <p className="mo-bar__over">Together that is <Amount paise={over} /> more than came in this month.</p> : null}
    </div>
  )
}
