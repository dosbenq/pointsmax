// Reads statement emails straight from the visitor's browser: Google's sign-in
// by redirect (no Google script on the page), then Gmail's own API. Read-only.
// The access lasts an hour, lives in memory only and is never saved.

import { GMAIL_MESSAGES_URL, GMAIL_SCOPE, GOOGLE_AUTH_URL, GOOGLE_CLIENT_ID } from '@/config/google'
import { readHint } from './passwords'
import { SOURCES, sourceOfSender, type SourceId } from './sources'

const STATE_KEY = 'pm.money.google'

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

export const canConnect = (): boolean => GOOGLE_CLIENT_ID !== ''

/** Google's consent page for reading Gmail, coming back to `redirect`. */
export function signInUrl(redirect: string, state: string, clientId = GOOGLE_CLIENT_ID): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'token',
    scope: GMAIL_SCOPE,
    state,
    include_granted_scopes: 'false',
  })
  return `${GOOGLE_AUTH_URL}?${q}`
}

/** Leaves for Google. The one-time state is checked on the way back. */
export function connectGmail(): void {
  const state = crypto.randomUUID()
  window.sessionStorage.setItem(STATE_KEY, state)
  window.location.assign(signInUrl(`${window.location.origin}/money`, state))
}

export type SignIn = { ok: true; token: string } | { ok: false; why: 'refused' | 'no-gmail' | 'failed' }

/** Reads Google's answer from the address it came back to. Null: this visit is not a return from Google. */
export function readSignIn(hash: string, expected: string | null): SignIn | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''))
  if (!q.has('access_token') && !q.has('error')) return null
  if (!expected || q.get('state') !== expected) return { ok: false, why: 'failed' }
  if (q.has('error')) return { ok: false, why: q.get('error') === 'access_denied' ? 'refused' : 'failed' }
  // Google lets a visitor untick a permission and still come back.
  if (!(q.get('scope') ?? '').split(' ').includes(GMAIL_SCOPE)) return { ok: false, why: 'no-gmail' }
  return { ok: true, token: q.get('access_token')! }
}

declare global {
  interface Window {
    /** Google's answer, moved out of the address before anything else could read it. */
    __pmGoogle?: string
  }
}

/** Takes Google's answer, once. */
export function takeSignIn(): SignIn | null {
  const hash = window.__pmGoogle
  delete window.__pmGoogle
  if (!hash) return null
  let expected: string | null = null
  try {
    expected = window.sessionStorage.getItem(STATE_KEY)
    window.sessionStorage.removeItem(STATE_KEY)
  } catch {
    // Blocked storage: the answer cannot be checked, so it is not used.
  }
  return readSignIn(hash, expected)
}

// ---------------------------------------------------------------------------
// Finding and fetching statements
// ---------------------------------------------------------------------------

export class GmailError extends Error {
  constructor(readonly why: 'expired' | 'denied' | 'busy' | 'offline') {
    super(`Gmail: ${why}`)
  }
}

type Fetch = typeof fetch

async function get(url: string, token: string, fetcher: Fetch): Promise<unknown> {
  for (let tries = 0; ; tries++) {
    let res: Response
    try {
      res = await fetcher(url, { headers: { Authorization: `Bearer ${token}` } })
    } catch {
      throw new GmailError('offline')
    }
    if (res.ok) return res.json()
    if (res.status === 401) throw new GmailError('expired')
    if ((res.status === 429 || res.status >= 500) && tries < 3) {
      await new Promise((r) => setTimeout(r, 400 * 2 ** tries))
      continue
    }
    throw new GmailError(res.status === 403 ? 'denied' : 'busy')
  }
}

/** A depository's statement lists everything held, so each one is a point in time worth having. */
export const isDepository = (id: SourceId): boolean => id === 'nsdl' || id === 'cdsl'

/** The searches: PDFs from the senders of statements over the last year and a month, and depository statements over five years. */
export function statementQueries(): string[] {
  const from = (list: typeof SOURCES) => `from:(${list.flatMap((s) => s.domains).join(' OR ')})`
  return [
    `filename:pdf newer_than:13m ${from(SOURCES)}`,
    `filename:pdf newer_than:5y {subject:CAS subject:consolidated} ${from(SOURCES.filter((s) => isDepository(s.id)))}`,
  ]
}

interface Part {
  mimeType?: string
  filename?: string
  headers?: { name: string; value: string }[]
  body?: { attachmentId?: string; size?: number; data?: string }
  parts?: Part[]
}

export interface FoundStatement {
  /** Message and file, stable between visits. */
  id: string
  message: string
  attachment: string
  source: SourceId
  /** The day the email arrived. */
  date: string
  /** How the email says the file is locked. */
  hint: string | null
}

