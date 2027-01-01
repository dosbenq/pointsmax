'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { matters, setUpSteps, type Matter, type Step } from '@/lib/money/attention'
import { monthName } from '@/lib/money/dates'
import type { Money, Row } from '@/lib/money/model'
import type { MoneyState } from '@/lib/money/money-state'
import { goalProgress } from '@/lib/money/own'
import { CATEGORIES, type CategoryId } from '@/lib/money/payees'
import type { Portfolio } from '@/lib/money/portfolio'
import { accountName } from '@/lib/money/sources'
import { Amount } from './amount'
import { CategoryIcon, Line } from './look'
import type { ChangeMoney } from './QuickAdd'
import { percent } from './words'
import { useRegion, useWords } from './region'

const listed = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0])
/** The kinds most payments turn out to be, offered as one tap; the rest are in the list. */
const LIKELY: CategoryId[] = ['food', 'groceries', 'shopping', 'people', 'bills']
const REST = CATEGORIES.filter((c) => c.group !== 'in' && c.id !== 'other' && c.id !== 'cash' && !LIKELY.includes(c.id))

const ICON: Record<Exclude<Matter['kind'], 'sort' | 'salary'>, string> = {
  gap: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  old: 'M12 7v5l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  dearer: 'M12 19V5M6 11l6-6 6 6',
  stale: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
}

function One({ m, onPick, onDone, bring, example }: { m: Matter; onPick(row: Row, id: CategoryId): void; onDone(id: string): void; bring: React.ReactNode; example: boolean }) {
  const write = useWords()
  const { base } = useRegion()
  const fine = (label: string) => <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onDone(m.id)}>{label}</button>
  if (m.kind === 'sort') {
    const { payee } = m
    return (
      <li className="ma-one" data-kind="sort">
        <CategoryIcon id="other" />
        <div>
          <p><strong>What is {payee.name}?</strong> <Amount paise={payee.spent} /> {payee.count > 1 ? `in ${payee.count} payments` : `on ${write.inFull(payee.last.date)}`}.</p>
          <div className="ma-picks" role="group" aria-label={`What ${payee.name} is`}>
            {LIKELY.map((id) => <button key={id} type="button" onClick={() => onPick(payee.last, id)}><CategoryIcon id={id} small />{write.category(id)}</button>)}
            <select className="mo-pick" aria-label={`Another kind for ${payee.name}`} value="" onChange={(e) => onPick(payee.last, e.target.value as CategoryId)}><option value="" disabled>More</option>{REST.map((c) => <option key={c.id} value={c.id}>{write.category(c.id)}</option>)}</select>
            <button type="button" className="pm-textbtn" onClick={() => onDone(m.id)}>Skip</button>
          </div>
          {m.more ? <p className="mo-note">{m.more} more to sort.</p> : null}
        </div>
      </li>
    )
  }
  if (m.kind === 'salary') {
    return (
      <li className="ma-one">
        <CategoryIcon id="salary" />
        <div>
          <p><strong>Is {m.row.payee.name} your salary?</strong> <Amount paise={m.row.amount} /> came in on {write.inFull(m.row.date)}.</p>
          <div className="ma-acts">
            <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onPick(m.row, 'salary')}>Yes</button>
            <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" onClick={() => onPick(m.row, 'income')}>No</button>
          </div>
        </div>
      </li>
    )
  }
  const say = {
    old: () => <p><strong>Your statements stop at {write.inFull((m as Extract<Matter, { kind: 'old' }>).to)}.</strong></p>,
    gap: () => { const g = m as Extract<Matter, { kind: 'gap' }>; return <p><strong>{g.months.length > 2 ? `${g.months.length} months are missing` : `${listed(g.months.map(monthName))} ${g.months.length > 1 ? 'are' : 'is'} missing`}</strong> from {accountName(g.account)}, so {g.months.length > 1 ? 'those months read' : 'that month reads'} low.</p> },
    dearer: () => { const d = m as Extract<Matter, { kind: 'dearer' }>; return <p><strong>{d.name} went up by <Amount paise={d.change} />.</strong> It is <Amount paise={d.amount} /> a month now, or <Amount paise={d.amount * 12} /> a year.</p> },
    stale: () => { const s = m as Extract<Matter, { kind: 'stale' }>; return <p><strong>Is {s.item.name} still <Amount paise={s.item.value} />?</strong> You typed it on {write.inFull(s.item.on)}.</p> },
  }[m.kind]
  return (
    <li className="ma-one">
      <span className="mo-ico" data-plain aria-hidden><Line d={ICON[m.kind]} /></span>
      <div>
        {say()}
        <div className="ma-acts">
          {(m.kind === 'old' || m.kind === 'gap') && !example ? bring : null}
          {m.kind === 'stale' ? <Link className="pm-btn pm-btn--quiet pm-btn--sm" href={`${base}/worth${example ? '?example=1' : ''}`}>Update it</Link> : null}
          {fine(m.kind === 'dearer' ? 'Fine by me' : m.kind === 'stale' ? 'Still right' : 'Not now')}
        </div>
      </div>
    </li>
  )
}

