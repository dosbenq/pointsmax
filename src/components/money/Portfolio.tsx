'use client'

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { addMonths } from '@/lib/money/dates'
import type { MoneyState } from '@/lib/money/money-state'
import { ASSETS, assetName, buildPortfolio, sameMoneyIn, snapshots, statementsRead, type AssetId } from '@/lib/money/portfolio'
import { behaviours, everyPurchase, findings, LEAST_MONTHS, tracksOf, type Track } from '@/lib/money/insight'
import type { InsideData } from '@/lib/money/inside'
import { buildMoney, type Money } from '@/lib/money/model'
import { Amount, HideAmounts } from './amount'
import { CostTable, SinceTheStart } from './Deeper'
import { AllHoldings, YearTable } from './Holdings'
import { PaidToYou } from './Savings'
import { useHideAmounts } from './use-hidden'
import { inFull, inShort, monthYear, percent, signed } from './words'
import { River, type Tint } from './viz/River'
import type { View } from './viz/river-layout'
import { kindColour } from './viz/kit'
import { Levels } from './viz/Levels'
import { Owned } from './viz/Owned'
import { Years } from './viz/Years'
import { Findings } from './viz/Findings'
import { HoldingStory } from './viz/HoldingStory'
import { PaydayFlow } from './viz/Payday'
import { Purchases } from './viz/Purchases'
import { Swings, Together } from './viz/Together'
import { Weave } from './viz/Weave'

type Range = '1' | '2' | 'all'
const RANGES: { id: Range; name: string; months: number }[] = [
  { id: '1', name: '1 year', months: 12 },
  { id: '2', name: '2 years', months: 24 },
  { id: 'all', name: 'All', months: 0 },
]
const VIEWS: { id: View; name: string }[] = [
  { id: 'worth', name: 'Worth' },
  { id: 'mix', name: 'Mix' },
  { id: 'race', name: 'Race' },
]

export interface PortfolioPageProps {
  state: MoneyState
  onChange(next: (s: MoneyState) => MoneyState): void
  /** An index fund's month-end prices, to set the portfolio against. */
  index: Record<string, number> | null
  /** What the funds hold, where that is known. */
  inside: InsideData | null
  /** ISO day. */
  today: string
  example?: boolean
  /** The buttons that bring more statements in. */
  actions: React.ReactNode
}

/** One statement has no months to flow through: every band runs level, from one edge to the other. */
const level = (t: Track): Track => ({ ...t, from: 0, to: 1, values: [t.values[0], t.values[0]], added: [0, 0], prices: [t.prices[0], t.prices[0]], rates: [null, null] })
const stay = () => {}

const useBrowserLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Which holding is open. The browser's Back closes it and returns to the same
 * place on the page; the address never says which holding it was.
 */
function useOpen(): { open: string | null; show(key: string): void; back(): void } {
  const [open, setOpen] = useState<string | null>(null)
  const last = useRef<string | null>(null)
  const place = useRef<number | null>(null)
  useEffect(() => {
    const go = (e: PopStateEvent) => setOpen((e.state as { pmHolding?: boolean } | null)?.pmHolding ? last.current : null)
    window.addEventListener('popstate', go)
    return () => window.removeEventListener('popstate', go)
  }, [])
  useBrowserLayout(() => {
    if (open) window.scrollTo({ top: 0, behavior: 'instant' })
    else if (place.current !== null) {
      window.scrollTo({ top: place.current, behavior: 'instant' })
      place.current = null
    }
  }, [open])
  const show = useCallback((key: string) => {
    last.current = key
    if (!(window.history.state as { pmHolding?: boolean } | null)?.pmHolding) {
      place.current = window.scrollY
      window.history.pushState({ ...window.history.state, pmHolding: true }, '')
    }
    setOpen(key)
  }, [])
  const back = useCallback(() => window.history.back(), [])
  return { open, show, back }
}

