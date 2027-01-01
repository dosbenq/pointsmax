'use client'

import { useMemo, useState } from 'react'
import { addDays, monthName } from '@/lib/money/dates'
import type { Money } from '@/lib/money/model'
import { Amount, useHidden } from '../amount'
import { CategoryIcon } from '../look'
import { axisSteps } from '../words'
import { useSize } from './kit'
import { Scrub } from './Scrub'
import { useRegion, useWords } from '../region'

const H = 236
const PAD = { left: 4, right: 14, top: 14, bottom: 24 }
const DAYS = 31

const daysIn = (month: string): number => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()
const nth = (n: number): string => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

/** Everyday money added up day by day, for one month. It stops where the statements do. */
function runOf(money: Money, month: string): number[] {
  const out: number[] = []
  let sum = 0
  // A month with only payments added by hand runs to the last of them.
  const end = month > money.last.slice(0, 7) ? (money.rows.at(-1)?.date ?? money.last) : money.last
  for (let i = 0; i < daysIn(month); i++) {
    const day = addDays(`${month}-01`, i)
    if (day > end) break
    // A refund bigger than the day's spending still counts, as it does in the month's own figure.
    sum -= (money.byDay.get(day) ?? []).filter((r) => r.group === 'everyday').reduce((n, r) => n + r.amount, 0)
    out.push(Math.max(0, sum))
  }
  return out
}

const middle = (list: number[]): number => {
  const v = [...list].sort((a, b) => a - b)
  const i = v.length >> 1
  return v.length % 2 ? v[i] : (v[i - 1] + v[i]) / 2
}

/** Everyday spending as it built up through the month, against the other months and the usual one. */
export function Pace({ money, month }: { money: Money; month: string }) {
  const write = useWords()
  const { size } = useRegion()
  const [box, { w }] = useSize<HTMLDivElement>()
  const [at, setAt] = useState<number | null>(null)
  const hidden = useHidden()
  const { mine, others, usual } = useMemo(() => {
    const runs = money.months.map((m) => ({ month: m.month, run: runOf(money, m.month) }))
    const rest = runs.filter((r) => r.month !== month && r.run.length === daysIn(r.month) && money.covered(`${r.month}-01`)).map((r) => r.run)
    return {
      mine: runs.find((r) => r.month === month)?.run ?? [],
      others: rest,
      // The middle of the other months, day by day. It needs a few of them to mean anything.
      usual: rest.length >= 2 ? Array.from({ length: DAYS }, (_, d) => middle(rest.map((r) => r[Math.min(d, r.length - 1)]))) : null,
    }
  }, [money, month])
  if (!mine.length) return null

  const i = Math.min(at ?? mine.length - 1, mine.length - 1)
  const top = Math.max(...mine, ...others.flatMap((r) => r.at(-1) ?? 0), 1)
  const steps = axisSteps(top, 3).filter((s) => s > 0 && s <= top)
  const x = (d: number) => PAD.left + (d / (DAYS - 1)) * (w - PAD.left - PAD.right)
  const y = (v: number) => H - PAD.bottom - (v / top) * (H - PAD.top - PAD.bottom)
  // Spending happens in steps, on a day, so the line is a stair and not a slope.
  const stair = (run: number[]) => run.map((v, d) => (d ? `H${x(d).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(0)},${y(0)}V${y(v).toFixed(1)}`)).join('')
  const day = `${month}-${String(i + 1).padStart(2, '0')}`
  const diff = usual ? mine[i] - usual[i] : 0
  const paid = (money.byDay.get(day) ?? []).filter((r) => r.group === 'everyday' && r.amount < 0).sort((a, b) => a.amount - b.amount)
  const over = diff > 0
  const words = `By the ${nth(i + 1)} of ${monthName(month)}`

  return (
    <div className="mpace">
      <p className="mo-read">
        <strong>{words}</strong> you had spent <Amount paise={mine[i]} /> on everyday things{usual ? Math.abs(diff) < size(100_00) ? ', the same as usual' : <>, <Amount paise={Math.round(Math.abs(diff))} /> {over ? 'more' : 'less'} than usual</> : null}.
      </p>
      <div className="mpace__pic" ref={box} style={{ height: H }}>
        {w ? (
          <svg width={w} height={H} aria-hidden>
            {steps.map((s) => <g key={s}><line x1={PAD.left} x2={w - PAD.right} y1={y(s)} y2={y(s)} data-grid />{hidden ? null : <text x={PAD.left} y={y(s) - 4}>{write.axisAmount(s)}</text>}</g>)}
            {others.map((r, n) => <path key={n} d={stair(r)} data-line="other" />)}
            {usual ? <path d={stair(usual)} data-line="usual" /> : null}
            <path d={`${stair(mine)}V${y(0)}H${x(0)}Z`} data-area />
            <path d={stair(mine)} data-line="mine" />
            <line x1={x(i)} x2={x(i)} y1={PAD.top - 6} y2={y(0)} data-here />
            {usual ? <circle cx={x(i)} cy={y(usual[i])} r="4" data-dot="usual" /> : null}
            <circle cx={x(i)} cy={y(mine[i])} r="6" data-dot="mine" />
            {[0, 7, 14, 21, 28].map((d) => <text key={d} x={x(d)} y={H - 6} textAnchor={d ? 'middle' : 'start'}>{write.dayShort(`${month}-${String(d + 1).padStart(2, '0')}`)}</text>)}
          </svg>
        ) : null}
        <Scrub count={DAYS} at={i} onAt={(d) => setAt(d === null ? null : Math.min(d, mine.length - 1))} label="Everyday spending, day by day" text={hidden ? words : `${words}, ${write.spoken(mine[i])}`} left={PAD.left} right={PAD.right} />
      </div>
      <div className="mpace__foot">
        <ul className="mo-key"><li><i data-line="mine" aria-hidden />{monthName(month)}</li>{usual ? <li><i data-line="usual" aria-hidden />A usual month</li> : null}{others.length ? <li><i data-line="other" aria-hidden />Your other months</li> : null}</ul>
        <p className="mpace__day">{paid.length ? paid.slice(0, 3).map((r) => <span key={r.id ?? `${r.date}${r.text}${r.amount}`}><CategoryIcon id={r.category} small />{r.payee.name} <Amount paise={-r.amount} /></span>) : <span>No payments on the {nth(i + 1)}</span>}{paid.length > 3 ? <span>and {paid.length - 3} more</span> : null}</p>
      </div>
    </div>
  )
}
