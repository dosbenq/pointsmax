'use client'

import { useMemo } from 'react'
import { lifetime, TAX, taxToday, type Trade } from '@/lib/money/trades'
import type { Portfolio } from '@/lib/money/portfolio'
import { Amount } from './amount'
import { percent } from './words'
import { useRegion, useWords } from './region'
import { UsTax } from './us/UsTax'

/** What was really paid, once purchases are on file. Without them it says how to get them. */
export function SinceTheStart({ p, trades, today, add }: { p: Portfolio; trades: Trade[]; today: string; add: React.ReactNode }) {
  const write = useWords()
  const us = useRegion().id === 'us'
  const life = useMemo(() => lifetime(p, trades), [p, trades])
  if (!life) {
    return (
      <section className="mo-section" aria-labelledby="mo-cost-h">
        <h2 id="mo-cost-h" className="pm-h2">What you really paid</h2>
        <div className="pm-panel mo-ask">
          <ul>
            {us ? <li><strong>Every account:</strong> your broker’s history or activity as a CSV, from the year you opened it.</li> : <>
            <li><strong>Funds:</strong> “detailed” CAMS and KFintech statement, from 1 January 1990, with zero-balance folios.</li>
            <li><strong>Shares:</strong> your broker’s trade file (Zerodha: Console, Reports, Tradebook).</li></>}
          </ul>
          {add}
        </div>
      </section>
    )
  }
  const tax = us ? null : taxToday(p, life, today)
  return (
    <>
      <section className="mo-section" aria-labelledby="mo-cost-h">
        <h2 id="mo-cost-h" className="pm-h2">Since you first bought</h2>
        <p className="mo-say">You paid <Amount paise={life.cost} /> for what is now worth <Amount paise={life.value} />.{life.unknown.length ? ` ${life.unknown.length} ${life.unknown.length === 1 ? 'holding is' : 'holdings are'} left out, because not every purchase is on file.` : ''}</p>
        <dl className="pm-panel mo-stats mo-stats--first">
          <div><dt>Gain in all</dt><dd><Amount paise={life.gain} plus /></dd><dd className="mo-stats__note">with gains already taken</dd></div>
          <div><dt>Return a year</dt><dd className="pm-num">{life.rate === null ? life.first ? 'Too soon' : 'Not known' : percent(life.rate)}</dd><dd className="mo-stats__note">{life.first ? <>since {write.inFull(life.first)}</> : 'dates not on file'}</dd></div>
          <div><dt>Purchases on file</dt><dd className="pm-num">{life.known.size} of {p.positions.length}</dd><dd className="mo-stats__note">holdings</dd></div>
        </dl>
        <div className="mo-add-row">{add}</div>
      </section>

      {us ? <UsTax p={p} life={life} today={today} /> : null}
      {tax ? <section className="mo-section" aria-labelledby="mo-tax-h">
        <h2 id="mo-tax-h" className="pm-h2">Tax if you sold today</h2>
        <p className="mo-say">Selling every share and equity fund on this list today would bring about <strong><Amount paise={tax.tax} /></strong> of tax, before cess and any surcharge.</p>
        <dl className="pm-panel mo-stats mo-stats--first">
          <div><dt>Held over a year</dt><dd><Amount paise={tax.longGain} plus /></dd><dd className="mo-stats__note">{percent(TAX.long)} above the first {write.rupees(TAX.free)} a year; <Amount paise={tax.free} /> of that is unused</dd></div>
          <div><dt>Held a year or less</dt><dd><Amount paise={tax.shortGain} plus /></dd><dd className="mo-stats__note">{percent(TAX.short, 0)} of the gain</dd></div>
          {tax.soon ? <div><dt>Turning a year old soon</dt><dd><Amount paise={tax.soon.gain} /></dd><dd className="mo-stats__note">of gain, from {write.inFull(tax.soon.on)}</dd></div> : null}
          {tax.other.length ? <div><dt>Taxed another way</dt><dd><Amount paise={tax.other.reduce((n, o) => n + o.gain, 0)} plus /></dd><dd className="mo-stats__note">debt, gold and mixed funds</dd></div> : null}
        </dl>
        <p className="mo-note mo-under">An estimate, not advice. Rates for 2026-27, checked {write.inFull(TAX.checked)}.</p>
      </section> : null}
    </>
  )
}

/** Through the funds, to the companies. Shown only where the funds' own lists are known. */
/** What was paid for each holding whose purchases are all on file. */
export function CostTable({ p, trades }: { p: Portfolio; trades: Trade[] }) {
  const write = useWords()
  const life = useMemo(() => lifetime(p, trades), [p, trades])
  if (!life) return null
  const ranked = [...life.known.values()].map((k) => ({ ...k, name: p.positions.find((x) => x.key === k.key)!.name, gain: k.value - k.cost + k.taken })).sort((a, b) => b.gain - a.gain)
  return (
    <section className="mo-section" aria-labelledby="mo-cost-t">
      <h2 id="mo-cost-t" className="pm-h2">What you paid</h2>
      <table className="pm-table mo-hold mo-hold--cost">
        <thead><tr><th scope="col">Holding</th><th scope="col" className="pm-table__num">Worth</th><th scope="col" className="pm-table__num">You paid</th><th scope="col" className="pm-table__num">Gain</th><th scope="col" className="pm-table__num">Return a year</th></tr></thead>
        <tbody>
          {ranked.map((k) => (
            <tr key={k.key}>
              <td data-head>{k.name}<span className="mo-row__meta">{k.first ? <>first bought {write.inFull(k.first)}</> : 'dates not on file'}</span></td>
              <td className="pm-table__num" data-label="Worth"><Amount paise={k.value} /></td>
              <td className="pm-table__num" data-label="You paid"><Amount paise={k.cost} /></td>
              <td className="pm-table__num" data-label="Gain"><Amount paise={k.gain} plus /></td>
              <td className="pm-table__num" data-label="Return a year">{k.rate === null ? <span className="pm-muted">{k.first ? 'Under a year' : 'Not known'}</span> : percent(k.rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
