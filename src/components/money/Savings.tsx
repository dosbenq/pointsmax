'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { monthShort } from '@/lib/money/dates'
import type { Money } from '@/lib/money/model'
import type { NetWorth, OwnItem } from '@/lib/money/own'
import type { Portfolio } from '@/lib/money/portfolio'
import { comingUp, investedMonths, payouts, shortAccounts, type Coming, type InvestedMonth } from '@/lib/money/savings'
import { sourceOf } from '@/lib/money/sources'
import type { MoneyState } from '@/lib/money/money-state'
import { Amount } from './amount'
import { categoryColour, CategoryIcon, Line, worthColour } from './look'
import { curve } from './viz/kit'
import { inShort, monthYear, percent } from './words'

const MONTHS = Array.from({ length: 12 }, (_, i) => monthShort(`2026-${String(i + 1).padStart(2, '0')}`))

type Level = 'none' | 'less' | 'usual' | 'more' | 'unread'
const LEVELS: [Level, string][] = [['less', 'Less than usual'], ['usual', 'About usual'], ['more', 'More'], ['none', 'Nothing put in'], ['unread', 'No statement']]

/** Every month as a square: the more was put in, the deeper the jade. A month without is a quiet gap, not a mark against anyone. */
export function MonthsInvested({ portfolio, money }: { portfolio: Portfolio | null; money: Money }) {
  const data = useMemo(() => investedMonths(portfolio, money), [portfolio, money])
  const [picked, setPicked] = useState<string | null>(null)
  if (!data) return null
  const all = data.years.flatMap((y) => y.months).filter((m): m is InvestedMonth => m !== null)
  const amounts = all.map((m) => m.put ?? 0).filter((n) => n > 0).sort((a, b) => a - b)
  if (!amounts.length) return null
  const usual = amounts[amounts.length >> 1]
  const level = (m: InvestedMonth): Level => (m.put === null ? 'unread' : m.put === 0 ? 'none' : m.put < usual * 0.8 ? 'less' : m.put <= usual * 1.2 ? 'usual' : 'more')
  const used = new Set(all.map(level))
  const at = all.find((m) => m.month === picked) ?? all.at(-1)!
  // Bought at the latest statement's own price: "worth today" would only repeat it.
  const newest = at.month === data.latest
  const now = at.bought.reduce((n, b) => n + b.now, 0)
  return (
    <section aria-labelledby="mo-inv-h">
      <h2 id="mo-inv-h" className="pm-h2">Months you invested</h2>
      <p className="mo-say">{data.recent.did === data.recent.of && data.recent.of > 1 ? `You put money in every month for the last ${data.recent.of}.` : `You put money in during ${data.recent.did} of the last ${data.recent.of} months.`}</p>
      <div className="pm-panel mo-inv">
        <div className="mo-inv__grid" role="group" aria-label="Choose a month">
          <span aria-hidden />{MONTHS.map((m) => <span key={m} className="mo-inv__m" aria-hidden>{m[0]}<span>{m.slice(1)}</span></span>)}
          {data.years.map((y) => [
            <span key={y.year} className="mo-inv__y" aria-hidden>{y.year}</span>,
            ...y.months.map((m, i) => (m ? <button key={m.month} type="button" data-level={level(m)} aria-pressed={m.month === at.month} aria-label={`${monthYear(m.month)}, ${LEVELS.find(([l]) => l === level(m))![1].toLowerCase()}`} onClick={() => setPicked(m.month)} /> : <span key={`${y.year}${i}`} />)),
          ])}
        </div>
        <ul className="mo-key" aria-label="What the squares mean">{LEVELS.filter(([l]) => used.has(l)).map(([l, name]) => <li key={l}><i data-level={l} aria-hidden />{name}</li>)}</ul>
        <div className="mo-inv__at" aria-live="polite">
          <p className="mo-day__name">{monthYear(at.month)}</p>
          {at.put === null ? <p className="mo-note">No statement covers this month.</p> : at.put === 0 ? <p className="mo-note">Nothing was put in.</p> : (
            <>
              <p className="mo-day__sum">You put in <Amount paise={at.put} />.{at.bought.length && !newest ? <> It is worth <Amount paise={now} /> today.</> : null}</p>
              <ul className="mo-lines">{at.bought.slice(0, 5).map((b) => <li key={b.key}><span>{b.name}</span><span className="mo-lines__two"><Amount paise={b.amount} />{newest ? null : <span>now <Amount paise={b.now} /></span>}</span></li>)}</ul>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

const SPAN = 42

/** The six weeks as a line, with a dot on each day something happens: the bigger the dot, the more it is. */
function SixWeeks({ list, today }: { list: Coming[]; today: string }) {
  const most = Math.max(...list.map((c) => c.amount ?? 0), 1)
  const place = (day: string) => `${(Math.min(SPAN, Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000)) / SPAN) * 100}%`
  return (
    <div className="mo-weeks" aria-hidden>
      <div>
        {list.map((c) => <i key={`${c.on}${c.name}`} style={{ left: place(c.on), width: `${0.6 + 1.6 * Math.sqrt((c.amount ?? 0) / most)}rem`, background: c.category ? categoryColour(c.category) : c.kind === 'matures' ? worthColour('fd') : 'rgb(var(--pm-fg-muted))' }} />)}
      </div>
      <p><span>Today</span><span>In three weeks</span><span>In six weeks</span></p>
    </div>
  )
}

/** What is about to leave the bank by itself, and dates worth knowing. */
export function ComingUp({ money, own, today, state }: { money: Money; own: OwnItem[]; today: string; state: MoneyState }) {
  const list = comingUp(money.repeats, own, today)
  const short = shortAccounts(money)
  const [all, setAll] = useState(false)
  if (!list.length) return null
  return (
    <section aria-labelledby="mo-next-h">
      <h2 id="mo-next-h" className="pm-h2">Coming up</h2>
      <p className="mo-say">{list.some((c) => c.kind === 'bill' || c.kind === 'invest') ? 'The next payment of each kind, from what repeats on your statements.' : 'Dates worth knowing. Payments that repeat join them once your statements are in.'}</p>
      {short.map((s) => {
        const account = state.accounts.find((a) => a.id === s.account)!
        return <div key={s.account} className="pm-notice pm-notice--warn mo-short"><p>{sourceOf(account.source).name} ending {account.last4} had <Amount paise={s.balance} />, and <Amount paise={s.due} /> usually leaves it by {inShort(s.by)}.</p></div>
      })}
      <div className="pm-panel">
      <SixWeeks list={list} today={today} />
      <ul className="mo-next">
        {list.slice(0, all ? undefined : 6).map((c) => (
          <li key={`${c.on}${c.name}`}>
            <span className="mo-next__day">{Number(c.on.slice(8))} {monthShort(c.on)}</span>
            {c.category ? <CategoryIcon id={c.category} small /> : <span className="mo-ico" data-small data-plain aria-hidden><Line d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4" size={14} /></span>}
            <span className="mo-next__name">{c.name}{c.kind === 'invest' ? <span className="pm-tag pm-tag--brand">Investing</span> : null}</span>
            {c.amount === null ? <span className="pm-muted">Date only</span> : <Amount paise={c.amount} />}
          </li>
        ))}
      </ul>
      {list.length > 6 ? <p className="mo-acc__note"><button type="button" className="pm-textbtn" onClick={() => setAll((a) => !a)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button></p> : null}
      </div>
    </section>
  )
}

/** A line through the portfolio's month ends, small enough to sit in a tile. */
function Spark({ values }: { values: number[] }) {
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const xs = values.map((_, i) => (i / (values.length - 1)) * 100)
  const line = curve(xs, values.map((v) => 30 - ((v - low) / (high - low || 1)) * 26))
  return <svg className="mo-glance__pic" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden><path d={`${line}L100,32L0,32Z`} data-area /><path d={line} /></svg>
}

/** What everything comes to, on the dark block: each figure is the way to its own page. */
export function AtAGlance({ portfolio, worth, next, example }: { portfolio: Portfolio | null; worth: NetWorth | null; /** What leaves the bank next. */ next: Coming | undefined; example: boolean }) {
  const query = example ? '?example=1' : ''
  const last = portfolio?.points.at(-1)
  if (!portfolio && !worth && !next) return null
  const has = worth?.has.reduce((n, p) => n + p.value, 0) ?? 0
  return (
    <div className="mo-glance">
      {worth ? (
        <Link href={`/money/worth${query}`}>
          <span className="mo-glance__name">Net worth</span>
          <strong><Amount paise={worth.total} /></strong>
          <span className="mo-glance__note">{worth.owes.length ? 'What you own, less what you owe' : 'Everything you own'}</span>
          <span className="mo-glance__mix" aria-hidden>{worth.has.map((p) => <i key={p.id} style={{ flexGrow: p.value / (has || 1), background: worthColour(p.kind) }} />)}</span>
        </Link>
      ) : null}
      {portfolio && last ? (
        <Link href={`/money/portfolio${query}`}>
          <span className="mo-glance__name">Portfolio</span>
          <strong><Amount paise={portfolio.total} /></strong>
          <span className="mo-glance__note">{portfolio.points.length > 1 ? <>{last.grew >= 0 ? 'Up' : 'Down'} {percent(Math.abs(last.rate))} {last.missing.length ? 'since' : 'in'} {last.missing.length ? inShort(portfolio.points.at(-2)!.asOf) : monthYear(last.asOf)}</> : <>On {inShort(last.asOf)}</>}</span>
          {portfolio.points.length > 2 ? <Spark values={portfolio.points.map((x) => x.total)} /> : null}
        </Link>
      ) : null}
      {next ? (
        <a href="#mo-next-h">
          <span className="mo-glance__name">Next to leave your bank</span>
          <strong>{next.amount === null ? next.name : <Amount paise={next.amount} />}</strong>
          <span className="mo-glance__note">{next.name}, {Number(next.on.slice(8))} {monthShort(next.on)}</span>
        </a>
      ) : null}
    </div>
  )
}

/** Interest and dividends that reached the bank. */
export function PaidToYou({ money }: { money: Money }) {
  const p = payouts(money)
  if (!p) return null
  return (
    <section className="mo-section" aria-labelledby="mo-paid-h">
      <h2 id="mo-paid-h" className="pm-h2">Dividends and interest</h2>
      <p className="mo-say"><Amount paise={p.total} /> reached your bank from {inShort(p.from)} to {inShort(p.to)}. It is not part of the growth above.</p>
      <ul className="pm-panel mo-lines mo-lines--panel">{p.list.map((x) => <li key={x.key}><span>{x.name}<span className="pm-muted"> {x.times === 1 ? 'once' : `${x.times} times`}</span></span><Amount paise={x.amount} /></li>)}</ul>
    </section>
  )
}
