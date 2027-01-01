'use client'

import { useState } from 'react'
import { monthName, monthShort } from '@/lib/money/dates'
import type { Money, Month } from '@/lib/money/model'
import { Amount, useHidden } from './amount'
import { monthYear, percent } from './words'
import { Flow } from './viz/Flow'
import { Pace } from './viz/Pace'
import { useRegion, useWords } from './region'

/**
 * The year as twelve columns, and how a month is chosen. On the overview, what
 * came in stands above the line and what went out hangs below it; on the
 * spending page, only what went out, in its two parts.
 */
function MonthPicker({ months, chosen, onChoose, both }: { months: Month[]; chosen: string; onChoose(m: string): void; both: boolean }) {
  const write = useWords()
  const hidden = useHidden()
  const [over, setOver] = useState<string | null>(null)
  const most = Math.max(...months.map((m) => (both ? Math.max(m.in, m.out) : m.out)), 1)
  const tall = (n: number) => `${(Math.max(0, n) / most) * 100}%`
  const at = months.find((m) => m.month === (over ?? chosen)) ?? months.at(-1)!
  return (
    <div className="mo-year">
      <p className="mo-year__say"><strong>{monthYear(at.month)}</strong><span>{both ? <><Amount paise={at.in} /> in, <Amount paise={at.out} /> out</> : <><Amount paise={at.out} /> went out</>}</span></p>
      <div className="mo-months" role="group" aria-label="Choose a month" data-both={both ? '' : undefined} onPointerLeave={() => setOver(null)}>
        {months.map((m) => (
          <button key={m.month} type="button" className="mo-month" aria-pressed={m.month === chosen} aria-label={`${monthName(m.month)} ${m.month.slice(0, 4)}${hidden ? '' : `: ${write.spoken(m.out)} out`}`} onClick={() => onChoose(m.month)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(m.month) }}>
            {both ? <span className="mo-month__col" data-way="in" aria-hidden><i style={{ height: tall(m.in) }} /></span> : null}
            <span className="mo-month__col" data-way="out" aria-hidden><i data-part="everyday" style={{ height: tall(m.everyday) }} /><i data-part="planned" style={{ height: tall(m.planned) }} /></span>
            <span className="mo-month__name" aria-hidden>{monthShort(m.month)[0]}<span>{monthShort(m.month).slice(1)}</span></span>
          </button>
        ))}
      </div>
      <ul className="mo-key">{both ? <li><i data-way="in" aria-hidden />Came in</li> : null}<li><i data-part="planned" aria-hidden />Bills, rent, trips</li><li><i data-part="everyday" aria-hidden />Everyday</li></ul>
    </div>
  )
}

const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>

/** The page's one headline, what this month came to, on the one dark block; under it, the picture that explains it. */
export function MonthHead({ money, months, chosen, partial, onChoose, actions, about, salary, usual, quiet = false, children }: { /** Further down a page that has its own headline: a section, without the dark block. */ quiet?: boolean; money: Money; months: Month[]; chosen: string; partial: boolean; onChoose(m: string): void; actions: React.ReactNode; /** What the page is about: money kept, or money spent. */ about: 'kept' | 'spent'; /** A salary came in this month. */ salary: boolean; /** What a usual month costs. */ usual: number | null; /** More figures on the dark block. */ children?: React.ReactNode }) {
  const { size } = useRegion()
  const at = months.findIndex((m) => m.month === chosen)
  const m = months[at]
  const shown = months.slice(-12)
  const left = m.in - m.out - m.invested
  // Only when it came out of this month's money: savings moved into funds are not this month's doing.
  const working = m.invested > 0 && left >= 0
  const than = usual === null || partial ? null : m.out - usual
  const [Title, SubTitle] = quiet ? (['h2', 'h3'] as const) : (['h1', 'h2'] as const)
  return (
    <section className={quiet ? 'mo-section mo-went' : 'mo-head'} aria-labelledby="mo-h">
      <div className={quiet ? undefined : 'mo-hero-block'}>
        <div className="mo-head__bar">
          <div className="mo-turn">
            <button type="button" aria-label="Earlier month" disabled={at <= 0} onClick={() => onChoose(months[at - 1].month)}><Arrow back /></button>
            <p className="pm-eyebrow">{monthName(m.month)} {m.month.slice(0, 4)}{partial ? ', so far' : ''}</p>
            <button type="button" aria-label="Later month" disabled={at >= months.length - 1} onClick={() => onChoose(months[at + 1].month)}><Arrow /></button>
          </div>
          <div className="mo-head__actions">{actions}</div>
        </div>
        <Title id="mo-h" className={quiet ? 'pm-h1' : 'pm-display'} aria-live="polite">
          {about === 'spent' ? <>You spent <span key={m.month} className="pm-settle"><Amount paise={m.out} /></span></> : working ? <>You put <span key={m.month} className="pm-settle"><Amount paise={m.invested} /></span> {salary ? 'of your salary ' : ''}to work</> : m.kept >= 0 ? <>You kept <span key={m.month} className="pm-settle"><Amount paise={m.kept} /></span></> : <>You spent <span key={m.month} className="pm-settle"><Amount paise={-m.kept} /></span> more than came in</>}
        </Title>
        {about === 'spent' ? <p className="pm-lead">{than !== null && Math.abs(than) >= size(500_00) ? <>That is <Amount paise={Math.abs(than)} /> {than > 0 ? 'more' : 'less'} than a usual month. </> : null}{m.planned > 0 ? <><Amount paise={m.planned} /> went on bills, rent and trips, and <Amount paise={m.everyday} /> on everyday things.</> : 'All of it on everyday things.'}</p> : working ? <p className="pm-lead">That is {percent(m.invested / m.in, 0)} of what came in. Another <Amount paise={left} /> stayed in your bank.</p> : <p className="pm-lead"><Amount paise={m.in} /> came in and <Amount paise={m.out} /> went out.{m.invested > 0 && m.kept > 0 ? <> You invested <Amount paise={m.invested} />.</> : null}</p>}
        {children}
      </div>
      <div className="pm-panel mo-head__panel">
        <div className="mo-head__pic">
          <SubTitle className="pm-h3">{about === 'spent' ? 'How the month built up' : 'Where the money went'}</SubTitle>
          {about === 'spent' ? <Pace key={m.month} money={money} month={m.month} /> : <Flow key={m.month} m={m} />}
        </div>
        {shown.length > 1 ? (
          <div className="mo-head__months">
            <SubTitle className="pm-h3">Your year, month by month</SubTitle>
            <MonthPicker months={shown} chosen={chosen} onChoose={onChoose} both={about === 'kept'} />
          </div>
        ) : null}
      </div>
    </section>
  )
}
