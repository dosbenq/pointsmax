'use client'

import { useMemo } from 'react'
import { lookInside, type InsideData } from '@/lib/money/inside'
import { lifetime, TAX, taxToday, type Trade } from '@/lib/money/trades'
import type { Portfolio } from '@/lib/money/portfolio'
import { Amount } from './amount'
import { inFull, percent } from './words'

/** What was really paid, once purchases are on file. Without them it says how to get them. */
export function SinceTheStart({ p, trades, today, add }: { p: Portfolio; trades: Trade[]; today: string; add: React.ReactNode }) {
  const life = useMemo(() => lifetime(p, trades), [p, trades])
  if (!life) {
    return (
      <section className="mo-section" aria-labelledby="mo-cost-h">
        <h2 id="mo-cost-h" className="pm-h2">What you really paid</h2>
        <div className="pm-panel mo-ask">
          <p>NSDL’s statements do not say what you paid, so growth above starts from your first statement. Two files fill that in, and the tax a sale would bring:</p>
          <ul>
            <li><strong>Funds:</strong> a “detailed” statement from CAMS and KFintech, from 1 January 1990, with zero-balance folios.</li>
            <li><strong>Shares:</strong> your broker’s trade file. In Zerodha it is Console, Reports, Tradebook, one year at a time.</li>
          </ul>
          {add}
        </div>
      </section>
    )
  }
  const tax = taxToday(p, life, today)
  const ranked = [...life.known.values()].map((k) => ({ ...k, name: p.positions.find((x) => x.key === k.key)!.name, gain: k.value - k.cost + k.taken })).sort((a, b) => b.gain - a.gain)
  return (
    <>
      <section className="mo-section" aria-labelledby="mo-cost-h">
        <h2 id="mo-cost-h" className="pm-h2">Since you first bought</h2>
        <p className="mo-say">You paid <Amount paise={life.cost} /> for what is now worth <Amount paise={life.value} />.{life.unknown.length ? ` ${life.unknown.length} ${life.unknown.length === 1 ? 'holding is' : 'holdings are'} left out, because not every purchase is on file.` : ''}</p>
        <dl className="pm-panel mo-stats mo-stats--first">
          <div><dt>Gain in all</dt><dd><Amount paise={life.gain} plus /></dd><dd className="mo-stats__note">with gains already taken</dd></div>
          <div><dt>Return a year</dt><dd className="pm-num">{life.rate === null ? 'Too soon' : percent(life.rate)}</dd><dd className="mo-stats__note">since {inFull(life.first)}</dd></div>
          <div><dt>Purchases on file</dt><dd className="pm-num">{life.known.size} of {p.positions.length}</dd><dd className="mo-stats__note">holdings whose units add up</dd></div>
        </dl>
        <table className="pm-table mo-hold mo-hold--cost">
          <thead><tr><th scope="col">Holding</th><th scope="col" className="pm-table__num">Worth</th><th scope="col" className="pm-table__num">You paid</th><th scope="col" className="pm-table__num">Gain</th><th scope="col" className="pm-table__num">Return a year</th></tr></thead>
          <tbody>
            {ranked.map((k) => (
              <tr key={k.key}>
                <td data-head>{k.name}<span className="mo-row__meta">first bought {inFull(k.first)}</span></td>
                <td className="pm-table__num" data-label="Worth"><Amount paise={k.value} /></td>
                <td className="pm-table__num" data-label="You paid"><Amount paise={k.cost} /></td>
                <td className="pm-table__num" data-label="Gain"><Amount paise={k.gain} plus /></td>
                <td className="pm-table__num" data-label="Return a year">{k.rate === null ? <span className="pm-muted">Under a year</span> : percent(k.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mo-add-row">{add}</div>
      </section>

      <section className="mo-section" aria-labelledby="mo-tax-h">
        <h2 id="mo-tax-h" className="pm-h2">Tax if you sold today</h2>
        <p className="mo-say">Selling every share and equity fund on this list today would bring about <strong><Amount paise={tax.tax} /></strong> of tax, before cess and any surcharge.</p>
        <dl className="pm-panel mo-stats mo-stats--first">
          <div><dt>Held over a year</dt><dd><Amount paise={tax.longGain} plus /></dd><dd className="mo-stats__note">{percent(TAX.long)} above the first <Amount paise={TAX.free} /> a year; <Amount paise={tax.free} /> of that is unused</dd></div>
          <div><dt>Held a year or less</dt><dd><Amount paise={tax.shortGain} plus /></dd><dd className="mo-stats__note">{percent(TAX.short, 0)} of the gain</dd></div>
          {tax.soon ? <div><dt>Turning a year old soon</dt><dd><Amount paise={tax.soon.gain} /></dd><dd className="mo-stats__note">of gain, from {inFull(tax.soon.on)}</dd></div> : null}
          {tax.other.length ? <div><dt>Taxed another way</dt><dd><Amount paise={tax.other.reduce((n, o) => n + o.gain, 0)} plus /></dd><dd className="mo-stats__note">debt, gold and mixed funds: depends on when you bought and your income</dd></div> : null}
        </dl>
        <p className="mo-note mo-under">An estimate, not advice. Rates are for the tax year 2026-27, from the Income-tax Act 2025, checked {inFull(TAX.checked)}. Units bought before February 2018 may owe less than this.</p>
      </section>
    </>
  )
}

const SIZE_NAMES = { large: 'Large companies', mid: 'Mid-sized', small: 'Small' } as const

/** Through the funds, to the companies. Shown only where the funds' own lists are known. */
export function InsideFunds({ p, data }: { p: Portfolio; data: InsideData | null }) {
  const inside = useMemo(() => (data ? lookInside(p, data) : null), [p, data])
  if (!inside) return null
  const top = inside.companies.slice(0, 8)
  const most = top[0].share
  const sectorMost = inside.sectors[0].share
  const pair = inside.overlaps[0]
  return (
    <section className="mo-section" aria-labelledby="mo-in-h">
      <h2 id="mo-in-h" className="pm-h2">Inside your funds</h2>
      <p className="mo-say">
        Across your shares and funds, {percent(top[0].share)} of your equity is in {top[0].name}{top[0].ways > 1 ? `, held ${top[0].ways} ways` : ''}.
        {pair && pair.share >= 0.2 ? <> {pair.a} and {pair.b} are {percent(pair.share, 0)} the same.</> : null}
        {inside.unseen.length ? ` ${inside.unseen.length} ${inside.unseen.length === 1 ? 'holding' : 'holdings'} could not be seen into.` : ''}
      </p>
      <div className="mo-inside">
        <div className="pm-panel"><h3>Sectors</h3><ul className="mo-bars">{inside.sectors.slice(0, 8).map((s) => <li key={s.name}><span>{s.name}</span><span className="pm-num">{percent(s.share)}</span><i aria-hidden style={{ width: `${(s.share / sectorMost) * 100}%` }} /></li>)}</ul></div>
        <div className="pm-panel"><h3>Largest companies</h3><ul className="mo-bars">{top.map((c) => <li key={c.isin}><span>{c.name}</span><span className="pm-num">{percent(c.share)}</span><i aria-hidden style={{ width: `${(c.share / most) * 100}%` }} /></li>)}</ul></div>
        <div className="pm-panel">
          <h3>Company size</h3>
          <ul className="mo-bars">{(['large', 'mid', 'small'] as const).map((s) => <li key={s}><span>{SIZE_NAMES[s]}</span><span className="pm-num">{percent(inside.sizes[s], 0)}</span><i aria-hidden style={{ width: `${inside.sizes[s] * 100}%` }} /></li>)}</ul>
          {inside.overlaps.length ? <><h3>How alike your funds are</h3><ul className="mo-lines">{inside.overlaps.slice(0, 4).map((o) => <li key={o.a + o.b}><span>{o.a} and {o.b}</span><span className="pm-num">{percent(o.share, 0)}</span></li>)}</ul></> : null}
        </div>
      </div>
    </section>
  )
}
