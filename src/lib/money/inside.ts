// Looking through funds to the companies they own. Funds publish their
// portfolios each month; with those lists, holdings turn into companies,
// sectors and sizes. Pure; shares are fractions of one.

import type { Portfolio } from './portfolio'

export type CompanySize = 'large' | 'mid' | 'small'

export interface FundInside {
  asOf: string
  /** Each company's part of the fund. What is missing from one is cash and the rest. */
  companies: { isin: string; share: number }[]
}

/** The shared file: the same for every visitor, so asking for it says nothing about what anyone holds. */
export interface InsideData {
  funds: Record<string, FundInside>
  companies: Record<string, { name: string; sector: string; size: CompanySize }>
}

export interface Inside {
  /** The part of shares and equity funds that could be seen into. */
  seen: number
  total: number
  unseen: string[]
  /** `direct` is the part of it held as shares, not through a fund. */
  companies: { isin: string; name: string; sector: string; value: number; share: number; ways: number; direct: number }[]
  sectors: { name: string; share: number }[]
  sizes: Record<CompanySize, number>
  overlaps: { a: string; b: string; share: number }[]
}

export function lookInside(p: Portfolio, data: InsideData): Inside | null {
  const mine = p.positions.filter((x) => x.asset === 'equity' || x.asset === 'shares')
  if (!mine.length) return null
  const held = new Map<string, { value: number; ways: number; own: number }>()
  const add = (isin: string, value: number, own = 0) => {
    const h = held.get(isin) ?? { value: 0, ways: 0, own: 0 }
    held.set(isin, { value: h.value + value, ways: h.ways + 1, own: h.own + own })
  }
  const unseen: string[] = []
  let seen = 0
  for (const x of mine) {
    const code = x.isins.find((i) => (x.asset === 'shares' ? data.companies[i] : data.funds[i]))
    if (!code) {
      unseen.push(x.name)
      continue
    }
    seen += x.value
    if (x.asset === 'shares') add(code, x.value, x.value)
    else for (const c of data.funds[code].companies) add(c.isin, x.value * c.share)
  }
  if (!seen) return null
  const reached = [...held.values()].reduce((n, h) => n + h.value, 0)
  const sectors = new Map<string, number>()
  const sizes: Record<CompanySize, number> = { large: 0, mid: 0, small: 0 }
  const companies = [...held].map(([isin, h]) => {
    const c = data.companies[isin]
    const share = h.value / reached
    sectors.set(c?.sector ?? 'Not known', (sectors.get(c?.sector ?? 'Not known') ?? 0) + share)
    if (c) sizes[c.size] += share
    return { isin, name: c?.name ?? isin, sector: c?.sector ?? 'Not known', value: Math.round(h.value), share, ways: h.ways, direct: h.value ? h.own / h.value : 0 }
  })
  const funds = mine.filter((x) => x.asset === 'equity' && x.isins.some((i) => data.funds[i]))
  const overlaps = funds.flatMap((a, i) => funds.slice(i + 1).map((b) => {
    const [fa, fb] = [a, b].map((x) => new Map(data.funds[x.isins.find((c) => data.funds[c])!].companies.map((c) => [c.isin, c.share])))
    return { a: a.name, b: b.name, share: [...fa].reduce((n, [isin, s]) => n + Math.min(s, fb.get(isin) ?? 0), 0) }
  }))
  return {
    seen,
    total: mine.reduce((n, x) => n + x.value, 0),
    unseen,
    companies: companies.sort((a, b) => b.value - a.value),
    sectors: [...sectors].map(([name, share]) => ({ name, share })).sort((a, b) => b.share - a.share),
    sizes,
    overlaps: overlaps.sort((a, b) => b.share - a.share),
  }
}
