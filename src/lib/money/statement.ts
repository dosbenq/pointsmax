// Reads a bank statement's table from its lines, for any bank: find the row of
// column names, sort what is under it into those columns, and check every row
// against the balance printed beside it. The balance decides the sign of an
// amount, so a column read wrongly corrects itself or is reported.

import { cellsOf, lineText, type Line, type Word } from './lines'
import { addDays, datesIn, parseDate } from './dates'
import { sourceOfText, type SourceId } from './sources'
import type { ReadStatement, Txn } from './types'

type ColumnKind = 'date' | 'value-date' | 'text' | 'ref' | 'debit' | 'credit' | 'amount' | 'type' | 'balance' | 'skip'

interface Column {
  kind: ColumnKind
  x0: number
  x1: number
}

const HEAD_WORD = /^(s\.?|sr\.?|sl\.?|no\.?|#|date|dt\.?|txn\.?|tran\.?|trans\.?|transaction|transactions|value|val|post|posting|posted|time|narration|particulars|description|details|remarks|chq\.?|cheque|chq\.?\/ref\.?no\.?|ref\.?|ref\.?no\.?|ref\.?\/chq\.?no\.?|reference|instrument|id|number|withdrawal|withdrawals|deposit|deposits|debit|debits|credit|credits|paid|in|out|amount|amt\.?|balance|bal\.?|closing|running|available|inr|rs\.?|₹|dr|cr|dr\/cr|cr\/dr|type|branch|code|init\.?|br\.?|mode|and|of|the|&|\/|-|\(.*\)?|.*\))$/i

const NUMERIC: ColumnKind[] = ['debit', 'credit', 'amount', 'balance']

function kindOf(name: string): ColumnKind {
  const n = name.toLowerCase().replace(/[^a-z/ ]/g, ' ').replace(/\s+/g, ' ').trim()
  if (/balance|\bbal\b/.test(n)) return 'balance'
  if (/^(dr ?\/ ?cr|cr ?\/ ?dr|type|transaction type|debit ?\/ ?credit)$/.test(n)) return 'type'
  if (/withdraw|debit|paid out|^dr\b/.test(n)) return 'debit'
  if (/deposit|credit|paid in|^cr\b/.test(n)) return 'credit'
  if (/\bvalue\b|\bval\b/.test(n) && /\b(date|dt)\b/.test(n)) return 'value-date'
  if (/\b(date|dt)\b/.test(n)) return 'date'
  if (/narration|particular|description|details|remarks/.test(n)) return 'text'
  if (/chq|cheque|\bref|reference|instrument/.test(n)) return 'ref'
  if (/amount|\bamt\b/.test(n)) return 'amount'
  return 'skip'
}

const isHeadLine = (l: Line): boolean => l.words.length > 0 && l.words.filter((w) => HEAD_WORD.test(w.t)).length >= 0.8 * l.words.length

/** Tries to read a table head that starts at line i: names may be stacked over up to four lines. */
function readHead(lines: Line[], i: number): { next: number; columns: Column[] } | null {
  if (!isHeadLine(lines[i])) return null
  let end = i
  while (end + 1 < lines.length && end - i < 4 && lines[end + 1].page === lines[i].page && lines[i].y - lines[end + 1].y < 4.5 * lines[i].h && isHeadLine(lines[end + 1])) end++
  // Names stacked over each other belong to one column.
  const stacks: { text: string; x0: number; x1: number }[] = []
  for (const line of lines.slice(i, end + 1)) {
    for (const c of cellsOf(line)) {
      const over = stacks.find((s) => Math.min(s.x1, c.x1) - Math.max(s.x0, c.x0) > 0)
      if (over) {
        over.text += ` ${c.text}`
        over.x0 = Math.min(over.x0, c.x0)
        over.x1 = Math.max(over.x1, c.x1)
      } else stacks.push({ ...c })
    }
  }
  const columns = stacks.map((s) => ({ kind: kindOf(s.text), x0: s.x0, x1: s.x1 })).sort((a, b) => a.x0 - b.x0)
  const has = (k: ColumnKind) => columns.some((c) => c.kind === k)
  // Some banks head the date column "Value Date" only.
  if (!has('date')) {
    const v = columns.find((c) => c.kind === 'value-date')
    if (v) v.kind = 'date'
  }
  if (!has('date') || !(has('debit') || has('credit') || has('amount')) || columns.length < 3) return null
  return { next: end + 1, columns }
}

const AMOUNT = /^[-+]?(?:rs\.?|inr|₹)?[-+]?(\d[\d,]*\.\d{1,2})(?:\(?(cr|dr)\.?\)?)?$/i

/** "1,25,000.50" → 12500050 paise, with the sign or Cr/Dr that came with it. */
function readAmount(text: string): { paise: number; mark: 'cr' | 'dr' | null } | null {
  const m = text.match(AMOUNT)
  if (!m) return null
  const [whole, part] = m[1].replace(/,/g, '').split('.')
  return { paise: Number(whole) * 100 + Number(part.padEnd(2, '0')), mark: m[2] ? (m[2].toLowerCase() as 'cr' | 'dr') : text.startsWith('-') ? 'dr' : null }
}

function columnFor(w: Word, columns: Column[]): Column | null {
  let best: Column | null = null
  let bestDistance = Infinity
  const mid = (w.x0 + w.x1) / 2
  for (const c of columns) {
    if (!NUMERIC.includes(c.kind)) continue
    const inside = mid >= c.x0 && mid <= c.x1
    const d = inside ? 0 : Math.min(Math.abs(w.x1 - c.x1), Math.abs(w.x0 - c.x0), Math.abs(mid - (c.x0 + c.x1) / 2))
    if (d < bestDistance) [best, bestDistance] = [c, d]
  }
  return bestDistance <= 45 ? best : null
}

interface Row {
  date: string
  text: string[]
  /** Signed when the column or a mark says so. */
  amount: number | null
  signed: boolean
  balance: number | null
  y: number
  page: number
}

const STOPS = /^(opening balance|closing balance|statement summary|summary|grand total|total\b|page\b|page no|\*{2,}|-{3,}|end of statement|generated|this is a|this statement|computer generated|legends?\b|important|note\b|contents of this|state account branch|registered office|unless the constituent)/i
const OPENING = /(opening balance|brought forward|\bb\/f\b)/i

interface Table {
  above: string
  rows: Row[]
  opening: number | null
}

function readTables(lines: Line[]): Table[] {
  const tables: Table[] = []
  let table: Table | null = null
  let columns: Column[] = []
  let row: Row | null = null
  let above: string[] = []
  let waiting: { y: number; text: string }[] = []
  let centred = false

  const flush = () => {
    // Lines still waiting belong to the row they are nearest to.
    if (table && waiting.length && table.rows.length) {
      const last = table.rows.at(-1)!
      last.text.push(...waiting.map((w) => w.text))
    }
    waiting = []
  }

  for (let i = 0; i < lines.length; i++) {
    const head = readHead(lines, i)
    if (head) {
      const words = above.join('\n')
      // A head repeated on the next page carries on the same table, unless another account was named in between.
      const account = accountIn(words)
      const same: boolean = table !== null && (account === null || account === accountIn(table.above))
      flush()
      if (!same) {
        table = { above: words, rows: [], opening: null }
        tables.push(table)
        centred = false
      }
      columns = head.columns
      row = null
      above = []
      i = head.next - 1
      continue
    }
    const line = lines[i]
    const text = lineText(line)
    if (row && row.page !== line.page) {
      flush()
      row = null
    }
    if (!table) {
      above.push(text)
      continue
    }

    const dateColumn = columns.find((c) => c.kind === 'date')!
    const valueColumn = columns.find((c) => c.kind === 'value-date')
    const firstNumeric = Math.min(...columns.filter((c) => NUMERIC.includes(c.kind)).map((c) => c.x0))
    const lastColumn = Math.max(...columns.filter((c) => c.kind === 'balance' || NUMERIC.includes(c.kind)).map((c) => c.x1))
    const after = columns.filter((c) => c.x0 > dateColumn.x0 && c !== dateColumn).map((c) => c.x0)
    const dateEnd = Math.max(dateColumn.x1 + 4, Math.min(...after, Infinity) - 2)
    const inDate = line.words.filter((w) => w.x0 >= dateColumn.x0 - 14 && w.x0 < dateEnd)
    const year = table.rows.at(-1)?.date ? Number(table.rows.at(-1)!.date.slice(0, 4)) : datesIn(table.above).map((d) => Number(d.slice(0, 4))).at(-1)
    const date = parseDate(inDate.map((w) => w.t).join(' '), year)

    const money: { column: Column; paise: number; mark: 'cr' | 'dr' | null }[] = []
    const rest: Word[] = []
    const marks: ('cr' | 'dr')[] = []
    for (const w of line.words) {
      const amount = readAmount(w.t)
      const column = amount ? columnFor(w, columns) : null
      if (amount && column && w.x1 > firstNumeric - 30) {
        money.push({ column, ...amount })
        continue
      }
      const mark = w.t.match(/^\(?(cr|dr|c|d)\.?\)?$/i)
      if (mark && w.x0 > firstNumeric - 30) {
        const m = mark[1].toLowerCase().startsWith('c') ? 'cr' : 'dr'
        const last = money.at(-1)
        if (last && last.mark === null && w.x0 < last.column.x1 + 40 && !columns.some((c) => c.kind === 'type' && w.x0 >= c.x0 - 6 && w.x1 <= c.x1 + 6)) last.mark = m
        else marks.push(m)
        continue
      }
      if (w.x0 > lastColumn + 4) continue
      rest.push(w)
    }

    const words = rest.filter((w) => {
      if (date && inDate.includes(w)) return false
      if (valueColumn && w.x0 >= valueColumn.x0 - 10 && w.x1 <= valueColumn.x1 + 24 && /^[\d/.\-A-Za-z']{1,11}$/.test(w.t) && (parseDate(w.t) || /^\d{1,4}$|^[A-Za-z]{3}$/.test(w.t))) return false
      return w.t !== '-' && w.t !== '₹'
    })
    const said = words.map((w) => w.t).join(' ')

    const balance = money.find((m) => m.column.kind === 'balance')
    if (OPENING.test(text) && money.length) {
      const m = balance ?? money.at(-1)!
      if (!table.rows.length) table.opening = m.mark === 'dr' ? -m.paise : m.paise
      row = null
      continue
    }

    if (date && money.length) {
      const moved = money.filter((m) => m.column.kind !== 'balance' && m.paise !== 0)
      const main = moved[0]
      const kind = main?.column.kind
      const mark = main?.mark ?? (kind === 'amount' ? (marks[0] ?? null) : null)
      const sign = kind === 'debit' ? -1 : kind === 'credit' ? 1 : mark === 'dr' ? -1 : 1
      const next: Row = {
        date,
        text: said ? [said] : [],
        amount: main ? sign * main.paise : null,
        signed: kind === 'debit' || kind === 'credit' || mark !== null,
        balance: balance ? (balance.mark === 'dr' ? -balance.paise : balance.paise) : null,
        y: line.y,
        page: line.page,
      }
      if (waiting.length) {
        // Text above a row's own line: the bank centres long narrations. Each waiting line goes to the nearer row.
        const before = row
        if (!before) centred = true
        const mine: string[] = []
        for (const w of waiting) {
          if (before && before.y - w.y < w.y - line.y) before.text.push(w.text)
          else mine.push(w.text)
        }
        next.text.unshift(...mine)
        waiting = []
      }
      table.rows.push(next)
      row = next
      continue
    }

    if (STOPS.test(text)) {
      flush()
      row = null
      above.push(text)
      continue
    }
    // A year on its own line under "1 Nov", or a line that carries only a date.
    if (!said || /^\d{4}$/.test(said)) continue
    // The rest of a long narration sits under (or around) the narration column.
    const inTable = words[0].x0 >= dateEnd - 8 && words.at(-1)!.x1 <= firstNumeric + 60
    if (inTable && (row === null || centred)) {
      if (row === null && !table.rows.length) centred = true
      waiting.push({ y: line.y, text: said })
      if (!centred) waiting = []
    } else if (inTable && row) row.text.push(said)
    else {
      flush()
      row = null
      above.push(text)
    }
  }
  flush()
  return tables.filter((t) => t.rows.length > 0)
}

/** The last four digits of the account named in a text, when one is. */
function accountIn(text: string): string | null {
  const m = text.match(/(?:a\/?c|account)\s*(?:no|number|num|#)?\.?\s*[:\-]?\s*(?:no\.?\s*)?([\dXx*]{4,20}\d{3,})/i)
  return m ? m[1].slice(-4) : null
}

function periodIn(text: string): [string, string] | null {
  for (const part of text.split('\n')) {
    if (!/(from|period|between|statement|\bto\b)/i.test(part)) continue
    const dates = datesIn(part)
    if (dates.length >= 2 && dates[0] < dates[1] && dates[1] <= addDays(dates[0], 400)) return [dates[0], dates[1]]
  }
  return null
}

/** Checks rows against their balances, both ways round, and settles every sign. */
function settle(rows: Row[], opening: number | null): { rows: Row[]; adds: boolean } {
  const backwards = rows.length > 1 && rows[0].date > rows.at(-1)!.date
  const run = (list: Row[]): { rows: Row[]; good: number; total: number } => {
    let good = 0
    let total = 0
    let previous = opening
    const out = list.map((r) => {
      let amount = r.amount
      if (r.balance !== null && previous !== null) {
        const moved = r.balance - previous
        total++
        if (amount === null || Math.abs(amount) === Math.abs(moved)) {
          amount = moved
          good++
        }
      }
      previous = r.balance ?? (previous !== null && amount !== null ? previous + amount : null)
      return { ...r, amount }
    })
    return { rows: out, good, total }
  }
  const forward = run(rows)
  const best = backwards || forward.good < forward.total ? [forward, run([...rows].reverse())].reduce((a, b) => (b.good > a.good || (backwards && b.good >= a.good) ? b : a)) : forward
  return { rows: best.rows, adds: best.total > 0 && best.good === best.total }
}

function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

const CARD = /credit card statement|total amount due|minimum amount due|minimum payment due/i

/** Reads every account in one bank statement. */
export function readBankStatement(lines: Line[], known: SourceId | null): ReadStatement[] {
  const whole = lines.map(lineText).join('\n')
  if (CARD.test(whole.slice(0, 6000))) return [{ kind: 'card' }]
  const tables = readTables(lines)
  const out: ReadStatement[] = []
  let last4 = ''
  let above = ''
  for (const t of tables) {
    above = `${above}\n${t.above}`
    last4 = accountIn(t.above) ?? (last4 || (accountIn(whole) ?? '0000'))
    const source = known ?? sourceOfText(above)?.id ?? 'other'
    const { rows, adds } = settle(t.rows, t.opening)
    const account = { id: `${source}-${last4}`, source, last4 }
    const twice = new Map<string, number>()
    const txns: Txn[] = rows
      .filter((r): r is Row & { amount: number } => r.amount !== null && r.amount !== 0)
      .map((r) => {
        const text = r.text.join(' ').replace(/\s+/g, ' ').trim()
        const key = `${account.id}|${r.date}|${r.amount}|${r.balance ?? text}`
        const n = twice.get(key) ?? 0
        twice.set(key, n + 1)
        return { id: hash(n ? `${key}|${n}` : key), account: account.id, date: r.date, text, amount: r.amount, balance: r.balance }
      })
    if (!txns.length) continue
    const days = txns.map((x) => x.date).sort()
    const [from, to] = periodIn(t.above) ?? periodIn(whole.slice(0, 4000)) ?? [days[0], days.at(-1)!]
    out.push({
      kind: 'account',
      account,
      info: { id: hash(`${account.id}|${from}|${to}`), account: account.id, from: from < days[0] ? from : days[0], to: to > days.at(-1)! ? to : days.at(-1)!, rows: txns.length, adds },
      txns,
    })
  }
  return out.length ? out : [{ kind: 'unknown' }]
}
