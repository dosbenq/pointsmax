// Reads statement emails straight from the visitor's browser: Google's sign-in
// by redirect (no Google script on the page), then Gmail's own API. Read-only.
// The access lasts an hour, lives in memory only and is never saved.

import { GMAIL_MESSAGES_URL, GMAIL_SCOPE, GOOGLE_AUTH_URL, GOOGLE_CLIENT_ID } from '@/config/google'
import { fromBase64Url, getJson, inTurn, isDepository, plainText, statementSource, worthReading, type Fetch, type FoundStatement, type SignIn } from './mail'
import { readHint } from './passwords'
import { SOURCES } from './sources'

export const GOOGLE_STATE_KEY = 'pm.money.google'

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
  window.sessionStorage.setItem(GOOGLE_STATE_KEY, state)
  window.location.assign(signInUrl(`${window.location.origin}/money`, state))
}

/** Reads Google's answer from the address it came back to. Null: this visit is not a return from Google. */
export function readSignIn(hash: string, expected: string | null): SignIn | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''))
  if (!q.has('access_token') && !q.has('error')) return null
  if (!expected || q.get('state') !== expected) return { ok: false, why: 'failed' }
  if (q.has('error')) return { ok: false, why: q.get('error') === 'access_denied' ? 'refused' : 'failed' }
  // Google lets a visitor untick a permission and still come back.
  if (!(q.get('scope') ?? '').split(' ').includes(GMAIL_SCOPE)) return { ok: false, why: 'no-mail' }
  return { ok: true, token: q.get('access_token')! }
}

// ---------------------------------------------------------------------------
// Finding and fetching statements
// ---------------------------------------------------------------------------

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

const flatten = (p: Part): Part[] => [p, ...(p.parts ?? []).flatMap(flatten)]

function bodyOf(parts: Part[]): string {
  const part = parts.find((p) => p.mimeType === 'text/plain' && p.body?.data) ?? parts.find((p) => p.mimeType === 'text/html' && p.body?.data)
  if (!part) return ''
  const text = new TextDecoder().decode(fromBase64Url(part.body!.data!))
  if (part.mimeType === 'text/plain') return text
  return plainText(text)
}

/** A Gmail message → the statement in it, or null when it is something else. */
export function readMessage(raw: unknown): FoundStatement | null {
  const m = raw as { id?: string; internalDate?: string; payload?: Part }
  if (!m?.id || !m.payload) return null
  const header = (name: string) => m.payload!.headers?.find((h) => h.name.toLowerCase() === name)?.value ?? ''
  const from = header('from').match(/<([^>]+)>/)?.[1] ?? header('from')
  const parts = flatten(m.payload)
  // Banks often send the PDF as a plain "octet-stream", so the name decides.
  const file = parts.find((p) => /\.pdf\s*$/i.test(p.filename ?? '') && p.body?.attachmentId)
  if (!file) return null
  const source = statementSource(from, header('subject'), file.filename!)
  if (!source) return null
  return {
    id: `${m.id}/${file.filename!.trim()}`,
    message: m.id,
    attachment: file.body!.attachmentId!,
    source,
    date: new Date(Number(m.internalDate ?? 0)).toISOString().slice(0, 10),
    hint: readHint(bodyOf(parts)),
  }
}

/** Every statement in the mailbox, newest first. */
export async function findStatements(token: string, seen: ReadonlySet<string>, fetcher: Fetch = fetch): Promise<FoundStatement[]> {
  const search = async (query: string): Promise<string[]> => {
    const ids: string[] = []
    let page: string | undefined
    do {
      const q = new URLSearchParams({ q: query, maxResults: '200', ...(page ? { pageToken: page } : {}) })
      const r = (await getJson(`${GMAIL_MESSAGES_URL}?${q}`, token, fetcher)) as { messages?: { id: string }[]; nextPageToken?: string }
      ids.push(...(r.messages ?? []).map((m) => m.id))
      page = r.nextPageToken
    } while (page && ids.length < 600)
    return ids
  }
  const ids = new Set((await Promise.all(statementQueries().map(search))).flat())
  const messages = await inTurn([...ids], (id) => getJson(`${GMAIL_MESSAGES_URL}/${encodeURIComponent(id)}?format=full`, token, fetcher), 8)
  const found = messages.map(readMessage).filter((f): f is FoundStatement => f !== null)
  return worthReading(found, seen)
}

export async function fetchPdf(token: string, f: FoundStatement, fetcher: Fetch = fetch): Promise<Uint8Array> {
  const r = (await getJson(`${GMAIL_MESSAGES_URL}/${encodeURIComponent(f.message)}/attachments/${encodeURIComponent(f.attachment)}`, token, fetcher)) as { data?: string }
  return fromBase64Url(r.data ?? '')
}
