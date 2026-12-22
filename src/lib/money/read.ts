// One PDF in, what it says out: opened, recognised, read.

import { looksLikeHoldings, readHoldings } from './holdings'
import { openPdf } from './pdf'
import { sourceOf, type SourceId } from './sources'
import { readBankStatement } from './statement'
import type { ReadStatement } from './types'

export type ReadPdf = { ok: true; found: ReadStatement[] } | { ok: false; why: 'locked' | 'broken' }

export async function readPdf(bytes: Uint8Array, source: SourceId | null, passwords: string[]): Promise<ReadPdf> {
  const pdf = await openPdf(bytes, passwords)
  if (!pdf.ok) return pdf
  const holdings = source ? sourceOf(source).kind === 'holdings' : looksLikeHoldings(pdf.lines)
  return { ok: true, found: holdings ? [readHoldings(pdf.lines, source)] : readBankStatement(pdf.lines, source) }
}