/** A short list of what only the visitor can settle. It empties, and says so. */
export function WorthALook({ state, money, today, onPick, onChange, bring, example }: { state: MoneyState; money: Money; today: string; onPick(row: Row, id: CategoryId): void; onChange: ChangeMoney; bring: React.ReactNode; example: boolean }) {
  const list = useMemo(() => matters(state, money, today), [state, money, today])
  if (!money.accounts.length && !list.length) return null
  return (
    <section aria-labelledby="ma-h">
      <h2 id="ma-h" className="pm-h2">Worth a look{list.length ? <span className="ma-n">{list.length}</span> : null}</h2>
      {list.length ? <ul className="pm-panel ma">{list.slice(0, 4).map((m) => <One key={m.id} m={m} example={example} bring={bring} onPick={onPick} onDone={(id) => onChange((s) => ({ ...s, done: [...s.done, id] }))} />)}</ul>
        : <div className="pm-panel ma-clear"><span className="mo-ico" aria-hidden style={{ background: 'rgb(var(--pm-brand))' }}><Line d="M5 12.5l4.5 4.5L19 7.5" /></span><p><strong>Nothing needs you.</strong> Every payment is sorted and no month is missing.</p></div>}
    </section>
  )
}

const STEPS: Record<Step['id'], { name: string; /** Said another way in America. */ us?: string; gives: string; icon: string }> = {
  bank: { name: 'Bank statements', us: 'Bank and card files', gives: 'Where each month went', icon: 'M4 20h16M5 10h14L12 4 5 10zM7 10v7M12 10v7M17 10v7' },
  portfolio: { name: 'Shares and funds', us: 'Stocks and funds', gives: 'How your investments do', icon: 'M4 18l5.5-6 4 3.5L20 8M15 8h5v5' },
  own: { name: 'EPF, PPF, gold, loans', us: '401(k), home, loans', gives: 'Your whole net worth', icon: 'M12 4a8 8 0 1 0 8 8h-8V4zM15 3.5A8 8 0 0 1 20.5 9H15V3.5z' },
  goal: { name: 'A goal', gives: 'What it is all for', icon: 'M6 21V4M6 5h11l-2.5 4L17 13H6' },
}

/** What is still missing from the whole picture. Gone once it is all there, or put away. */
export function SetUp({ state, onChange, bring }: { state: MoneyState; onChange: ChangeMoney; bring(label: string): React.ReactNode }) {
  const us = useRegion().id === 'us'
  const { base } = useRegion()
  const steps = setUpSteps(state)
  const left = steps.filter((s) => !s.done).length
  if (!left || state.done.includes('setup')) return null
  return (
    <section className="mo-section" aria-labelledby="mz-h">
      <div className="mz-head"><h2 id="mz-h" className="pm-h2">Complete the picture</h2><button type="button" className="pm-textbtn" onClick={() => onChange((s) => ({ ...s, done: [...s.done, 'setup'] }))}>Hide this</button></div>
      <ul className="mz">
        {steps.map((s) => (
          <li key={s.id} data-done={s.done ? '' : undefined}>
            <Line d={s.done ? 'M5 12.5l4.5 4.5L19 7.5' : STEPS[s.id].icon} size={22} />
            <strong>{(us && STEPS[s.id].us) || STEPS[s.id].name}</strong>
            <span>{s.done ? 'Added' : STEPS[s.id].gives}</span>
            {s.done ? null : s.id === 'bank' || s.id === 'portfolio' ? bring(s.id === 'bank' ? us ? 'Add bank files' : 'Add statements' : us ? 'Add broker files' : 'Add NSDL, CDSL or CAMS files') : <Link className="pm-btn pm-btn--quiet pm-btn--sm" href={`${base}/worth#${s.id === 'goal' ? 'mo-goals-h' : 'mo-w-h'}`}>{s.id === 'goal' ? 'Set a goal' : 'Add one'}</Link>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The goals in short: how far along each is. */
export function GoalsInShort({ state, money, portfolio, today, example }: { state: MoneyState; money: Money; portfolio: Portfolio | null; today: string; example: boolean }) {
  const { base } = useRegion()
  const list = state.goals.flatMap((g) => goalProgress(g, money, portfolio, state.own, today) ?? [])
  if (!list.length) return null
  return (
    <section aria-labelledby="mg-h">
      <h2 id="mg-h" className="pm-h2">Your goals</h2>
      <p className="mo-say">{list.every((p) => p.share >= 1) ? 'You are past every one of them.' : `${list.filter((p) => p.share >= 1).length} of ${list.length} reached.`}</p>
      <ul className="pm-panel mg">
        {list.slice(0, 4).map((p) => {
          const turn = 2 * Math.PI * 20
          return (
            <li key={p.goal.id}>
              <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden><circle cx="24" cy="24" r="20" /><circle cx="24" cy="24" r="20" data-has data-full={p.share >= 1 ? '' : undefined} strokeDasharray={`${turn * p.share} ${turn}`} transform="rotate(-90 24 24)" />{p.share >= 1 ? <path d="M16 24.5l5.5 5.5L32.5 19" /> : null}</svg>
              <span><strong>{p.goal.name}</strong><small>{p.share >= 1 ? <>Reached, with <Amount paise={p.has} /></> : <>{percent(p.share, 0)} of <Amount paise={p.needs} /></>}</small>{p.monthly ? <small><Amount paise={p.monthly} /> a month gets there in time</small> : null}</span>
            </li>
          )
        })}
      </ul>
      <p className="mo-add-row"><Link className="pm-link" href={`${base}/worth${example ? '?example=1' : ''}#mo-goals-h`}>See or change your goals</Link></p>
    </section>
  )
}
