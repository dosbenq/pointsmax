'use client'

import { useState, type FormEvent } from 'react'
import type { Money } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { GOOD, goalProgress, growing, netWorth, OWN_KINDS, ownKindName, SLOW, usualMonth, type Goal, type OwnItem, type OwnKind } from '@/lib/money/own'
import type { Portfolio } from '@/lib/money/portfolio'
import { Amount, useHidden } from './amount'
import { axisAmount, axisSteps, inFull, monthYear, percent } from './words'

const toPaise = (text: string): number => Math.round(Number(text.replace(/[^\d.]/g, '')) * 100) || 0
const toField = (paise: number): string => (paise ? (paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '')

function MoneyField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange(v: string): void }) {
  return (
    <div className="mo-field">
      <label className="pm-fieldlabel" htmlFor={id}>{label}</label>
      <input id={id} className="pm-input pm-input--num" inputMode="numeric" autoComplete="off" value={value} onChange={(e) => onChange(toField(toPaise(e.target.value)))} />
    </div>
  )
}

function OwnForm({ item, today, onSave, onCancel, onRemove }: { item: OwnItem | null; today: string; onSave(o: OwnItem): void; onCancel(): void; onRemove?(): void }) {
  const [kind, setKind] = useState<OwnKind>(item?.kind ?? 'epf')
  const [name, setName] = useState(item?.name ?? '')
  const [value, setValue] = useState(toField(item?.value ?? 0))
  const [matures, setMatures] = useState(item?.matures ?? '')
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!toPaise(value)) return
    onSave({ id: item?.id ?? crypto.randomUUID(), kind, name: name.trim() || ownKindName(kind), value: toPaise(value), on: today, matures: kind === 'fd' && matures ? matures : null })
  }
  return (
    <form className="pm-panel mo-form mo-form--row" onSubmit={save}>
      <div className="mo-field"><label className="pm-fieldlabel" htmlFor="own-kind">What it is</label><select id="own-kind" className="pm-input" value={kind} onChange={(e) => setKind(e.target.value as OwnKind)}>{OWN_KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></div>
      <div className="mo-field"><label className="pm-fieldlabel" htmlFor="own-name">Your name for it</label><input id="own-name" className="pm-input" autoComplete="off" value={name} placeholder={ownKindName(kind)} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
      <MoneyField id="own-value" label={kind === 'loan' ? 'Still owed, in rupees' : 'Worth now, in rupees'} value={value} onChange={setValue} />
      {kind === 'fd' ? <div className="mo-field"><label className="pm-fieldlabel" htmlFor="own-end">Matures on</label><input id="own-end" type="date" className="pm-input" value={matures} onChange={(e) => setMatures(e.target.value)} /></div> : null}
      <div className="mo-form__acts">
        <button className="pm-btn pm-btn--sm" disabled={!toPaise(value)}>Save</button>
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={onCancel}>Cancel</button>
        {onRemove ? <button type="button" className="pm-textbtn" onClick={onRemove}>Remove it</button> : null}
      </div>
    </form>
  )
}

function GoalForm({ goal, sources, onSave, onCancel, onRemove }: { goal: Goal | null; sources: { id: string; name: string }[]; onSave(g: Goal): void; onCancel(): void; onRemove?(): void }) {
  const [name, setName] = useState(goal?.name ?? '')
  const [unit, setUnit] = useState<Goal['unit']>(goal?.unit ?? 'amount')
  const [amount, setAmount] = useState(goal?.unit === 'amount' ? toField(goal.target) : '')
  const [months, setMonths] = useState(goal?.unit === 'months' ? String(goal.target) : '6')
  const [by, setBy] = useState(goal?.by ?? '')
  const [from, setFrom] = useState(goal?.from ?? [])
  const target = unit === 'amount' ? toPaise(amount) : Math.min(120, Number(months.replace(/\D/g, '')))
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (target) onSave({ id: goal?.id ?? crypto.randomUUID(), name: name.trim() || (unit === 'months' ? 'Emergency cushion' : 'A goal'), target, unit, by: /^\d{4}-\d{2}$/.test(by) ? by : null, from })
  }
  return (
    <form className="pm-panel mo-form" onSubmit={save}>
      <div className="mo-form--row">
        <div className="mo-field"><label className="pm-fieldlabel" htmlFor="goal-name">What it is for</label><input id="goal-name" className="pm-input" autoComplete="off" value={name} maxLength={60} placeholder={unit === 'months' ? 'Emergency cushion' : 'Down payment on a home'} onChange={(e) => setName(e.target.value)} /></div>
        <div className="mo-field"><label className="pm-fieldlabel" htmlFor="goal-unit">Counted in</label><select id="goal-unit" className="pm-input" value={unit} onChange={(e) => setUnit(e.target.value as Goal['unit'])}><option value="amount">Rupees</option><option value="months">Months of your spending</option></select></div>
        {unit === 'amount' ? <MoneyField id="goal-amount" label="How much, in rupees" value={amount} onChange={setAmount} /> : <div className="mo-field"><label className="pm-fieldlabel" htmlFor="goal-months">How many months</label><input id="goal-months" className="pm-input pm-input--num" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, ''))} /></div>}
        <div className="mo-field"><label className="pm-fieldlabel" htmlFor="goal-by">By (optional)</label><input id="goal-by" type="month" className="pm-input" value={by} onChange={(e) => setBy(e.target.value)} /></div>
      </div>
      <fieldset className="mo-from">
        <legend className="pm-fieldlabel">What counts towards it</legend>
        {sources.map((s) => <label key={s.id}><input type="checkbox" checked={from.includes(s.id)} onChange={(e) => setFrom((f) => (e.target.checked ? [...f, s.id] : f.filter((x) => x !== s.id)))} />{s.name}</label>)}
      </fieldset>
      <div className="mo-form__acts">
        <button className="pm-btn pm-btn--sm" disabled={!target}>Save</button>
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={onCancel}>Cancel</button>
        {onRemove ? <button type="button" className="pm-textbtn" onClick={onRemove}>Remove it</button> : null}
      </div>
    </form>
  )
}

