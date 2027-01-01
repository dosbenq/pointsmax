// The files American banks, cards and brokers let people download: CSV, and
// the Quicken and QuickBooks kinds (QFX, QBO, OFX), which are one format. Each
// bank names its columns its own way, so a table is read by what its columns
// are called. Pure; amounts are cents, negative out.

import { cellsIn } from '../table-file'
import { sourceOf, type SourceId } from '../sources'
import type { Account, Holding, HoldingsInfo, ReadStatement, StatementInfo, Txn } from '../types'
import type { Trade } from '../trades'
import type { MoneyState } from '../money-state'
import { usNameIn } from './payees'
import { US_SOURCES } from './sources'

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const two = (n: number | string) => String(n).padStart(2, '0')

/** "11/03/2026", "11/3/26", "2026-11-03", "Nov 3, 2026", "20261103120000" → an ISO day. */
export function usDate(text: string): string | null {
  const t = text.trim()
  const slash = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})(?!\d)/)
  const iso = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/)
  const named = t.match(/^([A-Za-z]{3})[a-z]*\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?,?[\s-]+(\d{4})/)
  const [y, m, d] = slash ? [Number(slash[3]), Number(slash[1]), Number(slash[2])] : iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : named ? [Number(named[3]), MONTHS.indexOf(named[1].toLowerCase()) + 1, Number(named[2])] : [0, 0, 0]
  const year = slash && y < 100 ? 2000 + y : y
  if (m < 1 || m > 12 || d < 1 || d > 31 || year < 1980 || year > 2100) return null
  const day = `${year}-${two(m)}-${two(d)}`
  return new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day ? day : null
}

