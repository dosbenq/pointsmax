// Works out a statement's password from details its owner types, by the rule
// the bank publishes. It never guesses: only a rule filled in with the owner's
// own details is tried, and when none opens the file the page asks for the
// password. Nothing here is stored.

import { SOURCES, sourceOf, type Source, type SourceId } from './sources'

/** A detail a rule needs. Customer and account numbers differ per bank. */
export type FieldId = 'name' | 'dob' | 'mobile' | 'pan' | `id:${SourceId}` | `account:${SourceId}`

/** What the owner typed, by field. The date of birth is an ISO day. */
export type Details = Partial<Record<FieldId, string>>

const TOKEN = /\{(NAME4|name4|DDMMYYYY|DDMMYY|DDMM|mobile5|PAN|pan|id|account)\}/g

function fieldOf(token: string, source: SourceId): FieldId {
  switch (token) {
    case 'NAME4':
    case 'name4':
      return 'name'
    case 'mobile5':
      return 'mobile'
    case 'PAN':
    case 'pan':
      return 'pan'
    case 'id':
      return `id:${source}`
    case 'account':
      return `account:${source}`
    default:
      return 'dob'
  }
}

/** The fields one template needs. */
export function fieldsOf(template: string, source: SourceId): FieldId[] {
  return [...new Set([...template.matchAll(TOKEN)].map((m) => fieldOf(m[1], source)))]
}

const SALUTATION = /^(mr|mrs|ms|miss|dr|shri|smt|m\/s)\.?\s+/i

function value(token: string, source: SourceId, d: Details): string | null {
  const raw = d[fieldOf(token, source)]?.trim()
  if (!raw) return null
  switch (token) {
    case 'NAME4':
    case 'name4': {
      const letters = raw.replace(SALUTATION, '').replace(/[^A-Za-z]/g, '').slice(0, 4)
      return token === 'NAME4' ? letters.toUpperCase() : letters.toLowerCase()
    }
    case 'mobile5': {
      const digits = raw.replace(/\D/g, '')
      return digits.length >= 5 ? digits.slice(-5) : null
    }
    case 'PAN':
      return raw.toUpperCase()
    case 'pan':
      return raw.toLowerCase()
    case 'id': {
      const id = raw.replace(/\s/g, '')
      // Printed with its zeros in front in the password, often without them elsewhere.
      return /^\d+$/.test(id) ? id.padStart(sourceOf(source).idDigits ?? 0, '0') : id
    }
    case 'account':
      return raw.replace(/\s/g, '')
    default: {
      const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
      if (!m) return null
      const [, y, mm, dd] = m
      return token === 'DDMMYYYY' ? dd + mm + y : token === 'DDMMYY' ? dd + mm + y.slice(2) : dd + mm
    }
  }
}

function fill(template: string, source: SourceId, d: Details): string | null {
  let missing = false
  const out = template.replace(TOKEN, (_, token: string) => {
    const v = value(token, source, d)
    if (v === null) missing = true
    return v ?? ''
  })
  return missing ? null : out
}

/** Every rule that may lock one statement: the email's own first, then the bank's usual ones. */
const rulesOf = (source: SourceId, hint: string | null): string[] => [...new Set([...templatesFromHint(hint), ...sourceOf(source).passwords])]

/** The rules these details can fill in, so the ones that get tried. */
export const rulesTried = (source: SourceId, d: Details, hint: string | null = null): string[] => rulesOf(source, hint).filter((t) => fill(t, source, d))

/** The passwords to try for one statement. */
export function candidates(source: SourceId, d: Details, hint: string | null = null): string[] {
  return [...new Set(rulesOf(source, hint).map((t) => fill(t, source, d)).filter((p): p is string => p !== null && p !== ''))]
}

