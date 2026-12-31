// The mailboxes a visitor can connect, behind one shape, so the page never
// asks which one it is talking to.

import * as gmail from './gmail'
import type { FoundStatement, SignIn } from './mail'
import * as outlook from './outlook'

export type MailboxId = 'gmail' | 'outlook'

export interface Mailbox {
  id: MailboxId
  /** The mailbox, and the company whose sign-in opens it. */
  name: string
  company: string
  /** Whether this site is set up for it. */
  ready: boolean
  /** Leaves for the company's sign-in page. */
  connect(): void | Promise<void>
  /** Whether a file's id came from this mailbox. */
  owns(id: string): boolean
  find(token: string, seen: ReadonlySet<string>): Promise<FoundStatement[]>
  fetch(token: string, f: FoundStatement): Promise<Uint8Array>
}

export const MAILBOXES: Record<MailboxId, Mailbox> = {
  gmail: {
    id: 'gmail',
    name: 'Gmail',
    company: 'Google',
    ready: gmail.canConnect(),
    connect: gmail.connectGmail,
    owns: (id) => !id.startsWith(outlook.OUTLOOK_ID),
    find: (token, seen) => gmail.findStatements(token, seen),
    fetch: (token, f) => gmail.fetchPdf(token, f),
  },
  outlook: {
    id: 'outlook',
    name: 'Outlook',
    company: 'Microsoft',
    ready: outlook.canConnect(),
    connect: outlook.connectOutlook,
    owns: (id) => id.startsWith(outlook.OUTLOOK_ID),
    find: (token, seen) => outlook.findStatements(token, seen),
    fetch: (token, f) => outlook.fetchPdf(token, f),
  },
}

/** The ones this site is set up for. */
export const readyMailboxes = (): Mailbox[] => Object.values(MAILBOXES).filter((m) => m.ready)

declare global {
  interface Window {
    /** A sign-in's answer, moved out of the address before anything else could read it. */
    __pmSignIn?: string
  }
}

export interface Answer {
  from: MailboxId
  result: Promise<SignIn>
}

const take = (key: string): string | null => {
  try {
    const kept = window.sessionStorage.getItem(key)
    window.sessionStorage.removeItem(key)
    return kept
  } catch {
    // Blocked storage: the answer cannot be checked, so it is not used.
    return null
  }
}

/** Takes a sign-in's answer, once. Null: this visit is not a return from one. */
export function takeAnswer(): Answer | null {
  const hash = window.__pmSignIn
  delete window.__pmSignIn
  if (!hash) return null
  const [google, microsoft] = [take(gmail.GOOGLE_STATE_KEY), take(outlook.MICROSOFT_STATE_KEY)]
  // One may be left over from a sign-in given up halfway, so the state in the answer decides.
  const state = new URLSearchParams(hash.replace(/^#/, '')).get('state')
  if (microsoft && (!google || microsoft.split(' ')[0] === state)) return { from: 'outlook', result: outlook.finishHere(hash, microsoft) }
  const read = gmail.readSignIn(hash, google)
  return read && { from: 'gmail', result: Promise.resolve(read) }
}