/** "$1,234.50", "(12.00)", "-12", "+4.5", "--" → cents. */
export function cents(text: string | undefined): number | null {
  const t = (text ?? '').replace(/[\s$,"]/g, '').replace(/−/g, '-')
  const m = t.match(/^(\()?([-+])?(\d*\.?\d+|\d+\.)\)?$/)
  if (!m) return null
  return (m[1] || m[2] === '-' ? -1 : 1) * Math.round(Number(m[3]) * 100)
}
const plain = (text: string | undefined): number | null => {
  const t = (text ?? '').replace(/[\s$,"]/g, '')
  return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null
}

function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

interface Raw {
  date: string
  text: string
  amount: number
  balance: number | null
}

/** Rows into a statement. Files overlap, so a row is known by its day, its amount and which of that day's equal ones it is. */
function statement(account: Account, rows: Raw[], by: 'c' | 'o', period?: [string, string], adds = true): ReadStatement {
  const count = new Map<string, number>()
  const txns = [...rows]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r): Txn => {
      const key = `${account.id}|${r.date}|${r.amount}`
      const n = count.get(key) ?? 0
      count.set(key, n + 1)
      return { id: `${by}${hash(key)}${n || ''}`, account: account.id, date: r.date, text: r.text, amount: r.amount, balance: r.balance }
    })
  const [first, last] = [txns[0].date, txns.at(-1)!.date]
  const [from, to] = period && period[0] <= first && period[1] >= last ? period : [first, last]
  const info: StatementInfo = { id: hash(`${account.id}|${from}|${to}`), account: account.id, from, to, rows: txns.length, adds }
  return { kind: 'account', account, info, txns }
}

const accountOf = (source: SourceId, last4: string, card: boolean): Account => ({ id: `${source}${card ? '-card' : ''}-${last4}`, source, last4, ...(card ? { card: true } : {}) })

// ---------------------------------------------------------------------------
// Quicken and QuickBooks files
// ---------------------------------------------------------------------------

const tag = (block: string, name: string): string => (block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i'))?.[1] ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&apos;|&#39;/g, "'").replace(/&quot;/g, '"').trim()

/** Null when it is not such a file. */
export function readOfx(text: string, name = ''): ReadStatement[] | null {
  if (!/<OFX>/i.test(text)) return null
  const fid = tag(text, 'FID')
  const org = tag(text, 'ORG')
  const source = (US_SOURCES.find((s) => s.fid?.includes(fid)) ?? US_SOURCES.find((s) => s.named.test(org)) ?? US_SOURCES.find((s) => s.named.test(name)))?.id ?? 'other'
  const out: ReadStatement[] = []
  for (const m of text.matchAll(/<(CC)?STMTRS>([\s\S]*?)<\/(?:CC)?STMTRS>/gi)) {
    const [, cc, body] = m
    const list = body.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0])
    const rows = list.flatMap((b): Raw[] => {
      const date = usDate(tag(b, 'DTPOSTED'))
      const amount = cents(tag(b, 'TRNAMT'))
      if (!date || !amount) return []
      const [who, memo] = [tag(b, 'NAME'), tag(b, 'MEMO')]
      const check = tag(b, 'CHECKNUM')
      // Names are cut at 32 letters; the memo often starts with the whole one.
      const said = memo && memo.toLowerCase().startsWith(who.toLowerCase()) ? memo : [who, memo].filter((t, i, all) => t && all.indexOf(t) === i).join(' ')
      return [{ date, text: said || (check ? `CHECK ${Number(check)}` : tag(b, 'TRNTYPE')), amount, balance: null }]
    })
    if (!rows.length) continue
    const account = accountOf(source, tag(body, 'ACCTID').replace(/\W/g, '').slice(-4) || '0000', Boolean(cc))
    const ledger = body.match(/<LEDGERBAL>([\s\S]*?)(?:<\/LEDGERBAL>|<AVAILBAL>|$)/i)?.[1] ?? ''
    const [balance, on] = [cents(tag(ledger, 'BALAMT')), usDate(tag(ledger, 'DTASOF'))]
    // The balance is the file's own, for the day it was made: it stands beside the last payment.
    const latest = rows.map((r) => r.date).sort().at(-1)!
    if (balance !== null && (!on || on >= latest)) rows.filter((r) => r.date === latest).at(-1)!.balance = balance
    const [from, to] = [usDate(tag(body, 'DTSTART')), usDate(tag(body, 'DTEND'))]
    // Some banks end the period in the future; nothing is known past the day the file was made.
    const end = to && on && to > on ? on : to
    out.push(statement(account, rows, 'o', from && end ? [from, end] : undefined))
  }
  return out.length ? out : [{ kind: 'unknown' }]
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

const tidy = (c: string): string => c.replace(/^="?|"$/g, '').replace(/\s+/g, ' ').trim()
export function tableOf(text: string): string[][] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  const mark = lines.filter((l) => l.includes('\t')).length > lines.length / 2 ? '\t' : ','
  return lines.map((l) => cellsIn(l, mark).map(tidy))
}

/** The bank, from how the columns are named; each of these heads belongs to one bank. */
const HEADS: [RegExp, SourceId, boolean][] = [
  [/^details,posting date,description,amount,type,balance/, 'chase', false],
  [/^(card,)?transaction date,post date,description,category,type,amount,memo/, 'chase', true],
  [/^date,description,amount,running bal/, 'bofa', false],
  [/^posted date,reference number,payee,address,amount/, 'bofa', true],
  [/^transaction date,posted date,card no\.?,description,category,debit,credit/, 'capone', true],
  [/^account number,transaction (description|date).*transaction type,transaction amount.*balance/, 'capone', false],
  [/^trans\.? date,post date,description,amount,category/, 'discover', true],
  [/^transaction date,clearing date,description,merchant,category,type,amount/, 'apple', true],
  [/^date,description,card member,account #,amount/, 'amex', true],
  [/^status,date,description,debit,credit/, 'citi', true],
  [/^date,time,amount,type,description/, 'ally', false],
  [/^date,description,original description,category,amount,status/, 'usaa', false],
]

const THANKS = /payment.*thank you|thank you.*payment|auto ?pay|online payment|mobile payment|electronic payment|payment received|^payment/i

/** A bank's or a card's list of payments. Null when it is not one. */
export function readUsTable(text: string, name = ''): ReadStatement[] | null {
  const table = tableOf(text)
  let at = table.findIndex((r) => r.length >= 3 && r.some((c) => /\bdate\b/i.test(c)) && r.some((c) => /amount|debit|credit|withdrawal|deposit/i.test(c)))
  const isBare = (r: string[]) => r.length === 5 && usDate(r[0]) !== null && cents(r[1]) !== null && /^\*?$/.test(r[2])
  // Wells Fargo's has no names over its columns: date, amount, a star, a check number, what it was.
  const bare = at < 0 && table.length > 0 && table.every(isBare)
  if (at < 0 && !bare) return null
  const head = bare ? ['date', 'amount', '', 'check number', 'description'] : table[at].map((c) => c.toLowerCase())
  if (bare) at = -1
  const find = (...names: RegExp[]) => names.map((n) => head.findIndex((c) => n.test(c))).find((i) => i >= 0) ?? -1
  const col = {
    date: find(/^(transaction|trans\.?) date$/, /^date$/, /transaction date/, /^(posted|posting|post) date$/, /\bdate\b/),
    text: find(/^description$/, /transaction description/, /^(payee|name|merchant)$/, /description|payee|memo|details|^transaction$/),
    amount: find(/^(transaction )?amount( \(usd\))?$/, /amount/),
    debit: find(/^(debit|withdrawals?|money out)( amount)?$/, /debit|withdrawal/),
    credit: find(/^(credit|deposits?|money in)( amount)?$/, /credit|deposit/),
    balance: find(/^(running )?bal(ance|\.)?$/, /balance|running bal/),
    way: find(/^(transaction )?type$/, /^transaction$/, /^details$/),
    status: find(/^status$/),
    card: find(/^card( no\.?| number)?$/, /^account (#|number)$/),
    address: find(/^address$/),
  }
  if (col.date < 0 || col.text < 0 || (col.amount < 0 && col.debit < 0 && col.credit < 0)) return null
  const known = bare ? (['', 'wells', false] as const) : HEADS.find(([h]) => h.test(head.join(',')))
  const source: SourceId = known?.[1] ?? US_SOURCES.find((s) => s.named.test(name) || table.slice(0, Math.max(0, at)).some((r) => s.named.test(r.join(' '))))?.id ?? 'other'

  const rows: (Raw & { last4: string })[] = []
  let signed = col.amount >= 0
  for (const r of table.slice(at + 1)) {
    const date = usDate(r[col.date] ?? '')
    if (!date || (col.status >= 0 && /pending/i.test(r[col.status] ?? ''))) continue
    const way = col.way >= 0 ? (r[col.way] ?? '') : ''
    let amount = col.amount >= 0 ? cents(r[col.amount]) : null
    if (col.amount < 0) {
      const [out, came] = [cents(r[col.debit]), cents(r[col.credit])]
      amount = out ? -Math.abs(out) : came ? Math.abs(came) : null
    } else if (amount !== null && amount > 0 && /^(debit|withdrawal)$/i.test(way)) {
      // Written without a sign, with the direction in a column of its own.
      amount = -amount
      signed = false
    }
    if (!amount) continue
    const place = col.address >= 0 ? (r[col.address] ?? '') : ''
    const said = (r[col.text] || way || '').trim()
    rows.push({ date, text: place && !said.toUpperCase().includes(place.trim().toUpperCase()) ? `${said} ${place.trim()}` : said, amount, balance: col.balance >= 0 ? cents(r[col.balance]) : null, last4: (r[col.card] ?? '').replace(/\D/g, '').slice(-4) })
  }
  if (!rows.length) return known ? [{ kind: 'unknown' }] : null

  const thanks = rows.filter((r) => THANKS.test(r.text))
  const card = known ? known[2] || (source === 'usaa' && thanks.length > 0) : col.balance < 0 && (/credit ?card|visa|mastercard|amex/i.test(name) || ['amex', 'discover', 'apple'].includes(source) || (thanks.length > 0 && rows.filter((r) => Math.sign(r.amount) !== Math.sign(thanks[0].amount)).length > rows.length / 2))
  // Some cards write what was bought as above zero. The payment of the bill says which way round it is; without one, most rows of a card are purchases.
  if (card && signed) {
    const flipped = thanks.length ? thanks.filter((r) => r.amount < 0).length > thanks.length / 2 : rows.filter((r) => r.amount > 0).length > rows.length / 2
    if (flipped) for (const r of rows) r.amount = -r.amount
  }
  const fromName = name.replace(/\.[a-z]+$/i, '').match(/(?:^|\D)(\d{4})(?=\D|$)/g)?.map((d) => d.replace(/\D/g, '')).find((d) => !/^(19|20)\d\d$/.test(d)) ?? ''
  // One file can hold several cards of one account. They are paid together, so they stay together.
  const numbers = [...new Set(rows.map((r) => r.last4).filter((d) => d.length === 4))]
  const account = accountOf(source, (numbers.length === 1 || (numbers.length && !fromName) ? numbers[0] : fromName) || '0000', card)

  // Newest first in most banks' files, so each balance is checked both ways round.
  const good = (list: Raw[]) => list.slice(1).filter((r, i) => r.balance !== null && list[i].balance !== null && r.balance - list[i].balance! === r.amount).length
  const back = [...rows].reverse()
  const [ahead, behind] = [good(rows), good(back)]
  const ordered = behind > ahead || (behind === ahead && rows[0].date > rows.at(-1)!.date) ? back : rows
  const adds = col.balance < 0 || Math.max(ahead, behind) >= rows.length - 1
  return [statement(account, ordered, 'c', undefined, adds)]
}

// ---------------------------------------------------------------------------
// Brokers
// ---------------------------------------------------------------------------

const SHELTERED = /\b(ira|roth|401\(?k\)?|403\(?b\)?|457|hsa|529|rollover|sep|pension|retirement)\b/i
/** Kept apart from the same fund in a taxed account, because selling it there brings no tax. */
const SUFFIX = '@IRA'
export const isSheltered = (key: string): boolean => key.endsWith(SUFFIX)
/** "FXAIX", without what this page adds to it. */
export const tickerOf = (key: string): string => key.replace(SUFFIX, '')

const CASH = /money market|cash (& cash|and cash|sweep|investments)|\bcash\b|\bsweep\b|^(SPAXX|FDRXX|FZFXX|FDLXX|FCASH|SWVXX|SNVXX|VMFXX|VMRXX|CORE)\b/i
const ETF_HOUSE = /\b(etf|etn|ishares|spdr|invesco|proshares|wisdomtree|global x|ark )\b/i

/** What a row is, from the broker's own word for it, then its name and its code. */
export function usKind(symbol: string, name: string, type = ''): Holding['kind'] {
  if (/bond|fixed income|treasury|\bcds?\b/i.test(type) || /\b(treas(ury)?|t-?bill|muni|note|bond) (bill|note|bond|due)|\bdue \d|\d\.\d+% \d\d\/\d\d|^cert(ificate)? (of )?dep|\bcd fdic/i.test(name) || /^\d{3}[A-Z0-9]{6}$/.test(symbol)) return 'bond'
  if (/mutual|etf|fund|closed end/i.test(type) || /\bfund\b|\bindex\b|\btrust (units|fund)\b|\badmiral\b|\binvestor cl|institutional|target (date|retirement)|freedom 20/i.test(name) || ETF_HOUSE.test(name) || /^[A-Z]{4}X$/.test(symbol)) return 'fund'
  if (/equity|stock|common/i.test(type) || /^[A-Z]{1,5}([./][A-Z])?$/.test(symbol)) return 'share'
  return 'other'
}

const niceName = (name: string, symbol: string): string => usNameIn(name.replace(/\b(com|common stock|cl(ass)? [a-c]|new|isin.*|sedol.*|etf shares)\b.*$/i, ' ').replace(/\b(inc|corp(oration)?|co|plc|ltd)\b\.?/gi, ' ')).slice(0, 60) || symbol

const AS_OF = /as of\s*:?\s*(?:\d{1,2}:\d{2}[^,]*,\s*)?([A-Za-z]{3}[a-z]*\.?[ -]\d{1,2},?[ -]\d{4}|\d{4}[/-]\d{2}[/-]\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i

/** What is held, from a broker's positions file. Null when it is not one. `today`: for a file that does not say its day. */
export function readPositions(text: string, name: string, today: string): ReadStatement[] | null {
  const table = tableOf(text)
  const at = table.findIndex((r) => r.some((c) => /^(symbol|ticker)/i.test(c)) && r.some((c) => /^(quantity|qty|shares)/i.test(c)) && r.some((c) => /value/i.test(c)))
  if (at < 0) return null
  const head = table[at].map((c) => c.toLowerCase())
  const find = (...names: RegExp[]) => names.map((n) => head.findIndex((c) => n.test(c))).find((i) => i >= 0) ?? -1
  const col = {
    symbol: find(/^(symbol|ticker)/),
    name: find(/^(description|investment name|name|security)/),
    units: find(/^(quantity|qty|shares)/),
    value: find(/^(current value|total value|mkt val|market value|value)/, /value(?!.*(change|gain|chng))/),
    cost: find(/^cost basis( total| ?\/ ?total)?$/, /^(total cost|cost basis)/),
    account: find(/^account name/, /^account number/, /^account/),
    type: find(/^(security type|asset type|type)/),
  }
  if (col.name < 0) col.name = col.symbol
  const whole = table.map((r) => r.join(' '))
  const source: SourceId = head.join(',').startsWith('account number,investment name,symbol,shares') ? 'vanguard' : head.includes('current value') && head.includes('last price') ? 'fidelity' : head.some((c) => /^mkt val/.test(c)) || /^positions for account/i.test(whole[0]) ? 'schwab' : (US_SOURCES.find((s) => s.kind === 'holdings' && (s.named.test(name) || whole.some((l) => s.named.test(l))))?.id ?? 'other')
  // Fidelity says the day at the foot, "Date downloaded Jan-02-2027"; Schwab at the top.
  const said = whole.join('\n').match(AS_OF)?.[1] ?? whole.join('\n').match(/date downloaded\s+([A-Za-z]{3}-\d{1,2}-\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i)?.[1] ?? name.match(/([A-Z][a-z]{2}-\d{1,2}-\d{4}|\d{4}-\d{2}-\d{2})/)?.[1]
  const day = said ? usDate(said.replace(/\//g, (c) => (/^\d{4}/.test(said) ? '-' : c))) : null
  const titled = whole.slice(0, at).join(' ')
  const items = new Map<string, Holding>()
  for (const r of table.slice(at + 1)) {
    // A second table in the same file (Vanguard's list of trades) starts with its own head.
    if (r.some((c) => /^(trade date|settlement date)$/i.test(c))) break
    const symbol = (r[col.symbol] ?? '').replace(/\*+$/, '').toUpperCase().trim()
    const full = r[col.name] ?? ''
    const value = cents(r[col.value])
    if (value === null || value <= 0 || /total/i.test(symbol) || /^(account )?total/i.test(r[0] ?? '') || (!symbol && !full) || /pending activity/i.test(`${symbol} ${full}`)) continue
    const cash = CASH.test(symbol) || CASH.test(full)
    const units = plain(r[col.units]) || value / 100
    const safe = SHELTERED.test(col.account >= 0 ? (r[col.account] ?? '') : titled)
    const key = `${cash ? 'CASH' : symbol || full.toUpperCase().slice(0, 24)}${safe ? SUFFIX : ''}`
    const cost = col.cost >= 0 && !cash ? cents(r[col.cost]) : null
    const before = items.get(key)
    const bothCost = before ? (before.cost !== undefined && cost !== null ? before.cost + cost : undefined) : (cost ?? undefined)
    const item: Holding = { isin: key, name: `${cash ? 'Cash and money market' : niceName(full, symbol)}${safe ? ' (retirement)' : ''}`, kind: cash ? 'fund' : usKind(symbol, full, col.type >= 0 ? r[col.type] : ''), units: (before?.units ?? 0) + (cash ? value / 100 : units), value: (before?.value ?? 0) + value }
    if (bothCost !== undefined) item.cost = bothCost
    items.set(key, item)
  }
  if (!items.size) return [{ kind: 'unknown' }]
  // Schwab gives one file an account, so the account is part of whose list it is; the others put all of them in one file.
  const place = source === 'schwab' ? (titled.match(/(?:\.{2,}|x{2,}|-|#|\s)(\d{3,4})\b(?!-\d)/i)?.[1] ?? '') : ''
  const list = [...items.values()].sort((a, b) => b.value - a.value)
  const holdings: HoldingsInfo = { source, asOf: day ?? today, items: list, printed: null, ...(place ? { place } : {}) }
  return [{ kind: 'holdings', holdings }]
}

/** Purchases and sales, from a broker's history file. Null when it is not one. */
export function readUsTrades(text: string): Trade[] | null {
  const table = tableOf(text)
  const at = table.findIndex((r) => r.some((c) => /^(symbol|ticker|instrument)/i.test(c)) && r.some((c) => /^(quantity|qty|shares)/i.test(c)) && r.some((c) => /date/i.test(c)) && r.some((c) => /action|transaction type|^type$|trans code/i.test(c)))
  if (at < 0) return null
  const head = table[at].map((c) => c.toLowerCase())
  const find = (...names: RegExp[]) => names.map((n) => head.findIndex((c) => n.test(c))).find((i) => i >= 0) ?? -1
  const col = { symbol: find(/^(symbol|ticker|instrument)/), units: find(/^(quantity|qty|shares)/), date: find(/^(run|trade|activity) date/, /^date/, /date/), way: find(/^action/, /^transaction type/, /^trans code/, /^type$/), amount: find(/^(net )?amount/, /^principal/), price: find(/price/), account: find(/^account name/, /^account/) }
  const titled = table.slice(0, at).map((r) => r.join(' ')).join(' ')
  const count = new Map<string, number>()
  return table.slice(at + 1).flatMap((r): Trade[] => {
    const symbol = (r[col.symbol] ?? '').toUpperCase().trim()
    const date = usDate(r[col.date] ?? '')
    const way = (r[col.way] ?? '').toLowerCase()
    const units = Math.abs(plain(r[col.units]) ?? 0)
    const sell = /sold|sell|redemption/.test(way)
    const buy = /bought|\bbuy\b|reinvest|purchase/.test(way) || way === 'buy'
    if (!symbol || !date || !units || (!sell && !buy) || CASH.test(symbol)) return []
    const paid = Math.abs((col.amount >= 0 ? cents(r[col.amount]) : null) ?? Math.round(units * (plain(r[col.price]) ?? 0) * 100))
    if (!paid) return []
    const key = `${symbol}${SHELTERED.test(col.account >= 0 ? (r[col.account] ?? '') : titled) ? SUFFIX : ''}`
    const base = `${key} ${date} ${sell ? 's' : 'b'} ${units} ${paid}`
    const n = (count.get(base) ?? 0) + 1
    count.set(base, n)
    return [{ id: `${base} ${n}`, isin: key, date, units: sell ? -units : units, amount: sell ? -paid : paid, from: 'broker' }]
  })
}

// ---------------------------------------------------------------------------
// Joining what is already here
// ---------------------------------------------------------------------------

export type UsFile = { kind: 'read'; found: ReadStatement[] } | { kind: 'trades'; trades: Trade[] } | { kind: 'unknown' }

/** Any file a bank, a card or a broker gives. */
export function readUsFile(text: string, name: string, today: string): UsFile {
  const read = readOfx(text, name) ?? readPositions(text, name, today)
  if (read) return read.some((r) => r.kind !== 'unknown') ? { kind: 'read', found: read } : { kind: 'unknown' }
  const trades = readUsTrades(text)
  if (trades) return { kind: 'trades', trades }
  const table = readUsTable(text, name)
  return table && table.some((r) => r.kind !== 'unknown') ? { kind: 'read', found: table } : { kind: 'unknown' }
}

const DAY_MS = 86_400_000
/**
 * Fits what a file says to what is here. A CSV often leaves the account's
 * number out, so it joins the one account of that bank it can belong to. And a
 * payment already here from the other kind of file is not added again: the two
 * may put it a few days apart.
 */
export function fitRead(state: MoneyState, found: ReadStatement[]): ReadStatement[] {
  return found.flatMap((f): ReadStatement[] => {
    if (f.kind !== 'account') return [f]
    const same = state.accounts.filter((a) => a.source === f.account.source && Boolean(a.card) === Boolean(f.account.card))
    const other = same.length === 1 && same[0].id !== f.account.id && (same[0].last4 === '0000' || f.account.last4 === '0000') ? same[0] : null
    const account: Account = other ?? f.account
    const used = new Set<string>()
    const here = state.txns.filter((t) => t.account === account.id)
    const known = new Set(here.map((t) => t.id))
    const again = other ? statement(account, f.txns, f.txns[0].id.startsWith('o') ? 'o' : 'c', [f.info.from, f.info.to], f.info.adds) : f
    if (again.kind !== 'account') return [again]
    const txns = again.txns.filter((t) => {
      if (known.has(t.id)) return true
      const twin = here.find((h) => h.id[0] !== t.id[0] && h.amount === t.amount && !used.has(h.id) && Math.abs(Date.parse(h.date) - Date.parse(t.date)) <= 4 * DAY_MS)
      if (twin) used.add(twin.id)
      return !twin
    })
    return [{ ...again, info: again.info, txns }]
  })
}

/** What the page calls an account: "Chase ending 1234", "Amex card". */
export const accountName = (a: Account): string => `${sourceOf(a.source).name}${a.card && !/card/i.test(sourceOf(a.source).name) ? ' card' : ''}${a.last4 && a.last4 !== '0000' ? ` ending ${a.last4}` : ''}`