/** Everything the page says about all of it, whatever month or kind is being looked at. */
function workOut(state: MoneyState) {
  const p = buildPortfolio(state)
  if (!p) return null
  const tracks = tracksOf(p)
  const buys = everyPurchase(p, state.trades)
  const b = behaviours(tracks, p.points.length)
  return { p, tracks, b, buys, found: findings(p, tracks, b, buys), read: statementsRead(state), last: snapshots(state).at(-1)! }
}

/** The portfolio page: what it is worth, why, and every way of taking it apart. */
export function PortfolioPage({ state, onChange, index, inside, today, example = false, actions }: PortfolioPageProps) {
  const [range, setRange] = useState<Range>('all')
  const [only, setOnly] = useState<AssetId | null>(null)
  const [view, setView] = useState<View>('worth')
  const [tint, setTint] = useState<Tint>('kind')
  const [at, setAt] = useState<number | null>(null)
  const { open, show, back } = useOpen()
  const [hidden] = useHideAmounts()

  const money = useMemo(() => buildMoney(state), [state])
  const all = useMemo(() => workOut(state), [state])
  const months = RANGES.find((r) => r.id === range)!.months
  const from = all && months ? addMonths(all.last.month, -months) : undefined
  const { p, against } = useMemo(() => {
    const shown = buildPortfolio(state, { from, asset: only })
    return { p: shown, against: shown && index ? sameMoneyIn(shown, (m) => index[m]) : null }
  }, [state, from, only, index])

  if (!all || !p) {
    return (
      <div className="mo-head mo-start">
        <h1 className="pm-display">Your portfolio starts with one statement.</h1>
        <p className="pm-lead">NSDL or CDSL emails you a consolidated account statement that lists every share and fund you hold. Bring in all of them, and this page shows how it has grown and why.</p>
        <div className="mo-head__actions mo-head__actions--below">{actions}</div>
      </div>
    )
  }

  const points = all.p.points
  const one = open ? all.tracks.find((t) => t.key === open) : undefined
  if (one) return <HideAmounts value={hidden}><HoldingStory track={one} tracks={all.tracks} points={points} b={all.b} trades={state.trades} example={example} onOpen={show} onBack={back} /></HideAmounts>

  const single = points.length < 2
  const start = from ? Math.max(0, points.findIndex((x) => x.month >= from)) : 0
  const here = points[at ?? points.length - 1]
  const mine = p.points.find((x) => x.asOf === here.asOf) ?? p.points[0]
  const what = only ? assetName(only) : 'Portfolio'
  const { read } = all
  const older = read.totalsOnly + read.unread
  const kinds = ASSETS.filter((a) => all.tracks.some((t) => t.asset === a.id))
  const moved = [...mine.moves].filter((m) => m.grew).sort((a, b) => Math.abs(b.grew) - Math.abs(a.grew))[0]
  const biggest = moved ? all.tracks.find((t) => t.key === moved.key) : undefined
  const shownTracks = all.tracks.filter((t) => t.value > 0 && (!only || t.asset === only))
  const drift = kinds.map((k) => {
    const part = (i: number) => (points[i].total ? all.tracks.filter((t) => t.asset === k.id).reduce((n, t) => n + t.values[i], 0) / points[i].total : 0)
    return { name: k.name, was: part(start), now: part(at ?? points.length - 1) }
  }).sort((a, b) => Math.abs(b.now - b.was) - Math.abs(a.now - a.was))[0]
  const racers = shownTracks.flatMap((t) => {
    const [a, b] = [t.prices[Math.max(t.from, start)], t.prices[Math.min(t.to, at ?? points.length - 1)]]
    return a && b ? [{ t, times: b / a }] : []
  }).sort((a, b) => b.times - a.times)

  return (
    <HideAmounts value={hidden}>
      <section aria-labelledby="mo-p-h">
        {older ? <div className="pm-notice mo-older"><p><strong>{read.read} of {read.read + older} statements are fully read.</strong> The rest hold the earlier months of this page.</p>{actions}</div> : null}
        <River
          tracks={single ? all.tracks.map(level) : all.tracks}
          points={single ? [points[0], points[0]] : points}
          start={start}
          view={view}
          tint={single ? 'kind' : tint}
          only={only}
          at={at}
          onAt={single ? stay : setAt}
          onOpen={show}
          label={`${what}, month by month. Use the left and right arrow keys.`}
          tools={
            <div className="mp-tools">
              {single ? null : <div className="mp-switch" role="group" aria-label="Show">{VIEWS.map((v) => <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.name}</button>)}</div>}
              {single ? null : <div className="mp-switch" role="group" aria-label="How far back">{RANGES.filter((r) => !r.months || points[0].month < addMonths(all.last.month, -r.months + 1)).map((r) => <button key={r.id} type="button" aria-pressed={range === r.id} onClick={() => { setRange(r.id); setAt(null) }}>{r.name}</button>)}</div>}
            </div>
          }
        >
          <p className="pm-eyebrow">{what}, {inFull(here.asOf)}</p>
          <h1 id="mo-p-h" className="pm-display mp-total"><Amount paise={mine.total} /></h1>
          <p className="pm-lead mp-story">
            {points.length < 2 ? <>This is from one statement. Bring in the older ones to see how it grew.</>
            : view === 'mix' && !only ? <>{drift.name} went from {percent(drift.was, 0)} of the total in {monthYear(points[start].asOf)} to {percent(drift.now, 0)}{at === null ? ' now' : ''}.</>
            : view === 'race' && racers.length > 1 ? <>Every holding, from the same start. {racers[0].t.short} is ahead, {signed(racers[0].times - 1)}. {racers.at(-1)!.t.short} is last, {signed(racers.at(-1)!.times - 1)}.</>
            : at === null ? (
              p.points.length > 1 ? <>Since {monthYear(p.points[0].asOf)} the market has {p.grew >= 0 ? 'added' : 'taken'} <Amount paise={Math.abs(p.grew)} />, and you {p.added >= 0 ? 'added' : 'took out'} <Amount paise={Math.abs(p.added)} />.</> : <>This is from one statement. Bring in the older ones to see how it grew.</>
            ) : mine.moves.length ? (
              <>The market {mine.grew >= 0 ? 'added' : 'took'} <Amount paise={Math.abs(mine.grew)} /> that month{mine.added ? <>, and you {mine.added > 0 ? 'added' : 'took out'} <Amount paise={Math.abs(mine.added)} /></> : null}.{biggest && moved ? <> {biggest.short} moved it most: <Amount paise={moved.grew} plus />.</> : null}</>
            ) : <>This is where your statements begin.</>}
          </p>
          {older ? null : <div className="mp-acts">{actions}</div>}
        </River>
        <div className="mp-kinds" role="group" aria-label="Show one kind">
          <button type="button" className="pm-chip" aria-pressed={!only} onClick={() => setOnly(null)}>Everything</button>
          {kinds.map((k) => <button key={k.id} type="button" className="pm-chip" aria-pressed={only === k.id} onClick={() => setOnly(only === k.id ? null : k.id)}><i style={{ background: kindColour(k.id) }} aria-hidden />{k.name}</button>)}
          {single ? null : tint === 'gain' ? <span className="mw__key mp-tint">Lost<i aria-hidden />Doubled</span> : null}
          {single ? null : <button type="button" className="pm-textbtn" onClick={() => setTint(tint === 'gain' ? 'kind' : 'gain')}>{tint === 'gain' ? 'Colour by kind' : 'Colour by growth'}</button>}
        </div>
        {single ? null : <dl className="pm-panel mo-stats">
          <div><dt>Return a year</dt><dd className="pm-num">{p.rate === null ? percent(p.change) : percent(p.rate)}</dd><dd className="mo-stats__note">{p.rate === null ? `since ${inShort(p.points[0].asOf)}, under a year` : 'allows for when money went in'}</dd></div>
          {against ? <div><dt>Same money in a Nifty 50 index fund</dt><dd className="pm-num">{against.rate === null ? <Amount paise={against.total} /> : percent(against.rate)}</dd><dd className="mo-stats__note"><Amount paise={Math.abs(p.total - against.total)} /> {p.total >= against.total ? 'less' : 'more'} than you have</dd></div> : null}
          <div><dt>Biggest fall</dt><dd className="pm-num">{p.fall ? percent(p.fall.depth) : 'None'}</dd><dd className="mo-stats__note">{p.fall ? `lowest in ${inShort(p.fall.low)}, ${p.fall.back ? `made up by ${inShort(p.fall.back)}` : 'not made up yet'}` : 'between month ends'}</dd></div>
          <div><dt>Statements read</dt><dd className="pm-num">{read.read}{read.unread ? ` of ${read.found}` : ''}</dd><dd className="mo-stats__note">{read.checked === 0 ? 'none prints a total to check' : read.matched === read.checked ? 'every total matches the statement' : `${read.checked - read.matched} do not match the printed total`}</dd></div>
        </dl>}
      </section>

      <Below all={all} money={money} state={state} onChange={onChange} inside={inside} today={today} actions={actions} show={show} />
    </HideAmounts>
  )
}

