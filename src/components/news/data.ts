// The dated news in research/evidence/news.json, checked once and stripped of
// its sources. Server code only (pages pass items to islands as props): the
// sources are for our records and must never reach a page or the browser
// bundle (smoke-http.mjs checks the built pages for them).

import raw from '../../../research/evidence/news.json'
import type { DataIndex } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import type { NewsItem } from './model'

const ISO = /^\d{4}-\d{2}-\d{2}$/
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Every problem with the news file; empty when it is good. */
export function checkNews(file: unknown, index: DataIndex): string[] {
  const errors: string[] = []
  const f = file as { items?: unknown }
  if (!f || typeof f !== 'object' || !Array.isArray(f.items)) return ['news.json: no "items" list']
  const seen = new Set<string>()
  f.items.forEach((x: unknown, i: number) => {
    const it = (x ?? {}) as Record<string, unknown>
    const at = `news.json item ${typeof it.id === 'string' ? it.id : i}`
    if (typeof it.id !== 'string' || !ID.test(it.id)) errors.push(`${at}: id must be lowercase words joined by hyphens`)
    else if (seen.has(it.id)) errors.push(`${at}: duplicate id`)
    else seen.add(it.id)
    if (typeof it.date !== 'string' || !ISO.test(it.date) || Number.isNaN(Date.parse(it.date))) errors.push(`${at}: needs a date (YYYY-MM-DD)`)
    if (typeof it.headline !== 'string' || it.headline.length < 12 || it.headline.length > 110) errors.push(`${at}: headline must be 12 to 110 characters`)
    if (typeof it.text !== 'string') errors.push(`${at}: needs text`)
    else {
      const sentences = it.text.split(/(?<=[.!?])\s+/).filter(Boolean).length
      if (sentences < 1 || sentences > 3) errors.push(`${at}: text must be one to three sentences`)
      if (/—|₹|https?:|www\./.test(it.text) || /—|₹/.test(String(it.headline))) errors.push(`${at}: no em dashes, rupee signs or links in the copy`)
    }
    const cards = Array.isArray(it.cards) ? it.cards : null
    if (!cards || cards.length === 0) errors.push(`${at}: must name the cards it concerns`)
    else for (const c of cards) if (typeof c !== 'string' || !index.card(c)) errors.push(`${at}: unknown card ${String(c)}`)
    if (!Array.isArray(it.programmes)) errors.push(`${at}: programmes must be a list (may be empty)`)
    else for (const p of it.programmes) if (typeof p !== 'string' || !index.programme(p)) errors.push(`${at}: unknown programme ${String(p)}`)
    const src = it.source as { name?: unknown; url?: unknown } | undefined
    if (!src || typeof src.name !== 'string' || !src.name || typeof src.url !== 'string' || !/^https:\/\//.test(src.url)) errors.push(`${at}: needs a source with a name and an https URL`)
  })
  return errors
}

/** The items without their sources, as pages use them. */
export function readNews(file: unknown, index: DataIndex): NewsItem[] {
  const errors = checkNews(file, index)
  if (errors.length) throw new Error(`research/evidence/news.json is not valid:\n${errors.join('\n')}`)
  return (file as { items: (NewsItem & { source: unknown })[] }).items.map(({ id, date, headline, text, cards, programmes }) => ({ id, date, headline, text, cards: [...cards], programmes: [...programmes] }))
}

export const NEWS: NewsItem[] = readNews(raw, data)
