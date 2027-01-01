'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import type { Money } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { GOOD, goalProgress, growing, netWorth, isOwed, canMature, ownKinds, ownKindName, SLOW, usualMonth, type Goal, type NetWorth, type OwnItem, type OwnKind } from '@/lib/money/own'
import type { Portfolio } from '@/lib/money/portfolio'
import { Amount, useHidden } from './amount'
import { Doorways } from './Doorways'
import { worthColour } from './look'
import { curve, useSize } from './viz/kit'
import { Scrub } from './viz/Scrub'
import { axisSteps, monthYear, percent } from './words'
import { useRegion, useWords } from './region'

const toPaise = (text: string): number => Math.round(Number(text.replace(/[^\d.]/g, '')) * 100) || 0

function MoneyField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange(v: string): void }) {
  const write = useWords()
  return (
    <div className="mo-field">
      <label className="pm-fieldlabel" htmlFor={id}>{label}</label>
      <input id={id} className="pm-input pm-input--num" inputMode="numeric" autoComplete="off" value={value} onChange={(e) => onChange(write.field(toPaise(e.target.value)))} />
    </div>
  )
}

function OwnForm({ item, today, onSave, onCancel, onRemove }: { item: OwnItem | null; today: string; onSave(o: OwnItem): void; onCancel(): void; onRemove?(): void }) {
  const write = useWords()
  const region = useRegion()
  const [kind, setKind] = useState<OwnKind>(item?.kind ?? ownKinds(region.id)[0].id)
  const [name, setName] = useState(item?.name ?? '')
  const [value, setValue] = useState(write.field(item?.value ?? 0))
  const [matures, setMatures] = useState(item?.matures ?? '')
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!toPaise(value)) return
    onSave({ id: item?.id ?? crypto.randomUUID(), kind, name: name.trim() || ownKindName(kind), value: toPaise(value), on: today, matures: canMature(kind) && matures ? matures : null })
  }
  return (
    <form className="pm-panel mo-form mo-form--row" onSubmit={save}>
      <div className="mo-field"><label className="pm-fieldlabel" htmlFor="own-kind">What it is</label><select id="own-kind" className="pm-input" value={kind} onChange={(e) => setKind(e.target.value as OwnKind)}>{ownKinds(region.id).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></div>
      <div className="mo-field"><label className="pm-fieldlabel" htmlFor="own-name">Your name for it</label><input id="own-name" className="pm-input" autoComplete="off" value={name} placeholder={ownKindName(kind)} maxLength={60} onChange={(e) => setName(e.target.value)} /></div>
      <MoneyField id="own-value" label={isOwed(kind) ? `Still owed, in ${region.coin}` : `Worth now, in ${region.coin}`} value={value} onChange={setValue} />
      {canMature(kind) ? <div className="mo-field"><label className="pm-fieldlabel" htmlFor="own-end">Matures on</label><input id="own-end" type="date" className="pm-input" value={matures} onChange={(e) => setMatures(e.target.value)} /></div> : null}
      <div className="mo-form__acts">
        <button className="pm-btn pm-btn--sm" disabled={!toPaise(value)}>Save</button>
        <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={onCancel}>Cancel</button>
        {onRemove ? <button type="button" className="pm-textbtn" onClick={onRemove}>Remove it</button> : null}
      </div>
    </form>
  )
}

function GoalForm({ goal, sources, onSave, onCancel, onRemove }: { goal: Goal | null; sources: { id: string; name: string }[]; onSave(g: Goal): void; onCancel(): void; onRemove?(): void }) {
  const write = useWords()
  const { coin } = useRegion()
  const [name, setName] = useState(goal?.name ?? '')
  const [unit, setUnit] = useState<Goal['unit']>(goal?.unit ?? 'amount')
  const [amount, setAmount] = useState(goal?.unit === 'amount' ? write.field(goal.target) : '')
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
        <div className="mo-field"><label className="pm-fieldlabel" htmlFor="goal-unit">Counted in</label><select id="goal-unit" className="pm-input" value={unit} onChange={(e) => setUnit(e.target.value as Goal['unit'])}><option value="amount">{coin[0].toUpperCase() + coin.slice(1)}</option><option value="months">Months of your spending</option></select></div>
        {unit === 'amount' ? <MoneyField id="goal-amount" label={`How much, in ${coin}`} value={amount} onChange={setAmount} /> : <div className="mo-field"><label className="pm-fieldlabel" htmlFor="goal-months">How many months</label><input id="goal-months" className="pm-input pm-input--num" inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, ''))} /></div>}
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

