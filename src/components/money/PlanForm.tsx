'use client'

import { useState, type FormEvent } from 'react'
import { keptBy, type MonthPlan } from '@/lib/money/month-plan'
import { CATEGORIES, type CategoryId } from '@/lib/money/payees'
import type { RegionId } from '@/lib/money/region'
import { Amount } from './amount'
import { CategoryIcon } from './look'
import { useRegion, useWords } from './region'

const toPaise = (text: string): number => Math.round(Number(text.replace(/[^\d]/g, '')) || 0) * 100

/** `like`: a figure to go by, in rupees and in dollars. */
const FIELDS: { id: keyof MonthPlan; label: string; like: Record<RegionId, string> }[] = [
  { id: 'income', label: 'Comes in a month', like: { in: '80,000', us: '5,200' } },
  { id: 'bills', label: 'Rent, bills and loans', like: { in: '30,000', us: '2,100' } },
  { id: 'invest', label: 'Invested', like: { in: '15,000', us: '600' } },
  { id: 'everyday', label: 'For everyday things', like: { in: '20,000', us: '1,300' } },
]

/** The plan as one bar: what each part takes, and what is left to keep. */
export function PlanBar({ plan }: { plan: MonthPlan }) {
  const kept = keptBy(plan)
  const parts = [
    { id: 'planned', name: 'Bills and rent', n: plan.bills },
    { id: 'everyday', name: 'Everyday', n: plan.everyday },
    { id: 'invested', name: 'Invested', n: plan.invest },
    { id: 'left', name: 'To keep', n: Math.max(0, kept) },
  ]
  return (
    <div className="mn-plan">
      <div className="mn-plan__bar" aria-hidden>{parts.filter((p) => p.n > 0).map((p) => <i key={p.id} data-part={p.id} style={{ flexGrow: p.n }} />)}</div>
      <dl className="mn-plan__key">{parts.map((p) => <div key={p.id}><dt><i data-part={p.id} aria-hidden />{p.name}</dt><dd><Amount paise={p.n} /></dd></div>)}</dl>
    </div>
  )
}

/** Four numbers that make a month's plan, and, for those who want them, limits by kind. */
export function PlanForm({ plan, caps, usual, onSave, onCancel, save = 'Save the plan' }: {
  plan: MonthPlan | null
  /** Left out where there is no room for them: the first time. */
  caps?: Partial<Record<CategoryId, number>>
  usual?: Partial<Record<CategoryId, number>>
  onSave(plan: MonthPlan, caps?: Partial<Record<CategoryId, number>>): void
  onCancel(): void
  save?: string
}) {
  const write = useWords()
  const region = useRegion()
  const [text, setText] = useState<Record<keyof MonthPlan, string>>({ income: write.field(plan?.income ?? 0), bills: write.field(plan?.bills ?? 0), invest: write.field(plan?.invest ?? 0), everyday: write.field(plan?.everyday ?? 0) })
  const [limits, setLimits] = useState<Partial<Record<CategoryId, string>>>(Object.fromEntries(Object.entries(caps ?? {}).map(([id, n]) => [id, write.field(n)])))
  const now: MonthPlan = { income: toPaise(text.income), bills: toPaise(text.bills), invest: toPaise(text.invest), everyday: toPaise(text.everyday) }
  const kept = keptBy(now)
  const ready = now.income > 0 && now.everyday > 0
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!ready) return
    onSave(now, caps ? Object.fromEntries(Object.entries(limits).map(([id, t]) => [id, toPaise(t)]).filter(([, n]) => n)) : undefined)
  }
  return (
    <form className="mn-form" onSubmit={submit}>
      <div className="mn-form__four">
        {FIELDS.map((f, i) => (
          <div key={f.id} className="mo-field">
            <label className="pm-fieldlabel" htmlFor={`plan-${f.id}`}>{f.label}</label>
            <span className="mn-rs"><span aria-hidden>{write.sign}</span><input id={`plan-${f.id}`} className="pm-input pm-input--num" inputMode="numeric" autoComplete="off" autoFocus={i === 0} placeholder={f.like[region.id]} value={text[f.id]} onChange={(e) => setText((t) => ({ ...t, [f.id]: write.field(toPaise(e.target.value)) }))} /></span>
          </div>
        ))}
      </div>
      <p className="mn-form__say" role="status" data-short={now.income && kept < 0 ? '' : undefined}>{!now.income ? null : kept < 0 ? <>That is <Amount paise={-kept} /> more than comes in.</> : <>That leaves <strong><Amount paise={kept} /></strong> to keep each month.</>}</p>
      {caps ? (
        <details className="mn-limits" open={Object.keys(caps).length > 0}>
          <summary>Limits by kind, if you want them</summary>
          <div className="mn-limits__list">
            {CATEGORIES.filter((c) => c.group === 'everyday' && c.id !== 'cash').map((c) => (
              <label key={c.id}><CategoryIcon id={c.id} small /><span>{write.category(c.id)}</span><input className="pm-input pm-input--num" inputMode="numeric" autoComplete="off" aria-label={`${write.category(c.id)}, ${region.coin} a month`} placeholder={usual?.[c.id] ? write.field(usual[c.id]!) : 'No limit'} value={limits[c.id] ?? ''} onChange={(e) => setLimits((l) => ({ ...l, [c.id]: write.field(toPaise(e.target.value)) }))} /></label>
            ))}
          </div>
        </details>
      ) : null}
      <div className="mo-form__acts">
        <button className="pm-btn" disabled={!ready}>{save}</button>
        <button type="button" className="pm-btn pm-btn--quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
