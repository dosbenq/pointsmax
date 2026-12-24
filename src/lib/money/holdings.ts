// Reads a consolidated account statement (NSDL, CDSL, CAMS or KFintech): what
// is held and what it is worth. The layouts differ, but every holding has an
// ISIN, and units times price equals the value printed beside them; that sum
// is how the right three numbers are found.

import { lineText, type Line } from './lines'
import { datesIn } from './dates'
import type { Holding, HoldingsInfo, ReadStatement } from './types'
import { readFundTrades } from './trades'
import type { SourceId } from './sources'

/** INE: companies. INF: funds. IN0: government bonds, gold bonds among them. IN9: shares with other rights. */
const ISIN = /\bIN[EF09][0-9A-Z]{8}\d\b/
const HOLDINGS = /consolidated account (statement|summary)|consolidated portfolio|\bCAS\b/i

export const looksLikeHoldings = (lines: Line[]): boolean => HOLDINGS.test(lines.slice(0, 120).map(lineText).join('\n')) && lines.some((l) => ISIN.test(lineText(l)))

const NUMBER = /^\d[\d,]*(?:\.\d+)?$|^\.\d+$/
const toNumber = (t: string): number => Number(t.replace(/,/g, ''))

/** Units, price and value among a row's numbers: the pair that multiplies to a third. The largest value wins. */
export function unitsPriceValue(numbers: number[]): { units: number; price: number; value: number } | null {
  let best: { units: number; price: number; value: number } | null = null
  for (let v = numbers.length - 1; v >= 2; v--) {
    for (let p = v - 1; p >= 1; p--) {
      for (let u = p - 1; u >= 0; u--) {
        const [units, price, value] = [numbers[u], numbers[p], numbers[v]]
        if (!units || !price || !value) continue
        if (Math.abs(units * price - value) <= Math.max(0.6, value * 0.0005) && (!best || value > best.value)) best = { units, price, value }
      }
    }
  }
  return best
}

/** What an ISIN is. In a company's own code the eighth and ninth characters say which kind of paper it is: 01 is a share, 07 and 08 are bonds, 14 and 16 short-term paper. */
export function kindOf(isin: string, name = ''): Holding['kind'] {
  if (isin.startsWith('INF')) return 'fund'
  if (isin.startsWith('IN0')) return /gold|\bsgb/i.test(name) ? 'gold' : 'bond'
  if (isin.startsWith('INE')) return /^(07|08|14|16)$/.test(isin.slice(7, 9)) ? 'bond' : 'share'
  return isin.startsWith('IN9') ? 'share' : 'other'
}

/** The day a statement speaks for: the end of the period it names, then an "as on" date, then the latest date near the top. */
export function statementDay(text: string[]): string {
  const head = text.slice(0, 80)
  const near = (words: RegExp) => head.flatMap((t, i) => (words.test(t) ? [datesIn(`${t} ${datesIn(t).length ? '' : (head[i + 1] ?? '')}`)] : [])).find((d) => d.length > 0)
  const named = near(/\bperiod\b|\bfrom\b.*\bto\b/i) ?? near(/\bas (on|of|at)\b/i)
  return named?.sort().at(-1) ?? datesIn(head.join('\n')).sort().at(-1) ?? datesIn(text.join('\n')).sort().at(-1) ?? '1970-01-01'
}

const TOTAL = /(consolidated portfolio value|total portfolio value|grand total)\D*?([\d,]+\.\d{2})\b/i
/** The total the statement prints for everything held, in paise. */
export function printedTotal(text: string[]): number | null {
  for (let i = 0; i < text.length; i++) {
    const found = text[i].match(TOTAL) ?? (/portfolio value|grand total/i.test(text[i]) ? `${text[i]} ${text[i + 1] ?? ''}`.match(TOTAL) : null)
    if (found) return Math.round(toNumber(found[2]) * 100)
  }
  return null
}

function tidy(name: string): string {
  return name
    .replace(ISIN, ' ')
    .replace(/\(?\b(advisor|registrar|isin|folio no)\b.*$/i, ' ')
    .replace(/^[A-Z0-9]{2,8}-(?=[A-Z])/i, '')
    .replace(/[-–\s(]*\(?(erstwhile|formerly|non[- ]demat|demat)\b.*$/i, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-:#*]+|[\s\-:(]+$/g, '')
    .slice(0, 90)
}

export function readHoldings(lines: Line[], known: SourceId | null): ReadStatement {
  const text = lines.map(lineText)
  const items = new Map<string, Holding>()
  const add = (isin: string, name: string, units: number, value: number) => {
    const paise = Math.round(value * 100)
    const held = items.get(isin)
    if (held) {
      held.units += units
      held.value += paise
    } else items.set(isin, { isin, name: tidy(name) || isin, kind: kindOf(isin, name), units, value: paise })
  }

  // CAMS and KFintech: a scheme head with the ISIN, and further down its closing balance and market value.
  if (text.some((t) => /closing unit balance/i.test(t))) {
    let scheme: { isin: string; name: string } | null = null
    for (let i = 0; i < text.length; i++) {
      const isin = text[i].match(ISIN)?.[0]
      if (isin) scheme = { isin, name: text[i].slice(0, text[i].indexOf(isin)) || text[i - 1] || '' }
      if (!/closing unit balance/i.test(text[i]) || !scheme) continue
      const near = text.slice(i, i + 3).join(' ')
      const units = near.match(/closing unit balance\s*:?\s*([\d,.]+)/i)
      const value = near.match(/(?:market value|valuation)\s+on[^:]*:\s*(?:inr|rs\.?)?\s*([\d,.]+)/i)
      if (units && value && toNumber(value[1]) > 0) add(scheme.isin, scheme.name, toNumber(units[1]), toNumber(value[1]))
      scheme = null
    }
  }

  if (!items.size) {
    for (let i = 0; i < lines.length; i++) {
      const isin = text[i].match(ISIN)?.[0]
      if (!isin) continue
      // A row may wrap: its numbers can sit on the lines just below, up to the next ISIN.
      let end = i
      while (end + 1 < lines.length && end - i < 3 && lines[end + 1].page === lines[i].page && !ISIN.test(text[end + 1])) end++
      let found: ReturnType<typeof unitsPriceValue> = null
      for (let to = i; to <= end && !found; to++) {
        found = unitsPriceValue(lines.slice(i, to + 1).flatMap((l) => l.words.map((w) => w.t)).filter((t) => NUMBER.test(t)).map(toNumber))
      }
      if (!found) continue
      const words = lines[i].words.map((w) => w.t).filter((t) => t !== isin && !NUMBER.test(t))
      add(isin, words.join(' '), found.units, found.value)
    }
  }

  if (!items.size) return { kind: 'unknown' }
  const head = text.slice(0, 80).join('\n')
  const holdings: HoldingsInfo = {
    source: known ?? (/nsdl/i.test(head) ? 'nsdl' : /cdsl|central depository/i.test(head) ? 'cdsl' : /kfin/i.test(head) ? 'kfin' : 'cams'),
    asOf: statementDay(text),
    items: [...items.values()].sort((a, b) => b.value - a.value),
    printed: printedTotal(text),
  }
  const trades = readFundTrades(lines)
  return { kind: 'holdings', holdings, ...(trades.length ? { trades } : {}) }
}
