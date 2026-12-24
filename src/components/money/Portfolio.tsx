'use client'

import { useMemo, useState } from 'react'
import { addMonths } from '@/lib/money/dates'
import type { MoneyState } from '@/lib/money/money-state'
import { assetName, buildPortfolio, mixOverTime, sameMoneyIn, snapshots, statementsRead, type AssetId } from '@/lib/money/portfolio'
import type { InsideData } from '@/lib/money/inside'
import { buildMoney } from '@/lib/money/model'
import { Amount, HideAmounts } from './amount'
import { AllHoldings, HelpedAndHurt, HoldingPage } from './Holdings'
import { InsideFunds, SinceTheStart } from './Deeper'
import { Mix, MixOverTime } from './Mix'
import { MonthMoves } from './MonthMoves'
import { PaidToYou } from './Savings'
import { inFull, inShort, monthYear, percent } from './words'
import { ValueChart } from './ValueChart'

type Range = '1' | '2' | 'all'
const RANGES: { id: Range; name: string; months: number }[] = [
  { id: '1', name: '1 year', months: 12 },
  { id: '2', name: '2 years', months: 24 },
  { id: 'all', name: 'All', months: 0 },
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
  /** The buttons that bring more statements in. */
  actions: React.ReactNode
}

/** The portfolio page: what it is worth, why, and every way of taking it apart. */
export function PortfolioPage({ state, onChange, index, inside, today, actions }: PortfolioPageProps) {
  const [range, setRange] = useState<Range>('all')
  const [asset, setAsset] = useState<AssetId | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [hidden, setHidden] = useState(false)

  const money = useMemo(() => buildMoney(state), [state])
  const { snaps, last, p, whole, mix, read, against } = useMemo(() => {
    const all = snapshots(state)
    const latest = all.at(-1)
    const months = RANGES.find((r) => r.id === range)!.months
    const from = latest && months ? addMonths(latest.month, -months) : undefined
    const shown = buildPortfolio(state, { from, asset })
    return {
      snaps: all,
      last: latest,
      p: shown,
      whole: asset ? buildPortfolio(state, { from }) : shown,
      mix: mixOverTime(state, from),
      read: statementsRead(state),
      against: shown && index ? sameMoneyIn(shown, (m) => index[m]) : null,
    }
  }, [state, range, asset, index])

  if (!p || !whole || !last) {
    return (
      <div className="mo-head mo-start">
        <h1 className="pm-display">Your portfolio starts with one statement.</h1>
        <p className="pm-lead">NSDL or CDSL emails you a consolidated account statement that lists every share and fund you hold. Bring in all of them, and this page shows how it has grown and why.</p>
        <div className="mo-head__actions mo-head__actions--below">{actions}</div>
      </div>
    )
  }

  const top = () => window.scrollTo({ top: 0 })
  const one = open ? [...p.positions, ...p.sold].find((x) => x.key === open) : undefined
  if (one) return <HideAmounts value={hidden}><HoldingPage x={one} onBack={() => { setOpen(null); top() }} /></HideAmounts>
  const show = (key: string) => { setOpen(key); top() }

  const end = p.points.at(-1)!
  const start = p.points[0]
  const found = p.points.findIndex((x) => x.asOf === chosen)
  const at = found < 0 ? p.points.length - 1 : found
  const many = p.points.length > 1
  const what = asset ? assetName(asset) : 'Portfolio'
  const ahead = against ? p.total - against.total : 0
  const older = read.totalsOnly + read.unread

  return (
    <HideAmounts value={hidden}>
      <section className="mo-head" aria-labelledby="mo-p-h">
        <div className="mo-head__top">
          <div className="mo-head__text">
            <p className="pm-eyebrow">{what}, {inFull(end.asOf)}</p>
            <h1 id="mo-p-h" className="pm-display" aria-live="polite"><span key={`${asset}${end.asOf}`} className="pm-settle"><Amount paise={p.total} /></span></h1>
            <p className="pm-lead">
              {many ? <>Since {monthYear(start.asOf)} the market has {p.grew >= 0 ? 'added' : 'taken'} <Amount paise={Math.abs(p.grew)} />, and you {p.added >= 0 ? 'added' : 'took out'} <Amount paise={Math.abs(p.added)} />.</> : <>This is from one statement. Bring in the older ones to see how it grew.</>}
            </p>
          </div>
          <div className="mo-head__actions">
            <button type="button" className="pm-btn pm-btn--quiet pm-btn--sm" aria-pressed={hidden} onClick={() => setHidden((h) => !h)}>Hide amounts</button>
            {actions}
          </div>
        </div>
        {older ? <div className="pm-notice mo-older"><p><strong>{read.read} of {read.read + older} statements are fully read.</strong> The rest hold the earlier months of this page.</p>{actions}</div> : null}
        <div className="mo-pick-row">
          <div className="pm-chips" role="group" aria-label="How far back">
            {RANGES.filter((r) => !r.months || snaps[0].month < addMonths(last.month, -r.months + 1)).map((r) => <button key={r.id} type="button" className="pm-chip" aria-pressed={range === r.id} onClick={() => { setRange(r.id); setChosen(null) }}>{r.name}</button>)}
          </div>
          {asset ? <button type="button" className="pm-textbtn" onClick={() => setAsset(null)}>Show everything</button> : null}
        </div>
        {many ? (
          <div className="pm-panel">
            <ValueChart
              points={p.points.map((x) => ({ asOf: x.asOf, value: x.total, put: x.put, gap: x.missing.length > 0 }))}
              chosen={found < 0 ? null : found}
              onChoose={(i) => setChosen(i === null ? null : p.points[i].asOf)}
              label={`${what} by month`}
              names={['Worth', 'Put in']}
              read={(i) => {
                const x = p.points[i]
                return <p><strong>{inFull(x.asOf)}</strong> <Amount paise={x.total} />, with <Amount paise={x.put} /> put in. <span className="pm-muted">{x.total >= x.put ? 'Growth' : 'Down'} <Amount paise={Math.abs(x.total - x.put)} /></span></p>
              }}
            />
            <p className="mo-acc__note">“Put in” is what it was worth on {inFull(start.asOf)} plus everything you added after.{p.points.some((x) => x.missing.length) ? ' The line is dotted across months with no statement.' : ''}</p>
          </div>
        ) : null}
        {many ? (
          <dl className="pm-panel mo-stats">
            <div><dt>Return a year</dt><dd className="pm-num">{p.rate === null ? percent(p.change) : percent(p.rate)}</dd><dd className="mo-stats__note">{p.rate === null ? `since ${inShort(start.asOf)}, under a year` : 'allows for when money went in'}</dd></div>
            {against ? <div><dt>Same money in a Nifty 50 index fund</dt><dd className="pm-num">{against.rate === null ? <Amount paise={against.total} /> : percent(against.rate)}</dd><dd className="mo-stats__note"><Amount paise={Math.abs(ahead)} /> {ahead >= 0 ? 'less' : 'more'} than you have</dd></div> : null}
            <div><dt>Biggest fall</dt><dd className="pm-num">{p.fall ? percent(p.fall.depth) : 'None'}</dd><dd className="mo-stats__note">{p.fall ? `lowest in ${inShort(p.fall.low)}, ${p.fall.back ? `made up by ${inShort(p.fall.back)}` : 'not made up yet'}` : 'between month ends'}</dd></div>
            <div><dt>Statements read</dt><dd className="pm-num">{read.read}{read.unread ? ` of ${read.found}` : ''}</dd><dd className="mo-stats__note">{read.checked === 0 ? 'none prints a total to check' : read.matched === read.checked ? 'every total matches the statement' : `${read.checked - read.matched} do not match the printed total`}</dd></div>
          </dl>
        ) : null}
      </section>

      <div className="mo-section mo-pair mo-pair--mix">
        <Mix mix={whole.mix} total={whole.total} targets={state.targets} onTargets={(targets) => onChange((s) => ({ ...s, targets }))} asset={asset} onAsset={(id) => { setAsset(id); setChosen(null) }} />
        {many ? <HelpedAndHurt p={p} onOpen={show} /> : null}
      </div>

      <MonthMoves p={p} chosen={at} onChoose={(i) => setChosen(p.points[i].asOf)} />

      {p.years.length ? (
        <section className="mo-section" aria-labelledby="mo-years-h">
          <h2 id="mo-years-h" className="pm-h2">Year by year</h2>
          <table className="pm-table mo-hold">
            <thead><tr><th scope="col">Year</th><th scope="col" className="pm-table__num">You added</th><th scope="col" className="pm-table__num">The market</th><th scope="col" className="pm-table__num">Growth</th><th scope="col" className="pm-table__num">Year end</th></tr></thead>
            <tbody>
              {[...p.years].reverse().map((y) => (
                <tr key={y.year}>
                  <td data-head>{y.year}{y.to.slice(5, 7) !== '12' ? <span className="mo-row__meta">to {inFull(y.to)}</span> : y.from.slice(0, 4) === y.year ? <span className="mo-row__meta">from {inFull(y.from)}</span> : null}</td>
                  <td className="pm-table__num" data-label="You added"><Amount paise={y.added} /></td>
                  <td className="pm-table__num" data-label="The market"><Amount paise={y.grew} plus /></td>
                  <td className="pm-table__num" data-label="Growth">{percent(y.rate)}</td>
                  <td className="pm-table__num" data-label="Year end"><Amount paise={y.end} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {asset ? null : <MixOverTime points={mix} />}
      <AllHoldings p={p} onOpen={show} />
      {asset ? null : <InsideFunds p={whole} data={inside} />}
      {asset ? null : <SinceTheStart p={whole} trades={state.trades} today={today} add={actions} />}
      {asset ? null : <PaidToYou money={money} />}
      <p className="mo-note mo-section">Growth is the change in price on the units you already held. Anything bought or sold inside a month counts at that month’s closing price, so returns are close estimates. Dividends paid to your bank are not in them.{read.gaps.length ? ` No statement was found for ${read.gaps.length === 1 ? monthYear(read.gaps[0]) : `${read.gaps.length} months`}; NSDL sends one only for months with a transaction, and otherwise every six months.` : ''}</p>
    </HideAmounts>
  )
}
