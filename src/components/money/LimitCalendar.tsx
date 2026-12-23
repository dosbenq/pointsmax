'use client'

import { useMemo, useState, type PointerEvent } from 'react'
import { addDays, dayName, monthOf, monthShort } from '@/lib/money/dates'
import { buildCalendar, LIMIT_STEP, type CalendarDay, type DayState, type Money } from '@/lib/money/model'
import { Amount, useHidden } from './amount'

const WORDS: Record<DayState, string> = {
  nothing: 'Nothing spent',
  well: 'Half your limit or less',
  under: 'Within your limit',
  over: 'Over your limit',
  unread: 'No statement for this day',
}
const KEY: DayState[] = ['nothing', 'well', 'under', 'over']
const KEY_WORDS: Record<string, string> = { nothing: 'Nothing spent', well: 'Half or less', under: 'Within', over: 'Over' }

const dayCount = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`

/** The month a week starts, when it is the first of that month on the grid. */
function monthLabels(weeks: (CalendarDay | null)[][]): (string | null)[] {
  let before = ''
  return weeks.map((w, i) => {
    const first = w.find((d) => d !== null)
    if (!first) return null
    const m = monthOf(first.day)
    if (m === before) return null
    before = m
    // A label needs three weeks of room before the grid ends.
    return i > weeks.length - 3 ? null : monthShort(m)
  })
}

function Grid({ weeks, chosen, onPoint, onChoose }: { weeks: (CalendarDay | null)[][]; chosen: string; onPoint(day: string | null): void; onChoose(day: string): void }) {
  const labels = monthLabels(weeks)
  const dayAt = (e: PointerEvent | React.MouseEvent): string | null => (e.target as HTMLElement).closest<HTMLElement>('[data-day]')?.dataset.day ?? null
  return (
    <div className="mo-grid" style={{ '--weeks': weeks.length } as React.CSSProperties} aria-hidden>
      <div className="mo-grid__months">{labels.map((l, i) => (l ? <span key={i} style={{ gridColumn: `${i + 1} / span 3` }}>{l}</span> : null))}</div>
      <div
        className="mo-grid__days"
        onPointerMove={(e) => (e.pointerType === 'mouse' ? onPoint(dayAt(e)) : undefined)}
        onPointerLeave={() => onPoint(null)}
        onClick={(e) => {
          const day = dayAt(e)
          if (day) onChoose(day)
        }}
      >
        {weeks.flatMap((w, i) => w.map((d, j) => (d ? <i key={`${i}-${j}`} data-day={d.day} data-state={d.state} data-on={d.day === chosen ? '' : undefined} style={{ gridColumn: i + 1, gridRow: j + 1 }} /> : null)))}
      </div>
    </div>
  )
}

/** The year, one square a day: kept to the everyday limit, or not. */
export function LimitCalendar({ money, limit, onLimit }: { money: Money; limit: number; onLimit(next: number): void }) {
  const calendar = useMemo(() => buildCalendar(money, limit), [money, limit])
  const [picked, setPicked] = useState<string | null>(null)
  const [under, setUnder] = useState<string | null>(null)
  const hidden = useHidden()
  const days = useMemo(() => new Map(calendar.weeks.flat().flatMap((d) => (d ? [[d.day, d] as const] : []))), [calendar])
  const firstDay = calendar.weeks[0].find((d) => d !== null)!.day
  const chosen = picked && days.has(picked) ? picked : money.last
  const shown = days.get(under ?? chosen) ?? days.get(chosen)!
  const rows = (money.byDay.get(shown.day) ?? []).filter((r) => r.group === 'everyday')
  const share = calendar.readDays ? Math.round((calendar.keptDays / calendar.readDays) * 100) : 0
  const half = calendar.weeks.length / 2
  const running = calendar.now > 0
  return (
    <section className="mo-section" aria-labelledby="mo-lim-h">
      <h2 id="mo-lim-h" className="pm-h2">Your everyday limit</h2>
      <div className="pm-panel mo-limit">
        <div className="mo-limit__top">
          <div className="mo-limit__set">
            <button type="button" className="mo-step-b" aria-label="Lower the limit by Rs 100" disabled={limit <= LIMIT_STEP} onClick={() => onLimit(limit - LIMIT_STEP)}>−</button>
            <p aria-live="polite"><span className="mo-limit__n"><Amount paise={limit} /></span> a day</p>
            <button type="button" className="mo-step-b" aria-label="Raise the limit by Rs 100" onClick={() => onLimit(limit + LIMIT_STEP)}>+</button>
          </div>
          <p className="mo-limit__what">For food, shops, cabs and going out. Rent, bills, trips and investing never count against a day.</p>
          <dl className="mo-figs">
            <div><dt>{running ? 'In a row now' : 'Last run'}</dt><dd>{running ? dayCount(calendar.now) : 'Over'}</dd></div>
            <div><dt>Best run</dt><dd>{dayCount(calendar.best)}</dd></div>
            <div><dt>Days kept</dt><dd>{share}%</dd></div>
          </dl>
        </div>

        <p className="pm-sr">In the year to {dayName(money.last)}, {calendar.keptDays} of {calendar.readDays} days stayed within the limit. Use the buttons below to go through it day by day.</p>
        <div className="mo-cal" data-wide>
          <Grid weeks={calendar.weeks} chosen={chosen} onPoint={setUnder} onChoose={setPicked} />
        </div>
        <div className="mo-cal" data-narrow>
          <Grid weeks={calendar.weeks.slice(0, half)} chosen={chosen} onPoint={setUnder} onChoose={setPicked} />
          <Grid weeks={calendar.weeks.slice(half)} chosen={chosen} onPoint={setUnder} onChoose={setPicked} />
        </div>
        <div className="mo-cal__foot">
          <ul className="mo-key" aria-label="What the squares mean">
            {KEY.map((s) => <li key={s}><i data-state={s} aria-hidden />{KEY_WORDS[s]}</li>)}
          </ul>
          {running ? <p className="mo-goal">{calendar.now >= calendar.best ? 'This is your best run yet.' : `${dayCount(calendar.best - calendar.now + 1).replace(' ', ' more ')} to beat your best run.`}</p> : null}
        </div>

        <div className="mo-day">
          <div className="mo-day__go">
            <button type="button" className="mo-step-b" aria-label="The day before" disabled={chosen <= firstDay} onClick={() => setPicked(addDays(chosen, -1))}>‹</button>
            <button type="button" className="mo-step-b" aria-label="The day after" disabled={chosen >= money.last} onClick={() => setPicked(addDays(chosen, 1))}>›</button>
          </div>
          <div className="mo-day__text" aria-live="polite">
            <p className="mo-day__name">{dayName(shown.day)}</p>
            <p className="mo-day__sum">
              {shown.state === 'nothing' || shown.state === 'unread' ? WORDS[shown.state] : <><Amount paise={shown.spent} />, {WORDS[shown.state].toLowerCase()}</>}
              {rows.length ? <span className="mo-day__rows">{rows.slice(0, 4).map((r) => <span key={r.id}>{r.payee.name}{hidden ? '' : <> <Amount paise={-r.amount} /></>}</span>)}{rows.length > 4 ? <span>and {rows.length - 4} more</span> : null}</span> : null}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