export function fromBase64Url(data: string): Uint8Array {
  const text = atob(data.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, (c) => c.charCodeAt(0))
}

const flatten = (p: Part): Part[] => [p, ...(p.parts ?? []).flatMap(flatten)]

function bodyOf(parts: Part[]): string {
  const part = parts.find((p) => p.mimeType === 'text/plain' && p.body?.data) ?? parts.find((p) => p.mimeType === 'text/html' && p.body?.data)
  if (!part) return ''
  const text = new TextDecoder().decode(fromBase64Url(part.body!.data!))
  if (part.mimeType === 'text/plain') return text
  return text
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/tr|\/li|\/div|\/h\d)[^>]*>/gi, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&#39;|&rsquo;|&#8217;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/(\.\s*){2,}/g, '. ')
}

const NOT_A_STATEMENT = /credit card|card statement|loan|policy|premium|interest certificate|tax|invoice|offer|terms|schedule of charges|form 16/i

/** A Gmail message → the statement in it, or null when it is something else. */
export function readMessage(raw: unknown): FoundStatement | null {
  const m = raw as { id?: string; internalDate?: string; payload?: Part }
  if (!m?.id || !m.payload) return null
  const header = (name: string) => m.payload!.headers?.find((h) => h.name.toLowerCase() === name)?.value ?? ''
  const from = header('from').match(/<([^>]+)>/)?.[1] ?? header('from')
  const source = sourceOfSender(from)
  if (!source) return null
  const parts = flatten(m.payload)
  // Banks often send the PDF as a plain "octet-stream", so the name decides.
  const file = parts.find((p) => /\.pdf\s*$/i.test(p.filename ?? '') && p.body?.attachmentId)
  if (!file) return null
  const subject = header('subject')
  const about = `${subject} ${file.filename}`
  if (NOT_A_STATEMENT.test(about) || /^(cc|credit-?cards?|cards?)[._-]/i.test(from)) return null
  // The depositories' domains also send pension statements and meeting notices.
  if (isDepository(source.id) && !/\be?cas\b|consolidated account/i.test(about)) return null
  if (source.kind === 'bank' ? !/statement|a\/c|account/i.test(about) : !/\be?cas\b|statement/i.test(about)) return null
  return {
    id: `${m.id}/${file.filename!.trim()}`,
    message: m.id,
    attachment: file.body!.attachmentId!,
    source: source.id,
    date: new Date(Number(m.internalDate ?? 0)).toISOString().slice(0, 10),
    hint: readHint(bodyOf(parts)),
  }
}

/** Runs a job over a list, a few at a time, keeping the order. */
export async function inTurn<T, R>(items: T[], job: (item: T) => Promise<R>, atOnce = 5): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(atOnce, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await job(items[i])
      }
    }),
  )
  return out
}

/** Every statement in the mailbox, newest first. */
export async function findStatements(token: string, seen: ReadonlySet<string>, fetcher: Fetch = fetch): Promise<FoundStatement[]> {
  const search = async (query: string): Promise<string[]> => {
    const ids: string[] = []
    let page: string | undefined
    do {
      const q = new URLSearchParams({ q: query, maxResults: '200', ...(page ? { pageToken: page } : {}) })
      const r = (await get(`${GMAIL_MESSAGES_URL}?${q}`, token, fetcher)) as { messages?: { id: string }[]; nextPageToken?: string }
      ids.push(...(r.messages ?? []).map((m) => m.id))
      page = r.nextPageToken
    } while (page && ids.length < 600)
    return ids
  }
  const ids = new Set((await Promise.all(statementQueries().map(search))).flat())
  const messages = await inTurn([...ids], (id) => get(`${GMAIL_MESSAGES_URL}/${encodeURIComponent(id)}?format=full`, token, fetcher), 8)
  const found = messages.map(readMessage).filter((f): f is FoundStatement => f !== null)
  // A fund house's statement only says what is held now, so only its latest is of use.
  const latest = new Set<SourceId>()
  return found
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((f) => {
      if (isDepository(f.source) || SOURCES.find((s) => s.id === f.source)?.kind !== 'holdings') return true
      if (latest.has(f.source)) return false
      latest.add(f.source)
      return true
    })
    // Last, or an older one would step in for a latest one already read.
    .filter((f) => !seen.has(f.id))
}

export async function fetchPdf(token: string, f: FoundStatement, fetcher: Fetch = fetch): Promise<Uint8Array> {
  const r = (await get(`${GMAIL_MESSAGES_URL}/${encodeURIComponent(f.message)}/attachments/${encodeURIComponent(f.attachment)}`, token, fetcher)) as { data?: string }
  return fromBase64Url(r.data ?? '')
}
