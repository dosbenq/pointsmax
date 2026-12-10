'use client'

import Link from 'next/link'
import { useId, useState, type CSSProperties } from 'react'
import type { Goal, GoalResult } from '@/lib/guide/calc'
import { formatDate, formatNumber, periodCount, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { accentGroup, programmeAccent } from '@/lib/guide/accents'
import { MAX_GOALS } from '@/lib/guide/store/wallet-state'
import { BoardingPass } from '@/components/ui/BoardingPass'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { IconClose } from '@/components/guide/art/icons/Icon'
import { goalFigures, goalState, REACH_GROUPS } from './model'
import { BalanceField, parseBalance } from './Contents'
import { GROUP_LABEL } from './ReadBand'

function cardName(slug: string) {
  return data.card(slug)?.name ?? slug
}

function verdict(g: GoalResult): string {
  const p = data.programme(g.goal.programme)
  const unit = unitWord(p?.kind ?? 'airline')
  const st = goalState(g)
  const alone = g.periodsAlone
  const span = alone && alone.period ? periodCount(alone.periods, alone.period) : null
  switch (st.kind) {
    case 'no-route':
      return `No card in this wallet reaches ${p?.name ?? 'this programme'} with a number.`
    case 'plan-only': {
      const first = g.plan[0]
      const card = first ? data.card(first.card) : null
      if (!first || !card) return ''
      return `${card.name} would send ${formatNumber(first.points)} ${card.pointsName}. ${st.fitsThisPeriod ? 'That fits within this year’s caps.' : span ? `The caps spread that over ${span}.` : ''}`
    }
    case 'reached':
      return 'The balances cover it, within this year’s caps.'
    case 'short-cap':
      return `The caps let ${formatNumber(g.miles)} ${unit} through this year, ${formatNumber(st.shortfall)} short.${span && alone ? ` On ${cardName(alone.card)} alone the whole goal takes ${span}.` : ''}`
    case 'short-balance':
      return `${formatNumber(st.shortfall)} ${unit} short: the balances run out first.`
  }
}

function GoalPass({ g, index, editable, label, onRemove, onTarget }: { g: GoalResult; index: number; editable: boolean; label: string | null; onRemove: () => void; onTarget: (t: number) => void }) {
  const p = data.programme(g.goal.programme)
  if (!p) return null
  const st = goalState(g)
  const unit = unitWord(p.kind)
  const { percent: pct, afterDelta } = goalFigures(g)
  const after = g.afterChange
  const status = st.kind === 'reached' ? 'Covered' : st.kind === 'short-cap' ? 'Capped' : st.kind === 'short-balance' ? 'Short' : st.kind === 'no-route' ? 'Out of reach' : 'Plan'
  return (
    <li className="wl-goal pm-accent" style={{ '--accent': programmeAccent(p) } as CSSProperties}>
      <BoardingPass
        tone={st.kind === 'reached' ? 'ember' : 'paper'}
        muted={st.kind === 'no-route'}
        barcode={`${g.goal.programme}-${g.goal.target}`}
        header={
          <div className="flex items-center justify-between gap-3">
            <span className="pm-label">Goal {formatNumber(index + 1)}{label ? ` · ${label}` : ''}</span>
            <span className="wl-goal__status" data-kind={st.kind}>{status}</span>
          </div>
        }
        stub={
          pct !== null ? (
            <div>
              <p className="pm-label">Progress</p>
              <p className="wl-goal__big"><NumberRoll value={pct} srSuffix="percent" /><span className="wl-goal__pct">%</span></p>
              <p className="wl-goal__small"><span className="pm-num">{formatNumber(g.miles)}</span> of <span className="pm-num">{formatNumber(g.goal.target)}</span></p>
            </div>
          ) : g.plan[0] ? (
            <div>
              <p className="pm-label">Points it takes</p>
              <p className="wl-goal__big"><NumberRoll value={g.plan[0].points} /></p>
              <p className="wl-goal__small">{data.card(g.plan[0].card)?.pointsName}</p>
            </div>
          ) : (
            <div><p className="pm-label">Points it takes</p><p className="wl-goal__small mt-2">No route in this wallet</p></div>
          )
        }
      >
        <div className="wl-goal__route">
          <div className="min-w-0">
            <p className="pm-label">From</p>
            <p className="wl-goal__from">{g.plan.length ? g.plan.map((c) => cardName(c.card)).join(' + ') : 'This wallet'}</p>
          </div>
          <span className="wl-goal__arc" aria-hidden><svg viewBox="0 0 80 24" width="80" height="24"><path d="M2 20 Q40 -6 78 20" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 4" /></svg></span>
          <div className="min-w-0">
            <p className="pm-label">To</p>
            <p className="wl-goal__to"><ProgrammeMark slug={p.slug} kind={p.kind} size={28} /><Link href={`/programs/${p.slug}`}>{p.name}</Link></p>
          </div>
        </div>
        <div className="wl-goal__target">
          <p className="pm-label">Target</p>
          {editable ? (
            <div className="flex items-center gap-2">
              <BalanceField value={g.goal.target} onChange={(v) => v && v > 0 && onTarget(v)} unit={unit} label={`Goal ${index + 1} target, in ${p.name} ${unit}`} />
            </div>
          ) : (
            <p className="pm-num text-[1.125rem] font-semibold text-fg">{formatNumber(g.goal.target)} <span className="text-[0.875rem] font-normal text-fg-soft">{unit}</span></p>
          )}
        </div>
        {g.progress !== null ? (
          <div className="wl-goal__meter" aria-hidden>
            <span style={{ '--v': g.progress } as CSSProperties} />
            {after && after.progress !== null && after.progress < g.progress ? <i style={{ '--v': after.progress } as CSSProperties} /> : null}
          </div>
        ) : null}
        {g.plan.length && g.progress !== null ? (
          <ul className="wl-goal__plan">
            {g.plan.map((c) => (
              <li key={c.card}><span>{cardName(c.card)}</span><span className="pm-num">{formatNumber(c.points)} → {formatNumber(c.miles)} {unitWord(p.kind, c.miles)}</span></li>
            ))}
          </ul>
        ) : null}
        <p className="wl-goal__verdict">{verdict(g)}</p>
        {after ? (
          <p className="wl-goal__after">
            <span className="pm-label">From {formatDate(after.date)}</span>{' '}
            {after.status === 'no-route'
              ? 'The change leaves no number for this route.'
              : g.progress !== null
                ? `${formatNumber(after.miles)} of ${formatNumber(g.goal.target)} ${unit} (${afterDelta === null || afterDelta === 0 ? 'the same' : afterDelta < 0 ? `${formatNumber(-afterDelta)} fewer` : `${formatNumber(afterDelta)} more`}).`
                : after.plan[0] ? `${formatNumber(after.plan[0].points)} ${data.card(after.plan[0].card)?.pointsName ?? 'points'} for the same goal.` : ''}
          </p>
        ) : null}
        {editable ? <button type="button" className="wl-goal__remove" onClick={onRemove} aria-label={`Remove goal ${index + 1}`}><IconClose size={16} /></button> : null}
      </BoardingPass>
    </li>
  )
}

/** "I want [80,000] miles in [KrisFlyer]": a sentence as the form. */
function AddGoal({ onAdd, taken, preferred }: { onAdd: (g: Goal) => void; taken: string[]; preferred: string[] }) {
  const id = useId()
  const pick = preferred.find((slug) => !taken.includes(slug))
  const first = (pick ? data.programme(pick) : undefined) ?? data.programmes.find((p) => !taken.includes(p.slug)) ?? data.programmes[0]
  const [programme, setProgramme] = useState(first.slug)
  const [text, setText] = useState('')
  const p = data.programme(programme) ?? first
  const target = parseBalance(text)
  return (
    <form
      className="wl-addgoal"
      onSubmit={(e) => {
        e.preventDefault()
        if (!target) return
        onAdd({ programme, target })
        setText('')
      }}
    >
      <span>I want</span>
      <span className="wl-addgoal__num pm-field">
        <label htmlFor={`${id}-n`} className="pm-sr">How many {unitWord(p.kind)}</label>
        <input id={`${id}-n`} inputMode="numeric" autoComplete="off" placeholder={unitWord(p.kind) === 'miles' ? 'Miles' : 'Points'} value={text} onChange={(e) => { const v = parseBalance(e.target.value); setText(v === null ? '' : formatNumber(v)) }} className="pm-num" />
      </span>
      <span>{unitWord(p.kind)} in</span>
      <span className="wl-addgoal__sel pm-field">
        <label htmlFor={`${id}-p`} className="pm-sr">Programme</label>
        <select id={`${id}-p`} value={programme} onChange={(e) => setProgramme(e.target.value)}>
          {REACH_GROUPS.map((g) => (
            <optgroup key={g} label={GROUP_LABEL[g]}>
              {data.programmes.filter((x) => accentGroup(x) === g).map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
            </optgroup>
          ))}
        </select>
      </span>
      <button type="submit" className="wl-btn wl-btn--solid" disabled={!target}>Add goal</button>
    </form>
  )
}

export function Goals({ goals, editable, label, onAdd, onRemove, onTarget, canAdd, preferred = [] }: {
  goals: GoalResult[]
  editable: boolean
  /** "Example goal" or "Their goal". */
  label: string | null
  onAdd: (g: Goal) => void
  onRemove: (i: number) => void
  onTarget: (i: number, target: number) => void
  canAdd: boolean
  /** Programmes to offer first (the wallet's best reached). */
  preferred?: string[]
}) {
  return (
    <div>
      {canAdd && goals.length < MAX_GOALS ? <AddGoal onAdd={onAdd} taken={goals.map((g) => g.goal.programme)} preferred={preferred} /> : null}
      {goals.length ? (
        <ol className="wl-goals">
          {goals.map((g, i) => <GoalPass key={`${g.goal.programme}-${i}`} g={g} index={i} editable={editable} label={label} onRemove={() => onRemove(i)} onTarget={(t) => onTarget(i, t)} />)}
        </ol>
      ) : (
        <p className="mt-6 max-w-[36rem] text-g-body text-fg-soft">No goals yet. Name the miles you are aiming for and the wallet works out which card sends what, within every cap, and what an announced change does to it.</p>
      )}
    </div>
  )
}