/** Where steady saving could lead, always as a range. Pointing at a year reads that year. */
function WhatIf({ now, usual }: { now: number; usual: number }) {
  const write = useWords()
  const { coin } = useRegion()
  const [monthly, setMonthly] = useState<number | null>(null)
  const [years, setYears] = useState(10)
  const [at, setAt] = useState<number | null>(null)
  const [box, { w: W }] = useSize<HTMLDivElement>()
  const hidden = useHidden()
  const put = monthly ?? usual
  const [slow, good] = [growing(now, put, years, SLOW), growing(now, put, years, GOOD)]
  const paid = Array.from({ length: years + 1 }, (_, i) => now + put * 12 * i)
  const steps = axisSteps(good.at(-1)!, 3)
  const top = steps.at(-1) || 1
  const [H, floor, end] = [280, 252, W - 8]
  const x = (i: number) => 4 + (i / years) * (end - 4)
  const y = (v: number) => floor - (v / top) * (floor - 16)
  const line = (list: number[]) => curve(list.map((_, i) => x(i)), list.map(y))
  const i = Math.min(at ?? years, years)
  const every = years > 10 ? 5 : years > 5 ? 2 : 1
  return (
    <section className="mo-section" aria-labelledby="mo-if-h">
      <h2 id="mo-if-h" className="pm-h2">If you keep going</h2>
      <p className="mo-say">Your portfolio plus <Amount paise={put} /> a month could be worth between <strong><Amount paise={slow[i]} /></strong> and <strong><Amount paise={good[i]} /></strong> {i ? `in ${i} ${i === 1 ? 'year' : 'years'}` : 'today'}. You would have put in <Amount paise={paid[i] - now} />.</p>
      <div className="pm-panel mo-if">
        <div className="mo-if__set">
          <MoneyField id="if-month" label={`Put in each month, in ${coin}`} value={hidden && monthly === null ? '' : write.field(put)} onChange={(v) => setMonthly(toPaise(v))} />
          <div className="pm-chips" role="group" aria-label="For how long">{[5, 10, 15, 20].map((n) => <button key={n} type="button" className="pm-chip" aria-pressed={years === n} onClick={() => { setYears(n); setAt(null) }}>{n} years</button>)}</div>
        </div>
        <div className="mo-if__chart" ref={box} style={{ height: H }}>
          {W ? (
            <svg width={W} height={H} aria-hidden>
              {steps.filter((s) => s > 0).map((s) => <g key={s}><line x1="4" x2={end} y1={y(s)} y2={y(s)} data-grid />{hidden ? null : <text x="4" y={y(s) - 5}>{write.axisAmount(s)}</text>}</g>)}
              <path data-range d={`${line(good)}V${floor}H4Z`} />
              <path data-base d={`${line(slow)}V${floor}H4Z`} />
              <path data-paid d={`${line(paid)}V${floor}H4Z`} />
              <path data-line="good" d={line(good)} /><path data-line="slow" d={line(slow)} /><path data-line="paid" d={line(paid)} />
              <line x1={x(i)} x2={x(i)} y1="8" y2={floor} data-here />
              <circle cx={x(i)} cy={y(good[i])} r="6" data-dot="good" /><circle cx={x(i)} cy={y(slow[i])} r="5" data-dot="slow" /><circle cx={x(i)} cy={y(paid[i])} r="4" data-dot="paid" />
              {Array.from({ length: years + 1 }, (_, n) => n).filter((n) => n % every === 0).map((n) => <text key={n} x={x(n)} y={H - 6} textAnchor={n === 0 ? 'start' : n === years ? 'end' : 'middle'}>{n ? `${n} yr` : 'Now'}</text>)}
            </svg>
          ) : null}
          <Scrub count={years + 1} at={i} onAt={setAt} label="Year by year" text={hidden ? `Year ${i}` : `Year ${i}: ${write.axisAmount(slow[i])} to ${write.spoken(good[i])}`} left={4} right={8} />
        </div>
        <ul className="mo-key"><li><i data-if="good" aria-hidden />A good stretch, {percent(GOOD, 0)} a year</li><li><i data-if="slow" aria-hidden />A slow one, {percent(SLOW, 0)} a year</li><li><i data-if="paid" aria-hidden />What you have and put in, no growth</li></ul>
        <p className="mo-note">Markets can do worse than this.</p>
      </div>
    </section>
  )
}