/** The sentences of an email that say how its attachment is locked, for a rule we do not know and to show the reader. */
export function readHint(body: string): string | null {
  const plain = body
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\S+/g, ' ')
    .replace(/[*|•]+/g, ' ')
    .replace(/\s+/g, ' ')
    // A full stop inside brackets does not end the sentence.
    .replace(/\([^)]*\)/g, (aside) => aside.replace(/\.\s/g, '; '))
  const sentences = plain.split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
  // The rule, not the warnings ("never share your password").
  const parts = /(birth|dob|ddmm|pan\b|mobile|customer id|crn|account number|letters|characters)/i
  const about = sentences.filter((s, i) => {
    if (!parts.test(s) || /\b(never|do not|don't)\b/i.test(s)) return false
    // "The password is of 13 characters. It is a combination of ...": the rule can be in the sentence after.
    return /password/i.test(s) || (/^(it|this)\s+(is|will be)\b/i.test(s) && /password/i.test(sentences[i - 1] ?? ''))
  })
  if (!about.length) return null
  return about.slice(0, 2).join(' ').trim().slice(0, 320)
}

/** The template an email describes, when it describes one we know how to fill. */
export function templatesFromHint(hint: string | null): string[] {
  if (!hint) return []
  const h = hint.toLowerCase()
  const name = /(first\s+)?(four|4)\s+(letters|characters|alphabets)/.test(h)
  const mobile = /last\s+(five|5)\s+digits[^.]*(mobile|phone)/.test(h)
  const id = /customer\s+id|\bcrn\b/.test(h)
  const date = /ddmmyyyy|dd\/mm\/yyyy/.test(h) ? '{DDMMYYYY}' : /ddmmyy\b/.test(h) ? '{DDMMYY}' : /ddmm\b|(four|4)\s+digits\s+of\s+your\s+date/.test(h) ? '{DDMM}' : null
  if (mobile && date) return [`{mobile5}${date}`]
  if (name) {
    const names = /upper|capital|block/.test(h) ? ['{NAME4}'] : /lower|small/.test(h) ? ['{name4}'] : ['{NAME4}', '{name4}']
    const tails = [...(date ? [date] : []), ...(id ? ['{id}'] : [])]
    return names.flatMap((n) => tails.map((t) => n + t))
  }
  if (date) return id && /followed by|\+|and/.test(h) ? [`{id}${date}`, date] : [date]
  if (id) return ['{id}']
  if (/\bpan\b/.test(h)) return ['{PAN}']
  return []
}

export interface FieldNeed {
  field: FieldId
  /** The sources this detail opens. */
  opens: SourceId[]
}

export interface LockedFile {
  source: SourceId
  hint: string | null
  /** The rules that were filled in and did not open it. */
  tried?: string[]
}

/**
 * The fewest details that open everything found. One bank can lock its files
 * in more than one way, so each way counts. A file that stayed locked keeps
 * the fields it was tried with, to correct, and asks for what its next rule needs.
 */
export function fieldsNeeded(found: LockedFile[]): FieldNeed[] {
  const needs = new Map<FieldId, Set<SourceId>>()
  const add = (template: string, source: SourceId) => {
    for (const f of fieldsOf(template, source)) needs.set(f, (needs.get(f) ?? new Set()).add(source))
  }
  const ways = new Map<string, [SourceId, string[]]>()
  for (const { source, hint, tried = [] } of found) {
    for (const t of tried) add(t, source)
    const hinted = templatesFromHint(hint)
    const list = tried.length ? rulesOf(source, hint).filter((t) => !tried.includes(t)) : hinted.length ? hinted : sourceOf(source).passwords
    if (list.length) ways.set(`${source} ${list.join(' ')}`, [source, list])
  }
  // Files with a single way in first, so the ones with a choice can reuse those fields.
  const order = [...ways.values()].sort((a, b) => a[1].length - b[1].length)
  for (const [source, templates] of order) {
    const cost = (t: string) => fieldsOf(t, source).reduce((n, f) => n + (needs.has(f) ? 0 : f.includes(':') ? 1.5 : 1), 0)
    add(templates.reduce((a, b) => (cost(b) < cost(a) ? b : a)), source)
  }
  const rank = (f: FieldId) => ['name', 'dob', 'mobile', 'pan'].indexOf(f) + (f.includes(':') ? 10 : 0)
  const byBank = (f: FieldId) => SOURCES.findIndex((s) => f.endsWith(`:${s.id}`))
  return [...needs]
    .map(([field, opens]) => ({ field, opens: [...opens] }))
    .sort((a, b) => rank(a.field) - rank(b.field) || byBank(a.field) - byBank(b.field))
}

/** The label of a detail's field. */
export function fieldLabel(field: FieldId): string {
  if (field === 'name') return 'Name on the account'
  if (field === 'dob') return 'Date of birth'
  if (field === 'mobile') return 'Mobile number, last five digits'
  if (field === 'pan') return 'PAN'
  const [kind, id] = field.split(':') as ['id' | 'account', SourceId]
  const s: Source = sourceOf(id)
  return `${s.name} ${kind === 'id' ? (s.idName ?? 'customer ID') : 'account number'}`
}

const IN_WORDS: Record<string, string> = {
  NAME4: 'the first four letters of your name in capitals',
  name4: 'the first four letters of your name in small letters',
  DDMM: 'the day and month you were born',
  DDMMYY: 'your date of birth as DDMMYY',
  DDMMYYYY: 'your date of birth as DDMMYYYY',
  mobile5: 'the last five digits of your mobile number',
  PAN: 'your PAN in capitals',
  pan: 'your PAN in small letters',
  account: 'your account number',
}

/** A rule the way a person would say it. */
export function ruleInWords(template: string, source: SourceId): string {
  return [...template.matchAll(TOKEN)].map((m) => IN_WORDS[m[1]] ?? `your ${sourceOf(source).idName ?? 'customer ID'}`).join(', then ')
}
