// A PDF page as lines of words with positions, which is all a statement's
// table is once the drawing is taken away. Pure.

/** One run of text as the PDF draws it: baseline y grows upwards. */
export interface TextRun {
  text: string
  x: number
  y: number
  width: number
  height: number
}

export interface Word {
  t: string
  x0: number
  x1: number
}

export interface Line {
  page: number
  y: number
  h: number
  words: Word[]
}

/** Splits a run into words, sharing its width out by letters. */
function wordsOf(run: TextRun): Word[] {
  const per = run.text.length ? run.width / run.text.length : 0
  return [...run.text.matchAll(/\S+/g)].map((m) => ({ t: m[0], x0: run.x + m.index * per, x1: run.x + (m.index + m[0].length) * per }))
}

/** Runs on one page → its lines, top first; words left to right. Words drawn letter by letter are joined up. */
export function toLines(runs: TextRun[], page: number): Line[] {
  const lines: (Line & { runs: TextRun[] })[] = []
  for (const run of [...runs].filter((r) => r.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.findLast((l) => Math.abs(l.y - run.y) <= Math.max(1.5, 0.35 * Math.min(l.h, run.height)))
    if (line) line.runs.push(run)
    else lines.push({ page, y: run.y, h: run.height, words: [], runs: [run] })
  }
  return lines.map(({ runs: rs, ...line }) => {
    const words: Word[] = []
    let end: TextRun | null = null
    for (const run of rs.sort((a, b) => a.x - b.x)) {
      const next = wordsOf(run)
      const last = words.at(-1)
      const touching = end && last && next.length && !/\s$/.test(end.text) && !/^\s/.test(run.text) && run.x - (end.x + end.width) < 0.12 * line.h
      if (touching && run.x >= last.x0) {
        const first = next.shift()!
        last.t += first.t
        last.x1 = first.x1
      }
      words.push(...next)
      end = run
    }
    return { ...line, words }
  })
}

export const lineText = (l: Line): string => l.words.map((w) => w.t).join(' ')

export interface Cell {
  text: string
  x0: number
  x1: number
}

/** Words that sit together, as cells: a gap wider than a space starts a new one. */
export function cellsOf(line: Line, gap = 0.75): Cell[] {
  const cells: Cell[] = []
  for (const w of line.words) {
    const last = cells.at(-1)
    if (last && w.x0 - last.x1 <= gap * line.h) {
      last.text += ` ${w.t}`
      last.x1 = w.x1
    } else cells.push({ text: w.t, x0: w.x0, x1: w.x1 })
  }
  return cells
}
