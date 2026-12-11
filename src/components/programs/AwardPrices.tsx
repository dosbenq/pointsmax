'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CABIN_LABEL, cabinsIn, covers, walletIn, type AwardTable } from '@/lib/guide/calc'
import { formatNumber, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { useToday } from '@/lib/hooks/use-today'
import { walletLine } from './model'
import { setTarget } from './target-store'

/**
 * "What a ticket costs": the programme's official prices, one table at a time
 * (Saver, Advantage, partners...). With a wallet, the prices its points already
 * pay for are ticked and one line says which cards make the miles (walletIn(),
 * the same figure as the home page). A tapped price fills "I need" in "Cards
 * that transfer here" below.
 */
export function AwardPrices({ programme, tables }: { programme: string; tables: AwardTable[] }) {
  const p = data.programme(programme)!
  const unit = unitWord(p.kind)
  const [shown, setShown] = useState(tables[0].id)
  const table = tables.find((t) => t.id === shown) ?? tables[0]
  const cabins = cabinsIn(table)
  const { state, hydrated } = useWallet()
  const today = useToday()
  const holdings = hydrated ? state.cards.map((c) => ({ card: c.card, balance: c.balance })) : []
  const line = walletLine(data, holdings.length ? walletIn(data, holdings, programme, today) : null, unit)
  const trip = table.trip === 'round-trip' ? 'round trip' : 'one way'

  const use = (miles: number) => {
    setTarget(miles)
    const field = document.getElementById('pp-target')
    document.getElementById('pp-cards')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    field?.focus({ preventScroll: true })
  }

  return (
    <div className="ap" {...(hydrated ? { 'data-hydrated': '' } : {})}>
      {tables.length > 1 ? (
        <div className="pm-chips ap-chips" role="group" aria-label="Which prices">
          {tables.map((t) => (
            <button key={t.id} type="button" className="pm-chip" aria-pressed={t.id === table.id} onClick={() => setShown(t.id)}>{t.title}</button>
          ))}
        </div>
      ) : null}
      <p className="ap-note">{table.note} {table.fromIndia ? `${unit[0].toUpperCase()}${unit.slice(1)} for one person, ${trip}.` : `${unit[0].toUpperCase()}${unit.slice(1)} for one person, ${trip}, not from India.`}</p>
      <p className="ap-wallet" data-on={line.text ? '' : undefined}>
        {line.text ?? <>Add your cards and points to <Link href="/wallet" className="pm-link">your wallet</Link> to see which of these prices you can already pay.</>}
      </p>
      <table className="ap-table">
        <caption className="sr-only">{table.title}: {unit}, {trip}</caption>
        <thead>
          <tr>
            <th scope="col">To</th>
            {cabins.map((c) => <th key={c} scope="col" className="ap-num">{CABIN_LABEL[c]}</th>)}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r) => {
            const sub = [r.from !== 'India' ? `From ${r.from}` : null, r.on ? `On ${r.on}` : null, r.zone].filter(Boolean).join(' · ')
            return (
              <tr key={r.id}>
                <th scope="row" className="ap-to">
                  <span className="ap-to__name">{r.to}</span>
                  {sub ? <span className="ap-to__sub">{sub}</span> : null}
                </th>
                {cabins.map((c) => {
                  const miles = r.prices[c]
                  if (miles == null) return <td key={c} className="ap-num ap-none" data-label={CABIN_LABEL[c]}><span className="pm-muted" aria-label="Not on the chart">–</span></td>
                  const paid = covers(line.miles, miles)
                  return (
                    <td key={c} className="ap-num" data-label={CABIN_LABEL[c]}>
                      <button
                        type="button"
                        className="ap-price"
                        {...(paid ? { 'data-paid': '' } : {})}
                        onClick={() => use(miles)}
                        aria-label={`${formatNumber(miles)} ${unit}, ${CABIN_LABEL[c].toLowerCase()} to ${r.to}${paid ? ', your points pay for this' : ''}. Find the card points it takes.`}
                      >
                        <span className="ap-tick" aria-hidden>{paid ? <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}</span>
                        {formatNumber(miles)}
                      </button>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="ap-hint">Tap a price to see how many card points it takes.</p>
    </div>
  )
}
