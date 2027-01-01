'use client'

import { useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import { monthName } from '@/lib/money/dates'
import { TYPED, type Money } from '@/lib/money/model'
import { keptBy, thisMonth, usualByCategory, type ThisMonth } from '@/lib/money/month-plan'
import type { MoneyState } from '@/lib/money/money-state'
import { Amount, useHidden } from './amount'
import { categoryColour, CategoryIcon } from './look'
import { PlanBar, PlanForm } from './PlanForm'
import { dayWord, QuickAdd, type ChangeMoney } from './QuickAdd'
import { Scrub } from './viz/Scrub'
import { useRegion, useWords } from './region'

/** The month as a column a day: what each day took, and what each day ahead can take. */
function Days({ now }: { now: ThisMonth }) {
  const write = useWords()
  const [at, setAt] = useState<number | null>(null)
  const hidden = useHidden()
  const even = Math.floor(now.plan.everyday / now.days.length / 100) * 100
  // One expensive day, or a rich last week, should not flatten the rest: it reaches the top and says its figure when pointed at.
  const ahead = now.days.some((x) => x.when === 'ahead') ? (now.known ? now.perDay : even) : 0
  const most = Math.max(even * 1.5, Math.min(even * 3, Math.max(ahead * 1.15, ...now.days.map((x) => x.spent))), 1)
  const tall = (n: number) => `${Math.min(100, (n / most) * 100)}%`
  const d = at === null ? null : now.days[at]
  const said = d ? (d.when === 'ahead' ? `${write.dayName(d.day)}: ${write.spoken(now.perDay)} to spend` : `${write.dayName(d.day)}: ${write.spoken(d.spent)} spent`) : `${monthName(now.month)}, day by day`
  const here = now.days.findIndex((x) => x.when === 'today')
  return (
    <div className="mn-days">
      <p className="mo-read" aria-live="off">{d ? <><strong>{write.dayName(d.day)}</strong>: {d.when === 'ahead' ? now.perDay ? <><Amount paise={now.perDay} /> to spend.</> : 'nothing left for it.' : d.spent ? <><Amount paise={d.spent} /> spent.</> : 'nothing spent.'}</> : <>An even day is <Amount paise={Math.round(even / 100) * 100} />.</>}</p>
      <div className="mn-days__pic">
        <div className="mn-days__cols" aria-hidden>
          <span className="mn-days__even" style={{ bottom: tall(even) }} />
          {now.days.map((x, i) => <i key={x.day} data-when={x.when} data-on={i === at ? '' : undefined}><b style={{ height: x.when === 'ahead' ? tall(now.known ? now.perDay : even) : tall(x.spent) }} data-none={x.when !== 'ahead' && !x.spent ? '' : undefined} /></i>)}
        </div>
        <Scrub count={now.days.length} at={at ?? Math.max(0, here)} onAt={setAt} label={`${monthName(now.month)}, day by day`} text={hidden ? (d ? write.dayName(d.day) : said) : said} left={0} right={0} />
      </div>
      <p className="mn-days__ends" aria-hidden><span>1</span>{here > 2 && here < now.days.length - 3 ? <span style={{ left: `${((here + 0.5) / now.days.length) * 100}%` }}>Today</span> : null}<span>{now.days.length}</span></p>
    </div>
  )
}

/** Everyday spending by kind, each against its limit when it has one. */
function Kinds({ now }: { now: ThisMonth }) {
  const write = useWords()
  if (!now.categories.length) return null
  const most = Math.max(...now.categories.map((c) => c.spent), 1)
  return (
    <ul className="mn-kinds" aria-label="Everyday spending by kind">
      {now.categories.slice(0, 6).map((c) => {
        const over = c.cap !== null && c.spent > c.cap
        return (
          <li key={c.id}>
            <CategoryIcon id={c.id} small />
            <span>{write.category(c.id)}</span>
            <span className="mn-kinds__fig">{over ? <strong><Amount paise={c.spent - c.cap!} /> over</strong> : <Amount paise={c.spent} />}{c.cap !== null && !over ? <small> of <Amount paise={c.cap} /></small> : null}</span>
            <span className="mn-kinds__bar" data-cap={c.cap !== null ? '' : undefined} aria-hidden><i style={{ width: `${Math.min(100, (c.spent / (c.cap ?? most)) * 100)}%`, background: categoryColour(c.id) }} /></span>
          </li>
        )
      })}
    </ul>
  )
}

/** Payments added by hand this month that no statement shows yet. */
function Added({ money, month, today, onChange }: { money: Money; month: string; today: string; onChange: ChangeMoney }) {
  const write = useWords()
  const [all, setAll] = useState(false)
  const rows = money.rows.filter((r) => r.account === TYPED && r.date.startsWith(month)).reverse()
  if (!rows.length) return null
  const remove = (id: string) => {
    onChange((s) => {
      const gone = s.typed.find((t) => t.id === id)
      if (gone) showToast({ text: `Removed ${gone.name}.`, action: { label: 'Undo', onClick: () => onChange((x) => ({ ...x, typed: [...x.typed, gone] })) } })
      return { ...s, typed: s.typed.filter((t) => t.id !== id) }
    })
  }
  return (
    <div className="mn-added">
      <h3>You added</h3>
      <ul>
        {rows.slice(0, all ? undefined : 3).map((r) => (
          <li key={r.id}>
            <CategoryIcon id={r.category} small />
            <span><strong>{r.payee.name}</strong><small>{dayWord(r.date, today, write)}</small></span>
            <Amount paise={r.amount} plus />
            <button type="button" aria-label={`Remove ${r.payee.name}, ${dayWord(r.date, today, write)}`} onClick={() => remove(r.id)}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7L7 17" /></svg></button>
          </li>
        ))}
      </ul>
      {rows.length > 3 ? <button type="button" className="pm-textbtn" onClick={() => setAll((a) => !a)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button> : null}
    </div>
  )
}

/** The overview's one dark block: what can still be spent this month, and the plan it comes from. */
export function Today({ state, money, today, onChange, actions, glance }: { state: MoneyState; money: Money; today: string; onChange: ChangeMoney; actions: React.ReactNode; /** More figures on the dark block. */ glance: React.ReactNode }) {
  const write = useWords()
  const region = useRegion().id
  const now = thisMonth(money, state.plan, state.caps, today, region)
  const [editing, setEditing] = useState(false)
  const month = monthName(today)
  const open = editing || !now
  const form = <PlanForm plan={now?.plan ?? null} caps={state.caps} usual={usualByCategory(money, region)} onSave={(plan, caps) => { onChange((s) => ({ ...s, plan, caps: caps ?? s.caps })); setEditing(false); showToast({ text: 'Your plan is set.' }) }} onCancel={() => setEditing(false)} />
  const over = now !== null && now.left < 0
  const even = now ? Math.floor(now.plan.everyday / now.days.length / 100) * 100 : 0
  return (
    <section className="mo-head mn" aria-labelledby="mn-h">
      <div className="mo-hero-block">
        <div className="mo-head__bar"><p className="pm-eyebrow">{write.dayName(today)}</p><div className="mo-head__actions">{actions}</div></div>
        <h1 id="mn-h" className="pm-display">
          {!now ? 'What can you spend this month?' : over ? <><span className="pm-settle" key={now.left}><Amount paise={-now.left} /></span> over for {month}</> : now.known ? <><span className="pm-settle" key={now.left}><Amount paise={now.left} /></span> left for {month}</> : <><Amount paise={now.plan.everyday} /> for everyday things in {month}</>}
        </h1>
        <p className="pm-lead">
          {!now ? null : over ? <>Everyday spending has passed the <Amount paise={now.plan.everyday} /> set aside for it.{keptBy(now.plan) + now.left > 0 ? <> It comes out of the <Amount paise={keptBy(now.plan)} /> you meant to keep.</> : null}</> : !now.known ? <>About <Amount paise={even} /> a day.</> : now.daysLeft === 1 ? <>Today is the last day.</> : <>That is <strong><Amount paise={now.perDay} /> a day</strong> for the next {now.daysLeft} days.</>}
        </p>
        {glance}
      </div>
      <div className="pm-panel mo-head__panel mn-panel">
        <div className="mo-head__pic mn-main">
          {open ? (
            <>
              <h2 className="pm-h3">{now ? 'Your plan for a month' : 'Plan your month'}</h2>
              {form}
            </>
          ) : (
            <>
              <h2 className="pm-h3">{month}, day by day</h2>
              <Days now={now} />
              <Kinds now={now} />
              <div className="mn-plan__head">
                <h2 className="pm-h3">The plan</h2>
                <button type="button" className="pm-textbtn" onClick={() => setEditing(true)}>Change it</button>
              </div>
              <PlanBar plan={now.plan} />
            </>
          )}
        </div>
        <div className="mn-side">
          <h2 className="pm-h3">Add a payment</h2>
          <QuickAdd state={state} today={today} onChange={onChange} />
          <Added money={money} month={today.slice(0, 7)} today={today} onChange={onChange} />
        </div>
      </div>
    </section>
  )
}
