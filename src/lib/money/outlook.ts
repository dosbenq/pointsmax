// Reads statement emails from a personal Outlook mailbox, straight from the
// visitor's browser: Microsoft's sign-in by redirect (no Microsoft script on
// the page), then Microsoft Graph. Read-only. The access lasts about an hour,
// lives in memory only and is never saved.
//
// Microsoft answers with a one-time code instead of the access itself. The
// code is worth nothing without the secret this browser made up before it
// left ("PKCE"), so the swap needs no server.

import { GRAPH_API_ORIGIN, GRAPH_MESSAGES_URL, MICROSOFT_AUTH_URL, MICROSOFT_CLIENT_ID, MICROSOFT_TOKEN_URL, OUTLOOK_SCOPE } from '@/config/microsoft'
import { fromBase64Url, getJson, inTurn, isDepository, MailError, statementSource, worthReading, type Fetch, type FoundStatement, type SignIn } from './mail'
import { readHint } from './passwords'
import { sourceOfSender } from './sources'

export const MICROSOFT_STATE_KEY = 'pm.money.microsoft'
/** In front of every Outlook file's id, so it is never taken for one from Gmail. */
export const OUTLOOK_ID = 'outlook:'

// ---------------------------------------------------------------------------
// Sign-in
// ---------------------------------------------------------------------------

export const canConnect = (): boolean => MICROSOFT_CLIENT_ID !== ''

const base64Url = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function challengeOf(verifier: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))
}

/** Microsoft's consent page for reading mail, coming back to `redirect`. */
export function signInUrl(redirect: string, state: string, challenge: string, clientId = MICROSOFT_CLIENT_ID): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'code',
    // After "#", so the code is not sent to our host with the page request.
    response_mode: 'fragment',
    scope: OUTLOOK_SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  })
  return `${MICROSOFT_AUTH_URL}?${q}`
}

const redirect = (): string => `${window.location.origin}/money`

/** Leaves for Microsoft. The one-time state and the secret are used on the way back. */
export async function connectOutlook(): Promise<void> {
  const state = crypto.randomUUID()
  const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)))
  const url = signInUrl(redirect(), state, await challengeOf(verifier))
  window.sessionStorage.setItem(MICROSOFT_STATE_KEY, `${state} ${verifier}`)
  window.location.assign(url)
}