/** Everything owned as one block, cut into what it is made of; under it, how much of it is owed. */
function WorthBlocks({ worth, on, onOver }: { worth: NetWorth; on: string | null; onOver(id: string | null): void }) {
  const has = worth.has.reduce((n, p) => n + p.value, 0) || 1
  const owed = worth.owes.reduce((n, p) => n + p.value, 0)
  const at = [...worth.has, ...worth.owes].find((p) => p.id === on)
  return (
    <div className="mo-blocks" onPointerLeave={(e) => { if (e.pointerType === 'mouse') onOver(null) }}>
      <p className="mo-read" aria-live="polite">{at ? <><strong>{at.name}</strong>: <Amount paise={at.value} />, {worth.owes.includes(at) ? 'to be paid back out of what you own' : `${percent(at.value / has, 0)} of what you own`}.</> : worth.has.length > 1 ? <>The biggest part is <strong>{worth.has[0].name.toLowerCase()}</strong>, {percent(worth.has[0].value / has, 0)} of what you own.</> : <><strong>{worth.has[0].name}</strong> is all of it so far.</>}</p>
      <div className="mo-blocks__row" aria-hidden>
        {worth.has.map((p) => <span key={p.id} data-kind={p.kind} data-quiet={on && on !== p.id ? '' : undefined} style={{ flexGrow: p.value / has, background: worthColour(p.kind) }} onPointerEnter={() => onOver(p.id)}><b>{p.name}</b><em>{percent(p.value / has, 0)}</em></span>)}
      </div>
      {owed ? <div className="mo-blocks__own" aria-hidden><span style={{ flexGrow: Math.max(0, has - owed) }}>Yours</span><span data-owed style={{ flexGrow: owed }} onPointerEnter={() => onOver(worth.owes[0].id)} /></div> : null}
    </div>
  )
}

/** A cushion counted in months: a square each, and a line where the goal is. */
function Months({ has, goal }: { has: number; goal: number }) {
  const squares = Math.min(24, Math.max(goal, Math.ceil(has)))
  return <span className="mo-squares" aria-hidden>{Array.from({ length: squares }, (_, i) => <i key={i} data-extra={i >= goal ? '' : undefined}><b style={{ width: `${Math.max(0, Math.min(1, has - i)) * 100}%` }} /></i>)}</span>
}

/** The kinds that have a calculator of their own. */
const PLAN: Partial<Record<OwnKind, string>> = { ppf: 'ppf', nps: 'nps', epf: 'epf', fd: 'fd', '401k': 'k401', ira: 'ira', hsa: 'hsa', '529': 'c529', savings: 'save', cd: 'save', mortgage: 'loan' }

const FROM = { portfolio: 'from your holdings statement', bank: 'from your bank statements', typed: 'typed by you' } as const

