'use client'

import Link from 'next/link'
import { useId } from 'react'
import { CABIN_LABEL, CABINS, covers, walletMiles, type Cabin, type Trip } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { replaceSearch, useSearch } from '@/lib/hooks/use-search'
import { useToday } from '@/lib/hooks/use-today'
import { Emblem } from '@/components/ui/Emblem'
import { LiveRegion } from '@/components/ui/live-region'

export interface PlacePriceView {
  programme: string
  name: string
  to: string
  zone: string | null
  on: string | null
  table: string
  trip: Trip
  prices: Partial<Record<Cabin, number>>
}

export interface PlaceOption {
  id: string
  name: string
  region: string
  /** pricesTo() for this place, computed on the server. */
  prices: PlacePriceView[]
  /** cheapestTo() in economy, one way. */
  cheapest: { programme: string; name: string; miles: number } | null
}

const PARAM = 'to'

/**
 * "Where do you want to fly?": pick a place, see every programme with a
 * published price from India to it and the price in each cabin (pricesTo()).
 * With a wallet, prices its points already pay for are ticked (walletMiles()).
 * The choice is kept in the address (?to=) so it can be shared.
 */
export function PlaceFinder({ places }: { places: PlaceOption[] }) {
  const id = useId()
  const search = useSearch()
  const chosen = places.find((p) => p.id === new URLSearchParams(search).get(PARAM)) ?? null
  const { state, hydrated } = useWallet()
  const today = useToday()
  const holdings = hydrated ? state.cards.map((c) => ({ card: c.card, balance: c.balance })) : []
  const miles = holdings.some((h) => h.balance) ? walletMiles(data, holdings, today) : null
  const regions = [...new Set(places.map((p) => p.region))]
  const pick = (v: string) => {
    if (v) document.documentElement.dataset.pf = v
    else delete document.documentElement.dataset.pf
    replaceSearch(v ? `?${PARAM}=${encodeURIComponent(v)}` : '')
  }
  const live = chosen ? `${chosen.prices.length} ${chosen.prices.length === 1 ? 'programme has' : 'programmes have'} a published price to ${chosen.name}.` : ''

  // Before paint (the index page's script): a ?to= in the address sets html[data-pf], and
  // the rule below shows that place's prices, which the server rendered hidden, so a shared
  // link opens with its result in place and nothing moves when the page hydrates.
  const css = places.map((p) => `html[data-pf="${p.id}"] .pf-result[data-place="${p.id}"]{display:block}`).join('') + 'html[data-pf] .pf-empty{display:none}'
  return (
    <section aria-labelledby={`${id}-h`} className="pf pm-panel">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <h2 id={`${id}-h`} className="pm-h2 pf-title">Where do you want to fly?</h2>
      <p className="pf-lead">Pick a place to see which programmes publish a price to it from India, and what it costs in each cabin.</p>
      <div className="pf-field">
        <label htmlFor={`${id}-place`} className="pm-fieldlabel">Destination</label>
        <select id={`${id}-place`} className="pm-input pf-select" value={chosen?.id ?? ''} onChange={(e) => pick(e.target.value)}>
          <option value="">Choose a place</option>
          {regions.map((r) => (
            <optgroup key={r} label={r}>
              {places.filter((p) => p.region === r).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      <LiveRegion text={live} />
      {places.map((pl) => {
        const cabins = CABINS.filter((c) => pl.prices.some((r) => r.prices[c] != null))
        return (
        <div key={pl.id} className="pf-result" data-place={pl.id} hidden={chosen?.id !== pl.id}>
          {pl.cheapest ? (
            <p className="pf-best">
              Cheapest one way in economy: <strong>{pl.cheapest.name}</strong>, {formatNumber(pl.cheapest.miles)} miles.
            </p>
          ) : null}
          <table className="ap-table pf-table">
            <caption className="sr-only">Published prices from India to {pl.name}</caption>
            <thead>
              <tr>
                <th scope="col">Programme</th>
                {cabins.map((c) => <th key={c} scope="col" className="ap-num">{CABIN_LABEL[c]}</th>)}
              </tr>
            </thead>
            <tbody>
              {pl.prices.map((r) => {
                const mine = miles?.get(r.programme) ?? null
                const sub = [r.to, r.on ? `on ${r.on}` : null, r.zone, r.table].filter(Boolean).join(' · ')
                return (
                  <tr key={r.programme}>
                    <th scope="row" className="ap-to">
                      <Link href={`/programs/${r.programme}#pp-cost`} className="pf-prog">
                        <Emblem slug={r.programme} size={28} />
                        <span>
                          <span className="ap-to__name">{r.name}{r.trip === 'round-trip' ? <span className="pm-tag pf-trip">Round trip</span> : null}</span>
                          <span className="ap-to__sub">{sub}</span>
                        </span>
                      </Link>
                    </th>
                    {cabins.map((c) => {
                      const price = r.prices[c]
                      if (price == null) return <td key={c} className="ap-num ap-none" data-label={CABIN_LABEL[c]}><span className="pm-muted" aria-label="Not on the chart">–</span></td>
                      const paid = covers(mine, price)
                      return (
                        <td key={c} className="ap-num" data-label={CABIN_LABEL[c]}>
                          <span className="ap-fixed" {...(paid ? { 'data-paid': '' } : {})}>
                            <span className="ap-tick" aria-hidden>{paid ? <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}</span>
                            {formatNumber(price)}
                            {paid ? <span className="sr-only"> (your points pay for this)</span> : null}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="ap-hint">
            One way for one person unless marked round trip; taxes and surcharges are extra.
            {miles ? ' Ticked prices are ones the points in your wallet already pay for.' : ' Add your cards and points to your wallet and the prices they pay for are ticked.'}
            {' '}A price is not a promise of a seat: airlines release award seats as they choose.
          </p>
        </div>
        )
      })}
        <p className="pf-empty" hidden={Boolean(chosen)}>{places.length} places have at least one published price. Programmes whose charts we have not read are not listed here.</p>
    </section>
  )
}
