// Who sends statements in India, how to recognise their emails and PDFs, and
// how each one locks its file. Plain data.
//
// A password is written as a template. {NAME4}/{name4}: the first four letters
// of the account holder's name, capitals or small, spaces and full stops
// ignored. {DDMM}, {DDMMYY}, {DDMMYYYY}: date of birth. {mobile5}: the last
// five digits of the registered mobile number. {PAN}/{pan}. {id}: the bank's
// customer number. {account}: the account number.
//
// The rules come from the banks' own statement emails and help pages (checked
// December 2026). A bank can change its rule; the email that carries a
// statement usually says how it is locked, and passwords.ts reads that first.

import { US_SOURCES, type UsSourceId } from './us/sources'
import type { Account } from './types'

export type SourceId = UsSourceId
  | 'hdfc' | 'icici' | 'sbi' | 'axis' | 'kotak' | 'idfc' | 'indusind' | 'yes' | 'bob' | 'pnb'
  | 'union' | 'canara' | 'federal' | 'rbl' | 'indian' | 'boi' | 'au' | 'idbi'
  | 'nsdl' | 'cdsl' | 'cams' | 'kfin' | 'other'

export interface Source {
  id: SourceId
  name: string
  kind: 'bank' | 'holdings'
  /** Sender domains: the .bank.in home the RBI asked for, and the older one. */
  domains: string[]
  /** The bank's prefix in an IFSC code, for a PDF that arrives without an email. */
  ifsc?: string
  /** Password templates, the usual one first. */
  passwords: string[]
  /** What the bank calls its customer number. */
  idName?: string
  /** How many digits that number has in a password, zeros in front included. */
  idDigits?: number
}