/** Everything owned, less what is owed, and what it is for. */
export function WorthPage({ state, money, portfolio, today, onChange, actions, example }: { example: boolean; state: MoneyState; money: Money; portfolio: Portfolio | null; today: string; onChange(next: (s: MoneyState) => MoneyState): void; actions: React.ReactNode }) {
  const write = useWords()
  const region = useRegion()
  const { base } = region
  const us = region.id === 'us'
  const [editing, setEditing] = useState<string | null>(null)
  const [goalAt, setGoalAt] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const worth = netWorth(money, portfolio, state.own, region.id)
  const all = worth ? [...worth.has, ...worth.owes] : []
  const month = usualMonth(money)
  const bank = worth?.has.find((p) => p.kind === 'bank')?.value ?? 0
  const sources = [
    ...(money.accounts.some((a) => a.balance !== null) ? [{ id: 'bank', name: 'Your bank balances' }] : []),
    ...state.own.filter((o) => !isOwed(o.kind)).map((o) => ({ id: `o:${o.id}`, name: o.name })),
    ...(portfolio?.positions ?? []).map((p) => ({ id: `h:${p.key}`, name: p.name })),
  ]
  const recent = portfolio?.points.slice(-12).filter((p) => p.added > 0) ?? []
  const usual = recent.length ? Math.round(recent.map((p) => p.added).sort((a, b) => a - b)[recent.length >> 1] / region.size(100_00)) * region.size(100_00) : region.size(10_000_00)
  const saveOwn = (o: OwnItem) => { onChange((s) => ({ ...s, own: s.own.some((x) => x.id === o.id) ? s.own.map((x) => (x.id === o.id ? o : x)) : [...s.own, o] })); setEditing(null) }
  const saveGoal = (g: Goal) => { onChange((s) => ({ ...s, goals: s.goals.some((x) => x.id === g.id) ? s.goals.map((x) => (x.id === g.id ? g : x)) : [...s.goals, g] })); setGoalAt(null) }
  return (
    <>
      <section className="mo-head" aria-labelledby="mo-w-h">
        <div className="mo-hero-block" data-alone={all.length ? undefined : ''}>
          <div className="mo-head__bar"><p className="pm-eyebrow">Net worth</p><div className="mo-head__actions">{actions}</div></div>
          <h1 id="mo-w-h" className="pm-display">{worth ? <Amount paise={worth.total} /> : 'What it all comes to'}</h1>
          <p className="pm-lead">{worth ? null : us ? 'Add a 401(k), an IRA, a home or a loan.' : 'Add EPF, PPF, gold or a loan.'}</p>
          {worth ? (
            <dl className="mo-glance">
              <div><dt className="mo-glance__name">You own</dt><dd><strong><Amount paise={worth.has.reduce((n, p) => n + p.value, 0)} /></strong><span className="mo-glance__note">in {worth.has.length} {worth.has.length === 1 ? 'place' : 'places'}</span></dd></div>
              <div><dt className="mo-glance__name">You owe</dt><dd><strong>{worth.owes.length ? <Amount paise={worth.owes.reduce((n, p) => n + p.value, 0)} /> : 'Nothing'}</strong><span className="mo-glance__note">{worth.owes.length ? worth.owes.map((p) => p.name).join(', ') : 'that is written here'}</span></dd></div>
              {bank && month ? <div><dt className="mo-glance__name">In the bank</dt><dd><strong><Amount paise={bank} /></strong><span className="mo-glance__note">{(bank / month).toFixed(1)} months of your usual spending</span></dd></div> : null}
            </dl>
          ) : null}
        </div>
        {worth && all.length ? (
          <div className="pm-panel mo-head__panel mo-head__panel--one">
            {worth.has.length ? <WorthBlocks worth={worth} on={over} onOver={setOver} /> : null}
            <ul className="mo-parts" onPointerLeave={() => setOver(null)}>
              {all.map((p) => {
                const own = p.id.startsWith('o:') ? state.own.find((o) => `o:${o.id}` === p.id)! : null
                const owed = worth.owes.includes(p)
                return (
                  <li key={p.id} data-on={over === p.id ? '' : undefined} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(p.id) }}>
                    <i className="mo-parts__dot" data-owed={owed ? '' : undefined} style={owed ? undefined : { background: worthColour(p.kind) }} aria-hidden />
                    <span className="mo-row__name">{p.name}<span className="mo-row__meta">{write.inFull(p.asOf)}, {FROM[p.from]}{own?.matures ? `, matures ${write.inFull(own.matures)}` : ''}{own && PLAN[own.kind] ? <Link className="pm-link" href={`${base}/calculators?plan=${PLAN[own.kind]}${example ? '&example=1' : ''}`} aria-label={isOwed(own.kind) ? `What ${p.name} costs` : `What ${p.name} could become`}>{isOwed(own.kind) ? 'What it costs' : 'What it could become'}</Link> : null}</span></span>
                    <span className="mo-parts__fig"><Amount paise={owed ? -p.value : p.value} /></span>
                    {own ? <button type="button" className="pm-textbtn" aria-label={`Change ${p.name}`} onClick={() => setEditing(own.id)}>Change</button> : <span />}
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}
        {editing ? <OwnForm key={editing} item={state.own.find((o) => o.id === editing) ?? null} today={today} onSave={saveOwn} onCancel={() => setEditing(null)} onRemove={editing === 'new' ? undefined : () => { onChange((s) => ({ ...s, own: s.own.filter((o) => o.id !== editing), goals: s.goals.map((g) => ({ ...g, from: g.from.filter((f) => f !== `o:${editing}`) })) })); setEditing(null) }} /> : <p className="mo-add-row"><button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setEditing('new')}>{us ? 'Add a 401(k), an IRA, a home or a loan' : 'Add EPF, PPF, gold, property or a loan'}</button></p>}
      </section>

      <section className="mo-section" aria-labelledby="mo-goals-h">
        <h2 id="mo-goals-h" className="pm-h2">Your goals</h2>
        <p className="mo-say">{month ? <>A usual month costs you <Amount paise={month} />, so a six-month cushion is <Amount paise={month * 6} />.</> : null}</p>
        {state.goals.length ? (
          <ul className="mo-goals">
            {state.goals.map((g) => {
              const p = goalProgress(g, money, portfolio, state.own, today)
              return (
                <li key={g.id} className="pm-panel">
                  <div className="mo-goals__top"><strong>{g.name}</strong><button type="button" className="pm-textbtn" aria-label={`Change ${g.name}`} onClick={() => setGoalAt(g.id)}>Change</button></div>
                  {p ? (
                    <>
                      {p.months !== null ? <Months has={p.months} goal={g.target} /> : <span className="mo-mix__bar" aria-hidden data-track><i style={{ width: `${p.share * 100}%` }} /></span>}
                      {p.share >= 1 ? <p><Amount paise={p.has} />, past your goal of <Amount paise={p.needs} /></p> : <p><Amount paise={p.has} /> of <Amount paise={p.needs} />, {percent(p.share, 0)}</p>}
                      <p className="mo-note">{p.months !== null ? <>That covers {p.months.toFixed(1)} months of your spending. The goal is {g.target}.</> : p.monthly ? <><Amount paise={p.monthly} /> a month gets there by {monthYear(g.by!)}, before any growth.</> : p.share >= 1 ? 'You are there.' : 'No date set.'}</p>
                    </>
                  ) : <p className="mo-note">Needs three whole months of bank statements.</p>}
                </li>
              )
            })}
          </ul>
        ) : null}
        {goalAt ? <GoalForm key={goalAt} goal={state.goals.find((g) => g.id === goalAt) ?? null} sources={sources} onSave={saveGoal} onCancel={() => setGoalAt(null)} onRemove={goalAt === 'new' ? undefined : () => { onChange((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== goalAt) })); setGoalAt(null) }} /> : <p className="mo-add-row"><button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => setGoalAt('new')}>Add a goal</button></p>}
      </section>

      {portfolio ? <WhatIf now={portfolio.total} usual={usual} /> : null}
      <Doorways only="plans" invested={portfolio ? usual : undefined} example={example} />
    </>
  )
}