/** Reads Microsoft's answer and swaps its code for the access. `kept`: the state and the secret from before. */
export async function finishSignIn(hash: string, kept: string | null, back: string, fetcher: Fetch = fetch, clientId = MICROSOFT_CLIENT_ID): Promise<SignIn> {
  const q = new URLSearchParams(hash.replace(/^#/, ''))
  const [state, verifier] = (kept ?? '').split(' ')
  if (!state || !verifier || q.get('state') !== state) return { ok: false, why: 'failed' }
  if (q.has('error')) return { ok: false, why: q.get('error') === 'access_denied' ? 'refused' : 'failed' }
  const code = q.get('code')
  if (!code) return { ok: false, why: 'failed' }
  try {
    const res = await fetcher(MICROSOFT_TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({ client_id: clientId, grant_type: 'authorization_code', code, redirect_uri: back, code_verifier: verifier, scope: OUTLOOK_SCOPE }),
    })
    if (!res.ok) return { ok: false, why: 'failed' }
    const r = (await res.json()) as { access_token?: string; scope?: string }
    if (!r.access_token) return { ok: false, why: 'failed' }
    // Microsoft leaves the scope out when it is the one asked for, and writes it with or without its address.
    if (r.scope && !/(^|[\s/])mail\.read(\s|$)/i.test(r.scope)) return { ok: false, why: 'no-mail' }
    return { ok: true, token: r.access_token }
  } catch {
    return { ok: false, why: 'failed' }
  }
}

export const finishHere = (hash: string, kept: string | null): Promise<SignIn> => finishSignIn(hash, kept, redirect())

// ---------------------------------------------------------------------------
// Finding and fetching statements
// ---------------------------------------------------------------------------

/** Outlook answers four questions at a time for one mailbox. */
const AT_ONCE = 4
const PAGES = 20

interface Listed {
  id: string
  internetMessageId?: string
  subject?: string
  receivedDateTime?: string
  from?: { emailAddress?: { address?: string } }
}

interface Attached {
  id: string
  name?: string
}

const monthsBefore = (now: Date, months: number): string => {
  const d = new Date(now)
  d.setUTCMonth(d.getUTCMonth() - months)
  return `${d.toISOString().slice(0, 19)}Z`
}

/**
 * The list of emails with a file, newest first: who sent it, its subject and
 * its day, nothing more. Outlook's search cannot be relied on to match a
 * sender's domain, so the banks are picked out here, in the browser.
 */
export function listUrl(now: Date): string {
  const q = new URLSearchParams({
    $filter: `receivedDateTime ge ${monthsBefore(now, 60)} and hasAttachments eq true`,
    $orderby: 'receivedDateTime desc',
    $select: 'id,internetMessageId,subject,from,receivedDateTime',
    $top: '500',
  })
  return `${GRAPH_MESSAGES_URL}?${q}`
}

/** Every statement in the mailbox, newest first: 13 months, and five years of depository statements. */
export async function findStatements(token: string, seen: ReadonlySet<string>, fetcher: Fetch = fetch, now = new Date()): Promise<FoundStatement[]> {
  const since = monthsBefore(now, 13)
  const listed: Listed[] = []
  let url: string | undefined = listUrl(now)
  for (let page = 0; url && page < PAGES; page++) {
    const r = (await getJson(url, token, fetcher)) as { value?: Listed[]; '@odata.nextLink'?: string }
    listed.push(...(r.value ?? []))
    url = r['@odata.nextLink']
    // The next page's address comes from the answer; the access goes to Microsoft and nowhere else.
    if (url && new URL(url).origin !== GRAPH_API_ORIGIN) throw new MailError('busy')
  }
  const likely = listed.filter((m) => {
    const source = sourceOfSender(m.from?.emailAddress?.address ?? '')
    return source !== null && ((m.receivedDateTime ?? '') >= since || isDepository(source.id))
  })
  const found = await inTurn(
    likely,
    async (m): Promise<FoundStatement | null> => {
      const at = `${GRAPH_MESSAGES_URL}/${encodeURIComponent(m.id)}`
      const files = (await getJson(`${at}/attachments?$select=id,name`, token, fetcher)) as { value?: Attached[] }
      const file = files.value?.find((f) => /\.pdf\s*$/i.test(f.name ?? ''))
      if (!file) return null
      const source = statementSource(m.from!.emailAddress!.address!, m.subject ?? '', file.name!)
      if (!source) return null
      const mail = (await getJson(`${at}?$select=body`, token, fetcher, { Prefer: 'outlook.body-content-type="text"' })) as { body?: { content?: string } }
      return {
        // Outlook's own id changes when an email is moved to another folder; the sender's does not.
        id: `${OUTLOOK_ID}${m.internetMessageId ?? m.id}/${file.name!.trim()}`,
        message: m.id,
        attachment: file.id,
        source,
        date: (m.receivedDateTime ?? '1970-01-01').slice(0, 10),
        hint: readHint(mail.body?.content ?? ''),
      }
    },
    AT_ONCE,
  )
  // An email kept in two folders is listed twice.
  const once = new Map(found.filter((f) => f !== null).map((f) => [f.id, f]))
  return worthReading([...once.values()], seen)
}

export async function fetchPdf(token: string, f: FoundStatement, fetcher: Fetch = fetch): Promise<Uint8Array> {
  const r = (await getJson(`${GRAPH_MESSAGES_URL}/${encodeURIComponent(f.message)}/attachments/${encodeURIComponent(f.attachment)}`, token, fetcher)) as { contentBytes?: string }
  return fromBase64Url(r.contentBytes ?? '')
}
