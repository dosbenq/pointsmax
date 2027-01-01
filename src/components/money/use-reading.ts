'use client'

// Getting from a mailbox, or a handful of PDFs, to rows on the page: find,
// ask for the few details that open them, read, keep. The files, the details
// and the mailbox access live in this hook's memory only; what is saved is
// what money-state.ts lists.

import { useCallback, useEffect, useRef, useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import { inTurn, isDepository, MailError, type SignIn } from '@/lib/money/mail'
import { MAILBOXES, takeAnswer, type Answer, type MailboxId } from '@/lib/money/mailboxes'
import { candidates, fieldsNeeded, rulesTried, type Details, type FieldNeed } from '@/lib/money/passwords'
import { readPdf } from '@/lib/money/read'
import { readTable } from '@/lib/money/table-file'
import { sourceOf, sourceOfText, type SourceId } from '@/lib/money/sources'
import type { ReadStatement } from '@/lib/money/types'
import { readTradeFile } from '@/lib/money/trades'
import { addRead, addTrades, type MoneyState } from '@/lib/money/money-state'
import type { MoneyStore } from '@/lib/money/money-store'
import type { RegionId } from '@/lib/money/region'
import { todayHere } from '@/lib/money/dates'
import { fitRead, readUsFile } from '@/lib/money/us/files'

/** waiting: not opened yet. unclear: it opened, but it is not a statement we can read. card: a credit card statement, left for its own page. */
export type FileState = 'waiting' | 'read' | 'locked' | 'broken' | 'unclear' | 'card'

export interface StatementFile {
  id: string
  source: SourceId | null
  /** A chosen file's own name; null for one found in a mailbox. */
  name: string | null
  date: string | null
  hint: string | null
  state: FileState
  /** The password rules that were filled in and did not open it. */
  tried?: string[]
}

/** The files of one bank, or one chosen file whose bank is not known yet. */
export interface FileGroup {
  key: string
  source: SourceId | null
  title: string
  files: StatementFile[]
  hint: string | null
}

/** What went wrong, and with which mailbox. */
export interface Problem {
  why: Extract<SignIn, { ok: false }>['why'] | MailError['why'] | 'none'
  mail: MailboxId
}

export type Stage =
  | { at: 'idle'; problem: Problem | null }
  | { at: 'finding' }
  /** `tried`: at least one round of opening is over. */
  | { at: 'files'; tried: boolean; opening: { done: number; of: number } | null }

export interface Reading {
  stage: Stage
  groups: FileGroup[]
  needs: FieldNeed[]
  connect(mail: MailboxId): void
  choose(files: FileList | File[]): Promise<void>
  setSource(id: string, source: SourceId): void
  open(details: Details, typed: Record<string, string>): Promise<void>
  leave(): void
}

const groupKey = (f: StatementFile): string => f.source ?? f.id

export function groupFiles(files: StatementFile[]): FileGroup[] {
  const groups = new Map<string, FileGroup>()
  for (const f of files) {
    const key = groupKey(f)
    const g = groups.get(key) ?? { key, source: f.source, title: f.source ? sourceOf(f.source).name : (f.name ?? 'A PDF'), files: [], hint: null }
    groups.set(key, { ...g, files: [...g.files, f], hint: g.hint ?? f.hint })
  }
  return [...groups.values()]
}

/** Reads the files that are tables and not pages: a bank's CSV, or a broker's trades. Says what came of them. */
async function readTables(files: File[], store: MoneyStore): Promise<string> {
  const before = store.getState()
  let statements = 0
  let excel = false
  for (const f of files) {
    const text = await f.text().catch(() => '')
    // A real Excel file is packed. Some banks give plain text that ending, and that reads like any table.
    if (/^(PK|\u00d0|\ufffd)/.test(text) || text.includes('\u0000')) {
      excel = true
      continue
    }
    const trades = readTradeFile(text)
    if (trades) {
      if (trades.length) store.set((s) => addTrades(s, trades))
      continue
    }
    const found = readTable(text, sourceOfText(f.name)?.id ?? null).filter((r) => r.kind === 'account')
    statements += found.length
    if (found.length) store.set((s) => addRead(s, found))
  }
  const now = store.getState()
  const [rows, trades] = [now.txns.length - before.txns.length, now.trades.length - before.trades.length]
  if (rows) return `Added ${rows} ${rows === 1 ? 'payment' : 'payments'} from ${statements === 1 ? 'your statement' : `${statements} statements`}.`
  if (trades) return `Added ${trades} ${trades === 1 ? 'trade' : 'trades'}.`
  if (excel) return 'That is an Excel file. Open it, save it as CSV, and choose the CSV here.'
  return statements ? 'Those payments were already here.' : 'We could not find payments or trades in that file. Try the PDF, or a CSV with a date, a description and an amount.'
}

/** The same for the files America's banks, cards and brokers give. */
async function readUsFiles(files: File[], store: MoneyStore): Promise<string> {
  const before = store.getState()
  const day = todayHere()
  const not = { pdf: 0, excel: 0, unknown: 0 }
  for (const f of files) {
    const text = /\.pdf$/i.test(f.name) ? '%PDF' : await f.text().catch(() => '')
    if (text.startsWith('%PDF')) not.pdf++
    else if (/^(PK|\u00d0|\ufffd)/.test(text) || text.includes('\u0000')) not.excel++
    else {
      const file = readUsFile(text, f.name, day)
      if (file.kind === 'read') store.set((s) => addRead(s, fitRead(s, file.found)))
      else if (file.kind === 'trades') store.set((s) => addTrades(s, file.trades))
      else not.unknown++
    }
  }
  const now = store.getState()
  const many = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`
  const held = now.holdings.length > before.holdings.length || now.holdings.some((h, i) => h !== before.holdings[i])
  const added = [
    now.txns.length > before.txns.length ? many(now.txns.length - before.txns.length, 'payment') : '',
    now.trades.length > before.trades.length ? many(now.trades.length - before.trades.length, 'trade') : '',
    held ? 'what you hold' : '',
  ].filter(Boolean)
  const missed = not.pdf ? 'A PDF cannot be read here. Download the CSV or QFX from your bank’s site.'
    : not.excel ? 'An Excel file has to be saved as CSV first.'
    : not.unknown ? `We could not read ${not.unknown === 1 ? 'one file' : `${not.unknown} files`}. Try the CSV or QFX from your bank’s site.` : ''
  if (added.length) return `Added ${added.join(' and ')}.${missed ? ` ${missed}` : ''}`
  return missed || 'Those payments were already here.'
}

const isDone = (f: StatementFile): boolean => f.state === 'read' || f.state === 'card' || f.state === 'unclear' || f.state === 'broken'

// A sign-in answers once, on the way back to the page; the answer is taken once too.
let answer: Answer | null | undefined

export function useReading(store: MoneyStore, hydrated: boolean, region: RegionId): Reading {
  const [stage, setStage] = useState<Stage>({ at: 'idle', problem: null })
  const [files, setFiles] = useState<StatementFile[]>([])
  const tokens = useRef<Partial<Record<MailboxId, string>>>({})
  /** The mailbox the files on screen came from. */
  const from = useRef<MailboxId>('gmail')
  const bytes = useRef(new Map<string, () => Promise<Uint8Array>>())
  const latest = useRef<StatementFile[]>([])

  const put = useCallback((next: StatementFile[]) => {
    latest.current = next
    setFiles(next)
  }, [])
  const mark = useCallback((id: string, state: FileState) => put(latest.current.map((f) => (f.id === id ? { ...f, state } : f))), [put])

  const leave = useCallback(() => {
    put([])
    bytes.current.clear()
    setStage({ at: 'idle', problem: null })
  }, [put])

  const find = useCallback(async (mail: MailboxId) => {
    const box = MAILBOXES[mail]
    const token = tokens.current[mail]!
    from.current = mail
    setStage({ at: 'finding' })
    try {
      const before = store.getState()
      const all = await box.find(token, new Set())
      const depository = all.filter((f) => isDepository(f.source)).map((f) => f.id)
      // Past months were once kept as a total only: those statements get one more read.
      const again = new Set(before.reread ? depository : [])
      const seen = new Set(before.seen.filter((id) => !again.has(id)))
      const found = all.filter((f) => !seen.has(f.id))
      store.set((s) => ({ ...s, seen: s.seen.filter((id) => !again.has(id)), depository: [...s.depository.filter((id) => !box.owns(id)), ...depository], reread: mail === 'gmail' ? false : s.reread }))
      if (!found.length) {
        const had = before.statements.length > 0 || before.holdings.length > 0
        setStage({ at: 'idle', problem: had ? null : { why: 'none', mail } })
        if (had) showToast({ text: `No new statements in ${box.name} yet.` })
        return
      }
      for (const f of found) {
        // Fetched once, and ahead of time, so opening them takes a moment and not a minute.
        let got: Promise<Uint8Array> | null = null
        bytes.current.set(f.id, () => {
          got ??= box.fetch(token, f)
          got.catch(() => {
            got = null
          })
          return got
        })
      }
      put(found.map((f) => ({ id: f.id, source: f.source, name: null, date: f.date, hint: f.hint, state: 'waiting' })))
      setStage({ at: 'files', tried: false, opening: null })
      void inTurn(found, (f) => bytes.current.get(f.id)?.().catch(() => null) ?? Promise.resolve(null), 4)
    } catch (e) {
      const why = e instanceof MailError ? e.why : 'failed'
      if (why === 'expired') delete tokens.current[mail]
      setStage({ at: 'idle', problem: { why, mail } })
    }
  }, [put, store])

  useEffect(() => {
    // Only the Indian page sends anyone to sign in to a mailbox.
    if (!hydrated || region === 'us') return
    if (answer === undefined) answer = takeAnswer()
    const now = answer
    answer = null
    if (!now) return
    // After this render, so the page is up before the search starts.
    queueMicrotask(async () => {
      setStage({ at: 'finding' })
      const got = await now.result
      if (got.ok) {
        tokens.current[now.from] = got.token
        void find(now.from)
      } else setStage({ at: 'idle', problem: { why: got.why, mail: now.from } })
    })
  }, [hydrated, find, region])

  const connect = useCallback((mail: MailboxId) => {
    if (tokens.current[mail]) void find(mail)
    else void MAILBOXES[mail].connect()
  }, [find])

  const open = useCallback(
    async (details: Details, typed: Record<string, string>) => {
      const todo = latest.current.filter((f) => !isDone(f))
      if (!todo.length) return
      setStage({ at: 'files', tried: false, opening: { done: 0, of: todo.length } })
      const found: ReadStatement[] = []
      const seen: string[] = []
      let done = 0
      let stopped: MailError['why'] | null = null
      await inTurn(
        todo,
        async (f) => {
          if (stopped) return
          try {
            const own = typed[groupKey(f)]?.trim()
            const passwords = [...(own ? [own] : []), ...(f.source ? candidates(f.source, details, f.hint) : [])]
            const result = await readPdf(await bytes.current.get(f.id)!(), f.source, passwords)
            if (!result.ok) {
              const tried = f.source ? rulesTried(f.source, details, f.hint) : []
              put(latest.current.map((x) => (x.id === f.id ? { ...x, state: result.why, tried } : x)))
            }
            else {
              const useful = result.found.filter((r) => r.kind === 'account' || r.kind === 'holdings')
              found.push(...useful)
              mark(f.id, useful.length ? 'read' : result.found.some((r) => r.kind === 'card') ? 'card' : 'unclear')
              // Only what was read counts as seen: a layout we learn later gets another go.
              if (f.name === null && (useful.length || result.found.some((r) => r.kind === 'card'))) seen.push(f.id)
            }
          } catch (e) {
            if (e instanceof MailError) stopped = e.why
            else mark(f.id, 'broken')
          }
          done++
          setStage({ at: 'files', tried: false, opening: { done, of: todo.length } })
        },
        3,
      )
      let kept = true
      if (found.length || seen.length) kept = store.set((s: MoneyState) => ({ ...addRead(s, found), seen: [...new Set([...s.seen, ...seen])] }))
      if (!kept) showToast({ text: 'This browser could not keep your money page, so it lasts until you close this tab.' })
      if (stopped) {
        const mail = from.current
        if (stopped === 'expired') delete tokens.current[mail]
        put([])
        bytes.current.clear()
        setStage({ at: 'idle', problem: { why: stopped, mail } })
        return
      }
      if (latest.current.every((f) => f.state === 'read' || f.state === 'card')) {
        const n = latest.current.filter((f) => f.state === 'read').length
        leave()
        if (n) showToast({ text: n === 1 ? 'Read 1 statement.' : `Read ${n} statements.` })
        else setStage({ at: 'idle', problem: { why: 'none', mail: from.current } })
        return
      }
      setStage({ at: 'files', tried: true, opening: null })
    },
    [leave, mark, put, store],
  )

  const choose = useCallback(
    async (chosen: FileList | File[]) => {
      if (region === 'us') {
        showToast({ text: await readUsFiles([...chosen], store) })
        return
      }
      const tables = [...chosen].filter((f) => /\.(csv|txt|tsv|xlsx?)$/i.test(f.name))
      if (tables.length) {
        showToast({ text: await readTables(tables, store) })
        if (tables.length === chosen.length) return
      }
      const list = [...chosen].filter((f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf')
      if (!list.length) {
        showToast({ text: 'Those are not statements. Choose the PDF your bank sent, or a CSV from its site.' })
        return
      }
      const added = list.map((f): StatementFile => {
        const id = `file:${f.name}:${f.size}`
        const data = f.arrayBuffer().then((b) => new Uint8Array(b))
        data.catch(() => {})
        bytes.current.set(id, () => data)
        return { id, source: sourceOfText(f.name)?.id ?? null, name: f.name, date: null, hint: null, state: 'waiting' }
      })
      put([...latest.current.filter((f) => !added.some((a) => a.id === f.id)), ...added])
      // Files that are not locked open straight away; the rest stay, and ask for what opens them.
      await open({}, {})
    },
    [open, put, region, store],
  )

  const setSource = useCallback((id: string, source: SourceId) => put(latest.current.map((f) => (f.id === id ? { ...f, source } : f))), [put])

  const locked = files.filter((f) => !isDone(f))
  return {
    stage,
    groups: groupFiles(files),
    needs: fieldsNeeded(locked.filter((f): f is StatementFile & { source: SourceId } => f.source !== null)),
    connect,
    choose,
    setSource,
    open,
    leave,
  }
}