export const SOURCES: Source[] = [
  { id: 'hdfc', name: 'HDFC Bank', kind: 'bank', domains: ['hdfcbank.bank.in', 'hdfc.bank.in', 'hdfcbank.net', 'hdfcbank.com'], ifsc: 'HDFC', passwords: ['{id}'], idName: 'customer ID' },
  { id: 'icici', name: 'ICICI Bank', kind: 'bank', domains: ['icici.bank.in', 'icicibank.com'], ifsc: 'ICIC', passwords: ['{name4}{DDMM}', '{NAME4}{DDMM}'] },
  { id: 'sbi', name: 'State Bank of India', kind: 'bank', domains: ['sbi.bank.in', 'sbi.co.in'], ifsc: 'SBIN', passwords: ['{mobile5}{DDMMYY}', '{account}'] },
  { id: 'axis', name: 'Axis Bank', kind: 'bank', domains: ['axis.bank.in', 'axisbank.com'], ifsc: 'UTIB', passwords: ['{NAME4}{DDMM}', '{NAME4}{id}'], idName: 'customer ID', idDigits: 9 },
  { id: 'kotak', name: 'Kotak Mahindra Bank', kind: 'bank', domains: ['kotak.bank.in', 'kotak.com'], ifsc: 'KKBK', passwords: ['{id}', '{name4}{DDMM}'], idName: 'CRN' },
  { id: 'idfc', name: 'IDFC FIRST Bank', kind: 'bank', domains: ['idfcfirst.bank.in', 'idfcfirstbank.com'], ifsc: 'IDFB', passwords: ['{DDMMYYYY}', '{PAN}', '{id}'], idName: 'customer ID' },
  { id: 'indusind', name: 'IndusInd Bank', kind: 'bank', domains: ['indusind.bank.in', 'indusind.com'], ifsc: 'INDB', passwords: ['{NAME4}{DDMM}', '{DDMMYYYY}'] },
  { id: 'yes', name: 'YES Bank', kind: 'bank', domains: ['yes.bank.in', 'yesbank.in'], ifsc: 'YESB', passwords: ['{id}{DDMMYYYY}', '{DDMMYYYY}', '{id}'], idName: 'customer ID' },
  { id: 'bob', name: 'Bank of Baroda', kind: 'bank', domains: ['bankofbaroda.bank.in', 'bankofbaroda.com', 'bankofbaroda.co.in'], ifsc: 'BARB', passwords: ['{name4}{DDMM}', '{id}'], idName: 'customer ID' },
  { id: 'pnb', name: 'Punjab National Bank', kind: 'bank', domains: ['pnb.bank.in', 'pnb.co.in'], ifsc: 'PUNB', passwords: ['{account}', '{id}', '{DDMMYYYY}'], idName: 'customer ID' },
  { id: 'union', name: 'Union Bank of India', kind: 'bank', domains: ['unionbankofindia.bank.in', 'unionbankofindia.com'], ifsc: 'UBIN', passwords: ['{NAME4}{DDMM}'] },
  { id: 'canara', name: 'Canara Bank', kind: 'bank', domains: ['canarabank.bank.in', 'canarabank.com'], ifsc: 'CNRB', passwords: ['{DDMMYYYY}', '{id}'], idName: 'customer ID' },
  { id: 'federal', name: 'Federal Bank', kind: 'bank', domains: ['federal.bank.in', 'federalbank.co.in'], ifsc: 'FDRL', passwords: ['{NAME4}{DDMM}'] },
  { id: 'rbl', name: 'RBL Bank', kind: 'bank', domains: ['rbl.bank.in', 'rblbank.com'], ifsc: 'RATN', passwords: ['{NAME4}{DDMMYY}'] },
  { id: 'indian', name: 'Indian Bank', kind: 'bank', domains: ['indianbank.bank.in', 'indianbank.co.in'], ifsc: 'IDIB', passwords: ['{account}'] },
  { id: 'boi', name: 'Bank of India', kind: 'bank', domains: ['bankofindia.bank.in', 'bankofindia.co.in'], ifsc: 'BKID', passwords: ['{NAME4}{DDMM}'] },
  { id: 'au', name: 'AU Small Finance Bank', kind: 'bank', domains: ['au.bank.in', 'aubank.in'], ifsc: 'AUBL', passwords: ['{id}{DDMMYYYY}'], idName: 'customer ID' },
  { id: 'idbi', name: 'IDBI Bank', kind: 'bank', domains: ['idbi.bank.in', 'idbibank.co.in', 'idbi.co.in'], ifsc: 'IBKL', passwords: ['{id}'], idName: 'customer ID' },
  { id: 'nsdl', name: 'NSDL holdings', kind: 'holdings', domains: ['nsdl.co.in', 'nsdl.com'], passwords: ['{PAN}', '{pan}'] },
  { id: 'cdsl', name: 'CDSL holdings', kind: 'holdings', domains: ['cdslstatement.com', 'cdslindia.com'], passwords: ['{PAN}', '{pan}'] },
  { id: 'cams', name: 'CAMS mutual funds', kind: 'holdings', domains: ['camsonline.com'], passwords: ['{PAN}', '{pan}'] },
  { id: 'kfin', name: 'KFintech mutual funds', kind: 'holdings', domains: ['kfintech.com'], passwords: ['{PAN}', '{pan}'] },
]

export const OTHER_SOURCE: Source = { id: 'other', name: 'Another bank', kind: 'bank', domains: [], passwords: [] }

const byId = new Map([...SOURCES, ...US_SOURCES].map((s) => [s.id, s]))
export const sourceOf = (id: SourceId): Source => byId.get(id) ?? OTHER_SOURCE

/** Who an address belongs to: the domain itself or anything under it. */
export function sourceOfSender(address: string): Source | null {
  const domain = address.toLowerCase().match(/@([a-z0-9.-]+)/)?.[1] ?? ''
  return SOURCES.find((s) => s.domains.some((d) => domain === d || domain.endsWith(`.${d}`))) ?? null
}

/** Whose statement a page is, from the words above its table: the IFSC code first, then the name. */
export function sourceOfText(text: string): Source | null {
  const ifsc = text.match(/\b([A-Z]{4})0[A-Z0-9]{6}\b/)?.[1]
  const byCode = ifsc ? SOURCES.find((s) => s.ifsc === ifsc) : undefined
  if (byCode) return byCode
  const plain = text.toLowerCase().replace(/\s+/g, ' ')
  return SOURCES.find((s) => s.kind === 'bank' && plain.includes(s.name.toLowerCase())) ?? null
}

/** What the page calls an account: "Chase ending 1234", "Amex card". */
export const accountName = (a: Account): string => `${sourceOf(a.source).name}${a.card && !/card/i.test(sourceOf(a.source).name) ? ' card' : ''}${a.last4 && a.last4 !== '0000' ? ` ending ${a.last4}` : ''}`
