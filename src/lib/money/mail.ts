// What every mailbox shares: telling a statement from other email, and asking a
// mail service politely. gmail.ts and outlook.ts know their own service only.

import { SOURCES, sourceOfSender, type SourceId } from './sources'

export type SignIn = { ok: true; token: string } | { ok: false; why: 'refused' | 'no-mail' | 'failed' }

export class MailError extends Error {
  constructor(readonly why: 'expired' | 'denied' | 'busy' | 'offline') {
    super(`Mail: ${why}`)
  }
}

export type Fetch = typeof fetch

/** One read-only question to a mailbox's API, asked again a few times when it is busy. */
export async function getJson(url: string, token: string, fetcher: Fetch, headers: Record<string, string> = {}): Promise<unknown> {
  for (let tries = 0; ; tries++) {
    let res: Response
    try {
      res = await fetcher(url, { headers: { ...headers, Authorization: `Bearer ${token}` } })
    } catch {
      throw new MailError('offline')
    }
    if (res.ok) return res.json()
    if (res.status === 401) throw new MailError('expired')
    if ((res.status === 429 || res.status >= 500) && tries < 3) {
      // Microsoft says how many seconds to wait; a long wait is not worth sitting through.
      const asked = Number(res.headers.get('retry-after')) * 1000 || 0
      if (asked > 20_000) throw new MailError('busy')
      await new Promise((r) => setTimeout(r, Math.max(asked, 400 * 2 ** tries)))
      continue
    }
    throw new MailError(res.status === 403 ? 'denied' : 'busy')
  }
}

/** A depository's statement lists everything held, so each one is a point in time worth having. */
export const isDepository = (id: SourceId): boolean => id === 'nsdl' || id === 'cdsl'

export interface FoundStatement {
  /** Message and file, stable between visits; not the same in any two mail services. */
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

/** The words of an email, for finding what it says about the password. */
export function plainText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/tr|\/li|\/div|\/h\d)[^>]*>/gi, '. ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&#39;|&rsquo;|&#8217;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/(\.\s*){2,}/g, '. ')
}

const NOT_A_STATEMENT = /credit card|card statement|loan|policy|premium|interest certificate|tax|invoice|offer|terms|schedule of charges|form 16/i

/** Whose statement an email carries, going by its sender, subject and file name. Null: it is something else. */
export function statementSource(from: string, subject: string, file: string): SourceId | null {
  const source = sourceOfSender(from)
  if (!source) return null
  const about = `${subject} ${file}`
  if (NOT_A_STATEMENT.test(about) || /^(cc|credit-?cards?|cards?)[._-]/i.test(from)) return null
  // The depositories' domains also send pension statements and meeting notices.
  if (isDepository(source.id) && !/\be?cas\b|consolidated account/i.test(about)) return null
  if (source.kind === 'bank' ? !/statement|a\/c|account/i.test(about) : !/\be?cas\b|statement/i.test(about)) return null
  return source.id
}

/** Newest first, without what was read before. A fund house's statement only says what is held now, so only its latest is of use. */
export function worthReading(found: FoundStatement[], seen: ReadonlySet<string>): FoundStatement[] {
  const latest = new Set<SourceId>()
  return [...found]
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