type BelowProps = Pick<PortfolioPageProps, 'state' | 'onChange' | 'inside' | 'today' | 'actions'> & { all: NonNullable<ReturnType<typeof workOut>>; money: Money; show(key: string): void }

/** All that does not follow the month under the pointer, kept out of its way so that the river stays quick. */
const Below = memo(function Below({ all, money, state, onChange, inside, today, actions, show }: BelowProps) {
  const { read } = all
  const { points } = all.p
  const parts = [
    ...(all.found.length ? [['mo-found-h', 'Worth a look']] : []),
    ...(points.length > 2 ? [['mo-weave-h', 'Month by month']] : []),
    ...(points.length > LEAST_MONTHS ? [['mo-sw', 'Ups and downs']] : []),
    ...(points.length > 1 ? [['mo-years-h', 'Year by year']] : []),
    ['mo-mix-h', 'Your mix'],
  ]
  return (
    <>
      <nav className="mo-jump" aria-label="On this page"><span>On this page</span>{parts.map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}<a href="#mo-tables">Every figure</a></nav>
      <Findings found={all.found} tracks={all.tracks} b={all.b} points={points} onOpen={show} />
      {points.length > 2 ? <Weave tracks={all.tracks} points={points} b={all.b} onOpen={show} /> : null}
      {points.length > LEAST_MONTHS ? <><Together tracks={all.tracks} b={all.b} onOpen={show} /><Swings tracks={all.tracks} b={all.b} onOpen={show} /></> : null}
      {all.buys.length > 4 && all.buys[0].on < addMonths(all.last.month, -5) ? <Purchases purchases={all.buys} today={points.at(-1)!.asOf} onOpen={show} /> : null}
      <PaydayFlow money={money} p={all.p} onOpen={show} />

      <Years p={all.p} />
      <Levels mix={all.p.mix} total={all.p.total} targets={state.targets} onTargets={(targets) => onChange((s) => ({ ...s, targets }))} />
      <Owned p={all.p} data={inside} onOpen={show} />
      <SinceTheStart p={all.p} trades={state.trades} today={today} add={actions} />
      <PaidToYou money={money} />

      <details className="mx" id="mo-tables">
        <summary>Every figure, in tables</summary>
        <div>
          <AllHoldings p={all.p} onOpen={show} />
          <YearTable p={all.p} />
          <CostTable p={all.p} trades={state.trades} />
        </div>
      </details>
      <div className="mp-foot">
        <p className="mo-note">Growth is the change in price on the units you already held. Anything bought or sold inside a month counts at that month’s closing price, so returns are close estimates. Dividends paid to your bank are not in them.{read.gaps.length ? ` No statement was found for ${read.gaps.length === 1 ? monthYear(read.gaps[0]) : `${read.gaps.length} months`}; NSDL sends one only for months with a transaction, and otherwise every six months.` : ''}</p>
        {actions}
      </div>
    </>
  )
})