/** Where steady saving could lead, always as a range. */
function WhatIf({ now, usual }: { now: number; usual: number }) {
  const [monthly, setMonthly] = useState<number | null>(null)
  const [years, setYears] = useState(10)
  const hidden = useHidden()
  const put = monthly ?? usual
  const [slow, good] = [growing(now, put, years, SLOW), growing(now, put, years, GOOD)]
  const top = axisSteps(good.at(-1)!).at(-1) || 1
  const [W, H] = [600, 200]
  const at = (list: number[]) => list.map((v, i) => `${(i / years) * W},${H - (v / top) * H}`)
  const paid = Array.from({ length: years + 1 }, (_, i) => now + put * 12 * i)
  return (
    <section className="mo-section" aria-labelledby="mo-if-h">
      <h2 id="mo-if-h" className="pm-h2">If you keep going</h2>
      <p className="mo-say">Your portfolio plus <Amount paise={put} /> a month could be worth between <strong><Amount paise={slow.at(-1)!} /></strong> and <strong><Amount paise={good.at(-1)!} /></strong> in {years} years.</p>
      <div className="pm-panel mo-if">
        <div className="mo-if__set">
          <MoneyField id="if-month" label="Put in each month, in rupees" value={toField(put)} onChange={(v) => setMonthly(toPaise(v))} />
          <div className="pm-chips" role="group" aria-label="For how long">{[5, 10, 15, 20].map((y) => <button key={y} type="button" className="pm-chip" aria-pressed={years === y} onClick={() => setYears(y)}>{y} years</button>)}</div>
        </div>
        <div className="mo-if__chart" aria-hidden>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <line x1="0" x2={W} y1={H} y2={H} />
            <path data-range d={`M${at(good).join('L')}L${at(slow).reverse().join('L')}Z`} />
            <polyline points={at(paid).join(' ')} />
          </svg>
          <span style={{ top: `${(1 - good.at(-1)! / top) * 100}%` }}>{hidden ? '' : axisAmount(good.at(-1)!)}</span>
          <span style={{ top: `${(1 - slow.at(-1)! / top) * 100}%` }}>{hidden ? '' : axisAmount(slow.at(-1)!)}</span>
        </div>
        <p className="mo-note">The band runs from {percent(SLOW, 0)} to {percent(GOOD, 0)} growth a year; the grey line is what you put in, with no growth. Markets can do worse than this band, and prices rise too, so the same rupees will buy less.</p>
      </div>
    </section>
  )
}

const FROM = { portfolio: 'from your holdings statement', bank: 'from your bank statements', typed: 'typed by you' } as const

