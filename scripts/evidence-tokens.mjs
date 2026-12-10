// Text that must never reach the browser: source URLs, tracker names, quotes,
// research details, conditions, card notes and bank summaries, read from the
// full data in src/data/guide/banks/. Used by the client-bundle test and by
// smoke-http.mjs, which checks every built page for them.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const MIN_QUOTE = 24
const SLICE = 32

// Long texts often open with words our own copy also uses ("Membership Rewards
// points transfer..."), so they are sampled from the middle, where the
// wording is the source's own; short ones from the start.
const MID = 40

function slice(text, min = MIN_QUOTE) {
  if (typeof text !== 'string') return null
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length >= MID + SLICE) return t.slice(MID, MID + SLICE)
  return t.length >= min ? t.slice(0, SLICE) : null
}

/** @returns {string[]} distinct tokens, longest first */
export function evidenceTokens(dataDir = path.join(process.cwd(), 'src', 'data', 'guide')) {
  const banksDir = path.join(dataDir, 'banks')
  const files = readdirSync(banksDir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(path.join(banksDir, f), 'utf8')))
  const bankWords = files.flatMap((d) => [d.bank, d.bank.split(/\s+/)[0]]).map((w) => w.toLowerCase())
  const tokens = new Set()
  // Our own guide prose may paraphrase a card note or bank summary; that is reader text, not evidence.
  const guidesDir = path.join(dataDir, 'guides')
  const ours = readdirSync(guidesDir).filter((f) => f.endsWith('.json')).map((f) => readFileSync(path.join(guidesDir, f), 'utf8')).join('\n')
  const add = (t) => {
    if (t) tokens.add(t)
  }
  const addProse = (t) => {
    if (t && !ours.includes(t)) tokens.add(t)
  }
  const addName = (name) => {
    if (typeof name !== 'string' || name.length < 4) return
    if (bankWords.some((w) => name.toLowerCase().includes(w))) return
    tokens.add(name)
  }
  const claims = (sides) => {
    for (const side of sides ?? []) {
      for (const c of side.claims ?? []) {
        add(c.url)
        addName(c.source_name)
        add(slice(c.quote))
        add(slice(c.note, 30))
      }
    }
  }
  for (const d of files) {
    addProse(slice(d.summary, 30))
    for (const c of d.cards) {
      add(c.card_page_url)
      addProse(slice(c.notes, 30))
      if (c.status) claims(c.status.sources)
    }
    for (const t of d.transfers) {
      add(t.source_url)
      if (t.confidence === 'reported' || t.confidence === 'disputed') addName(t.source_name)
      add(slice(t.source_quote))
      add(slice(t.offer_source_quote))
      addProse(slice(t.details, 30))
      addProse(slice(t.conditions, 40))
      for (const c of t.corroborating_sources ?? []) {
        add(c.url)
        addName(c.name)
        add(slice(c.quote))
      }
      claims(t.dispute?.sides)
    }
    for (const c of d.upcoming_changes ?? []) {
      add(c.source_url)
      add(slice(c.source_quote))
    }
    for (const n of d.card_notices ?? []) add(n.source_url)
  }
  return [...tokens].sort((a, b) => b.length - a.length)
}

/** Decodes the few entities React writes, so tokens with quotes and ampersands match. */
export function decodeHtml(html) {
  return html
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
}
