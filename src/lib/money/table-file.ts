// The table a bank's site or app gives as a CSV or text file. It is laid out as
// the lines of a page, so the one statement reader (statement.ts) reads it too,
// with the same check of every row against the balance beside it. Pure.

import type { Line, Word } from './lines'
import type { SourceId } from './sources'
import { readBankStatement } from './statement'
import type { ReadStatement } from './types'

const STEP = 400
const ROW = 14

/** Which mark parts the cells: the one most lines agree on. */
function markOf(lines: string[]): string {
  const best = [',', '\t', ';', '|'].map((mark) => ({ mark, n: lines.filter((l) => l.split(mark).length >= 4).length })).sort((a, b) => b.n - a.n)[0]
  return best.mark
}

export function cellsIn(line: string, mark: string): string[] {
  const out: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"' && quoted && line[i + 1] === '"') { cell += '"'; i++ }
    else if (c === '"') quoted = !quoted
    else if (c === mark && !quoted) { out.push(cell.trim()); cell = '' }
    else cell += c
  }
  return [...out, cell.trim()]
}

/** Files write "450", "2026-11-03" and ="0123"; the reader knows "450.00" and "03/11/2026". */
function plain(cell: string): string {
  const t = cell.replace(/^="?|"$/g, '').replace(/\s+/g, ' ').trim()
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/)
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`
  // The time after a date would read as part of the narration.
  const timed = t.match(/^(\d{1,2}[/-](?:\d{1,2}|[A-Za-z]{3})[/-]\d{2,4}) \d{1,2}:\d{2}(?::\d{2})?(?: ?[AP]M)?$/i)
  return timed ? timed[1] : t
}

const MONEY_HEAD = /debit|credit|withdraw|deposit|amount|\bamt\b|balance|\bdr\b|\bcr\b/i

export function readTable(text: string, known: SourceId | null): ReadStatement[] {
  const raw = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  const mark = markOf(raw)
  const table = raw.map((l) => cellsIn(l, mark).map(plain))
  const head = table.findIndex((r) => r.some((c) => /\b(date|dt)\b/i.test(c)) && r.filter((c) => MONEY_HEAD.test(c)).length >= 1 && r.length >= 3)
  if (head < 0) return [{ kind: 'unknown' }]
  const money = new Set(table[head].flatMap((c, i) => (MONEY_HEAD.test(c) && !/dr ?\/ ?cr|cr ?\/ ?dr|type/i.test(c) ? [i] : [])))
  const lines: Line[] = table.map((r, n) => {
    const words = r.flatMap((cell, i): Word[] => {
      const t = n > head && money.has(i) && /^[-+]?[\d,]+$/.test(cell) ? `${cell}.00` : n > head && money.has(i) && /^[-+]?[\d,]+\.\d{3,}$/.test(cell) ? Number(cell.replace(/,/g, '')).toFixed(2) : cell
      if (!t) return []
      const parts = t.split(' ')
      // Every cell keeps to its own column, however long it is.
      const wide = Math.min(STEP - 60, t.length * 6) / t.length
      let x = i * STEP
      return parts.map((p) => {
        const w = { t: p, x0: x, x1: x + p.length * wide }
        x = w.x1 + wide
        return w
      })
    })
    return { page: 0, y: (table.length - n) * ROW, h: 10, words }
  })
  return readBankStatement(lines.filter((l) => l.words.length), known)
}