/** Everything owned, less what is owed, and what it is for. */
export function WorthPage({ state, money, portfolio, today, onChange, actions }: { state: MoneyState; money: Money; portfolio: Portfolio | null; today: string; onChange(next: (s: MoneyState) => MoneyState): void; actions: React.ReactNode }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [goalAt, setGoalAt] = useState<string | null>(null)
  const worth = netWorth(money, portfolio, state.own)
  const all = worth ? [...worth.has, ...worth.owes] : []
  const most = Math.max(...all.map((p) => p.value), 1)
  const month = usualMonth(money)
  const sources = [
    ...(money.accounts.some((a) => a.balance !== null) ? [{ id: 'bank', name: 'Your bank balances' }] : []),
    ...state.own.filter((o) => o.kind !== 'loan').map((o) => ({ id: `o:${o.id}`, name: o.name })),
    ...(portfolio?.positions ?? []).map((p) => ({ id: `h:${p.key}`, name: p.name })),
  ]
  const recent = portfolio?.points.slice(-12).filter((p) => p.added > 0) ?? []
  const usual = recent.length ? Math.round(recent.map((p) => p.added).sort((a, b) => a - b)[recent.length >> 1] / 100_00) * 100_00 : 10_000_00
  const saveOwn = (o: OwnItem) => { onChange((s) => ({ ...s, own: s.own.some((x) => x.id === o.id) ? s.own.map((x) => (x.id === o.id ? o : x)) : [...s.own, o] })); setEditing(null) }
  const saveGoal = (g: Goal) => { onChange((s) => ({ ...s, goals: s.goals.some((x) => x.id === g.id) ? s.goals.map((x) => (x.id === g.id ? g : x)) : [...s.goals, g] })); setGoalAt(null) }
  return (
    <>
      <section className="mo-head" aria-labelledby="mo-w-h">
        <div className="mo-head__top">
          <div className="mo-head__text">
            <p className="pm-eyebrow">Net worth</p>
            <h1 id="mo-w-h" className="pm-display">{worth ? <Amount paise={worth.total} /> : 'What it all comes to'}</h1>
            <p className="pm-lead">{worth ? worth.owes.length ? <>You have <Amount paise={worth.has.reduce((n, p) => n + p.value, 0)} /> and owe <Amount paise={worth.owes.reduce((n, p) => n + p.value, 0)} />.</> : 'Everything below, added up.' : 'Add what no statement covers, such as EPF, PPF or a loan.'}</p>
          </div>
          <div className="mo-head__actions">{actions}</div>
        </div>
        {all.length ? (
          <ul className="pm-panel mo-parts">
            {all.map((p) => {
              const own = p.id.startsWith('o:') ? state.own.find((o) => `o:${o.id}` === p.id)! : null
              return (
                <li key={p.id}>
                  <span className="mo-row__name">{p.name}<span className="mo-row__meta">{inFull(p.asOf)}, {FROM[p.from]}{own?.matures ? `, matures ${inFull(own.matures)}` : ''}</span></span>
                  <span className="mo-parts__bar" aria-hidden><i data-owed={own?.kind === 'loan' ? '' : undefined} style={{ width: `${(p.value / most) * 100}%` }} /></span>
                  <span className="mo-parts__fig"><Amount paise={own?.kind === 'loan' ? -p.value : p.value} /></span>
                  {own ? <button type="button" className="pm-textbtn" aria-label={`Change ${p.name}`} onClick={() => setEditing(own.id)}>Change</button> : <span />}
                </li>
              )
            })}
          </ul>
        ) : null}
        {editing ? <OwnForm key={editing} item={state.own.find((o) => o.id === editing) ?? null} today={today} onSave={saveOwn} onCancel={() => setEditing(null)} onRemove={editing === 'new' ? undefined : () => { onChange((s) => ({ ...s, own: s.own.filter((o) => o.id !== editing), goals: s.goals.map((g) => ({ ...g, from: g.from.filter((f) => f !== `o:${editing}`) })) })); setEditing(null) }} /> : <p className="mo-add-row"><button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setEditing('new')}>Add EPF, PPF, gold, property or a loan</button></p>}
      </section>

      <section className="mo-section" aria-labelledby="mo-goals-h">
        <h2 id="mo-goals-h" className="pm-h2">What it is for</h2>
        <p className="mo-say">{month ? <>A usual month costs you <Amount paise={month} />, so a six-month cushion is <Amount paise={month * 6} />.</> : 'Set a goal and tie holdings to it, and see how far along it is.'}</p>
        {state.goals.length ? (
          <ul className="mo-goals">
            {state.goals.map((g) => {
              const p = goalProgress(g, money, portfolio, state.own, today)
              return (
                <li key={g.id} className="pm-panel">
                  <div className="mo-goals__top"><strong>{g.name}</strong><button type="button" className="pm-textbtn" aria-label={`Change ${g.name}`} onClick={() => setGoalAt(g.id)}>Change</button></div>
                  {p ? (
                    <>
                      <span className="mo-mix__bar" aria-hidden data-track><i style={{ width: `${p.share * 100}%` }} /></span>
                      <p><Amount paise={p.has} /> of <Amount paise={p.needs} />, {percent(p.share, 0)}</p>
                      <p className="mo-note">{p.months !== null ? <>That covers {p.months.toFixed(1)} months of your spending. The goal is {g.target}.</> : p.monthly ? <><Amount paise={p.monthly} /> a month gets there by {monthYear(g.by!)}, before any growth.</> : p.share >= 1 ? 'You are there.' : 'No date set.'}</p>
                    </>
                  ) : <p className="mo-note">This needs three whole months of bank statements, to know what a month costs you.</p>}
                </li>
              )
            })}
          </ul>
        ) : null}
        {goalAt ? <GoalForm key={goalAt} goal={state.goals.find((g) => g.id === goalAt) ?? null} sources={sources} onSave={saveGoal} onCancel={() => setGoalAt(null)} onRemove={goalAt === 'new' ? undefined : () => { onChange((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== goalAt) })); setGoalAt(null) }} /> : <p className="mo-add-row"><button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setGoalAt('new')}>Add a goal</button></p>}
      </section>

      {portfolio ? <WhatIf now={portfolio.total} usual={usual} /> : null}
    </>
  )
}
