'use client'

import { useState, type FormEvent } from 'react'
import { keptBy, type MonthPlan } from '@/lib/money/month-plan'
import { CATEGORIES, type CategoryId } from '@/lib/money/payees'
import { Amount } from './amount'
import { CategoryIcon } from './look'

const toPaise = (text: string): number => Math.round(Number(text.replace(/[^\d]/g, '')) || 0) * 100
const toField = (paise: number): string => (paise ? (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '')

const FIELDS: { id: keyof MonthPlan; label: string; hint: string; like: string }[] = [
  { id: 'income', label: 'Comes in each month', hint: 'Your pay, after tax', like: '80,000' },
  { id: 'bills', label: 'Rent, bills and loans', hint: 'What is decided ahead', like: '30,000' },
  { id: 'invest', label: 'Invested', hint: 'SIPs, PPF, deposits', like: '15,000' },
  { id: 'everyday', label: 'For everyday things', hint: 'Food, shops, cabs, going out', like: '20,000' },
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
    <div className="mt-plan">
      <div className="mt-plan__bar" aria-hidden>{parts.filter((p) => p.n > 0).map((p) => <i key={p.id} data-part={p.id} style={{ flexGrow: p.n }} />)}</div>
      <dl className="mt-plan__key">{parts.map((p) => <div key={p.id}><dt><i data-part={p.id} aria-hidden />{p.name}</dt><dd><Amount paise={p.n} /></dd></div>)}</dl>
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
  const [text, setText] = useState<Record<keyof MonthPlan, string>>({ income: toField(plan?.income ?? 0), bills: toField(plan?.bills ?? 0), invest: toField(plan?.invest ?? 0), everyday: toField(plan?.everyday ?? 0) })
  const [limits, setLimits] = useState<Partial<Record<CategoryId, string>>>(Object.fromEntries(Object.entries(caps ?? {}).map(([id, n]) => [id, toField(n)])))
  const now: MonthPlan = { income: toPaise(text.income), bills: toPaise(text.bills), invest: toPaise(text.invest), everyday: toPaise(text.everyday) }
  const kept = keptBy(now)
  const ready = now.income > 0 && now.everyday > 0
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!ready) return
    onSave(now, caps ? Object.fromEntries(Object.entries(limits).map(([id, t]) => [id, toPaise(t)]).filter(([, n]) => n)) : undefined)
  }
  return (
    <form className="mt-form" onSubmit={submit}>
      <div className="mt-form__four">
        {FIELDS.map((f, i) => (
          <div key={f.id} className="mo-field">
            <label className="pm-fieldlabel" htmlFor={`plan-${f.id}`}>{f.label}</label>
            <span className="mt-rs"><span aria-hidden>Rs</span><input id={`plan-${f.id}`} className="pm-input pm-input--num" inputMode="numeric" autoComplete="off" autoFocus={i === 0} placeholder={f.like} aria-describedby={`plan-${f.id}-h`} value={text[f.id]} onChange={(e) => setText((t) => ({ ...t, [f.id]: toField(toPaise(e.target.value)) }))} /></span>
            <p id={`plan-${f.id}-h`} className="mo-note">{f.hint}</p>
          </div>
        ))}
      </div>
      <p className="mt-form__say" role="status" data-short={now.income && kept < 0 ? '' : undefined}>{!now.income ? 'Rough numbers are fine. You can change them any time.' : kept < 0 ? <>That is <Amount paise={-kept} /> more than comes in.</> : <>That leaves <strong><Amount paise={kept} /></strong> to keep each month.</>}</p>
      {caps ? (
        <details className="mt-limits" open={Object.keys(caps).length > 0}>
          <summary>Limits by kind, if you want them</summary>
          <div className="mt-limits__list">
            {CATEGORIES.filter((c) => c.group === 'everyday' && c.id !== 'cash').map((c) => (
              <label key={c.id}><CategoryIcon id={c.id} small /><span>{c.name}</span><input className="pm-input pm-input--num" inputMode="numeric" autoComplete="off" aria-label={`${c.name}, rupees a month`} placeholder={usual?.[c.id] ? toField(usual[c.id]!) : 'No limit'} value={limits[c.id] ?? ''} onChange={(e) => setLimits((l) => ({ ...l, [c.id]: toField(toPaise(e.target.value)) }))} /></label>
            ))}
          </div>
          {usual && Object.keys(usual).length ? <p className="mo-note">The grey figures are what you usually spend. An empty box means no limit.</p> : null}
        </details>
      ) : null}
      <div className="mo-form__acts">
        <button className="pm-btn" disabled={!ready}>{save}</button>
        <button type="button" className="pm-btn pm-btn--quiet" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
