'use client'

// Getting from a mailbox, or a handful of PDFs, to rows on the page: find,
// ask for the few details that open them, read, keep. The files, the details
// and the Google access live in this hook's memory only; what is saved is
// what money-state.ts lists.

import { useCallback, useEffect, useRef, useState } from 'react'
import { showToast } from '@/components/ui/Toast'
import { connectGmail, fetchPdf, findStatements, GmailError, isDepository, inTurn, takeSignIn, type SignIn } from '@/lib/money/gmail'
import { candidates, fieldsNeeded, rulesTried, type Details, type FieldNeed } from '@/lib/money/passwords'
import { readPdf } from '@/lib/money/read'
import { sourceOf, sourceOfText, type SourceId } from '@/lib/money/sources'
import type { ReadStatement } from '@/lib/money/types'
import { readTradeFile } from '@/lib/money/trades'
import { addRead, addTrades, type MoneyState } from '@/lib/money/money-state'
import type { MoneyStore } from '@/lib/money/money-store'

/** waiting: not opened yet. unclear: it opened, but it is not a statement we can read. card: a credit card statement, left for its own page. */
export type FileState = 'waiting' | 'read' | 'locked' | 'broken' | 'unclear' | 'card'

export interface StatementFile {
  id: string
  source: SourceId | null
  /** A chosen file's own name; null for one found in Gmail. */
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

export type Problem = 'refused' | 'no-gmail' | 'failed' | 'expired' | 'denied' | 'busy' | 'offline' | 'none'

export type Stage =
  | { at: 'idle'; problem: Problem | null }
  | { at: 'finding' }
  /** `tried`: at least one round of opening is over. */
  | { at: 'files'; tried: boolean; opening: { done: number; of: number } | null }

export interface Reading {
  stage: Stage
  groups: FileGroup[]
  needs: FieldNeed[]
  connect(): void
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

const isDone = (f: StatementFile): boolean => f.state === 'read' || f.state === 'card' || f.state === 'unclear' || f.state === 'broken'

// Google answers once, on the way back to the page; the answer is taken once too.
let answer: SignIn | null | undefined

export function useReading(store: MoneyStore, hydrated: boolean): Reading {
  const [stage, setStage] = useState<Stage>({ at: 'idle', problem: null })
  const [files, setFiles] = useState<StatementFile[]>([])
  const token = useRef<string | null>(null)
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

  const find = useCallback(async () => {
    setStage({ at: 'finding' })
    try {
      const before = store.getState()
      const all = await findStatements(token.current!, new Set())
      const depository = all.filter((f) => isDepository(f.source)).map((f) => f.id)
      // Past months were once kept as a total only: those statements get one more read.
      const again = new Set(before.reread ? depository : [])
      const seen = new Set(before.seen.filter((id) => !again.has(id)))
      const found = all.filter((f) => !seen.has(f.id))
      store.set((s) => ({ ...s, seen: s.seen.filter((id) => !again.has(id)), depository, reread: false }))
      if (!found.length) {
        const had = before.statements.length > 0 || before.holdings.length > 0
        setStage({ at: 'idle', problem: had ? null : 'none' })
        if (had) showToast({ text: 'No new statements in Gmail yet.' })
        return
      }
      for (const f of found) {
        // Fetched once, and ahead of time, so opening them takes a moment and not a minute.
        let got: Promise<Uint8Array> | null = null
        bytes.current.set(f.id, () => {
          got ??= fetchPdf(token.current!, f)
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
      setStage({ at: 'idle', problem: e instanceof GmailError ? e.why : 'failed' })
    }
  }, [put, store])

  useEffect(() => {
    if (!hydrated) return
    if (answer === undefined) answer = takeSignIn()
    const now = answer
    answer = null
    if (!now) return
    // After this render, so the page is up before the search starts.
    queueMicrotask(() => {
      if (now.ok) {
        token.current = now.token
        void find()
      } else setStage({ at: 'idle', problem: now.why })
    })
  }, [hydrated, find])

  const connect = useCallback(() => {
    if (token.current) void find()
    else connectGmail()
  }, [find])

  const open = useCallback(
    async (details: Details, typed: Record<string, string>) => {
      const todo = latest.current.filter((f) => !isDone(f))
      if (!todo.length) return
      setStage({ at: 'files', tried: false, opening: { done: 0, of: todo.length } })
      const found: ReadStatement[] = []
      const seen: string[] = []
      let done = 0
      let stopped: Problem | null = null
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
            if (e instanceof GmailError) stopped = e.why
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
        if (stopped === 'expired') token.current = null
        put([])
        bytes.current.clear()
        setStage({ at: 'idle', problem: stopped })
        return
      }
      if (latest.current.every((f) => f.state === 'read' || f.state === 'card')) {
        const n = latest.current.filter((f) => f.state === 'read').length
        leave()
        if (n) showToast({ text: n === 1 ? 'Read 1 statement.' : `Read ${n} statements.` })
        else setStage({ at: 'idle', problem: 'none' })
        return
      }
      setStage({ at: 'files', tried: true, opening: null })
    },
    [leave, mark, put, store],
  )

  const choose = useCallback(
    async (chosen: FileList | File[]) => {
      const tables = [...chosen].filter((f) => /\.csv$/i.test(f.name))
      if (tables.length) {
        const trades = (await Promise.all(tables.map((f) => f.text().then(readTradeFile, () => null)))).flatMap((t) => t ?? [])
        const before = store.getState().trades.length
        if (trades.length) store.set((s) => addTrades(s, trades))
        const added = store.getState().trades.length - before
        showToast({ text: added ? `Added ${added} ${added === 1 ? 'trade' : 'trades'}.` : trades.length ? 'Those trades were already here.' : 'That file has no trades we can read. It needs ISIN, date, type, quantity and price.' })
        if (tables.length === chosen.length) return
      }
      const list = [...chosen].filter((f) => /\.pdf$/i.test(f.name) || f.type === 'application/pdf')
      if (!list.length) {
        showToast({ text: 'Those are not PDFs. Choose the statement files your bank sent.' })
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
    [open, put, store],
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
