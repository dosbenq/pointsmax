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
  const add = (t) => {
    if (t) tokens.add(t)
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
    add(slice(d.summary, 30))
    for (const c of d.cards) {
      add(c.card_page_url)
      add(slice(c.notes, 30))
      if (c.status) claims(c.status.sources)
    }
    for (const t of d.transfers) {
      add(t.source_url)
      if (t.confidence === 'reported' || t.confidence === 'disputed') addName(t.source_name)
      add(slice(t.source_quote))
      add(slice(t.offer_source_quote))
      add(slice(t.details, 30))
      add(slice(t.conditions, 40))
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
    // Card facts (fees, earning, eligibility, perks): their sources, quotes, notes and the
    // researchers' own wording, none of which may reach a page.
    for (const f of d.card_facts ?? []) {
      add(slice(f.notes, 30))
      const blocks = [f.fees, f.earn, f.eligibility, f.perks, ...(f.milestones ?? [])].filter(Boolean)
      for (const b of blocks) {
        for (const s of b.sources ?? []) {
          add(s.url)
          add(slice(s.quote))
          if (b.confidence === 'reported') addName(s.name)
        }
      }
      add(slice(f.fees?.waiver?.text, 30))
      add(slice(f.eligibility?.income?.text, 30))
      add(slice(f.eligibility?.other, 30))
      for (const r of f.earn?.redemption ?? []) add(slice(r.text, 30))
    }
  }
  // The news file's sources (research/evidence/news.json) are for our records only.
  const newsFile = path.join(dataDir, '..', '..', '..', 'research', 'evidence', 'news.json')
  try {
    for (const item of JSON.parse(readFileSync(newsFile, 'utf8')).items ?? []) {
      add(item.source?.url)
      addName(item.source?.name)
    }
  } catch {
    // No news file (a fixture data dir): nothing to add.
  }
  // Programme profiles (research/evidence/programmes): the same sampling as
  // research/programme_profiles.py evidence_tokens(), so the build fails first.
  const progDir = path.join(dataDir, '..', '..', '..', 'research', 'evidence', 'programmes')
  let progFiles = []
  try {
    progFiles = readdirSync(progDir).filter((f) => f.endsWith('.json'))
  } catch {
    progFiles = []
  }
  for (const f of progFiles) {
    const d = JSON.parse(readFileSync(path.join(progDir, f), 'utf8'))
    add(slice(d.notes, 30))
    for (const key of ['operator', 'from_india', 'in_india', 'network', 'awards', 'rules']) {
      const b = d[key]
      if (!b || typeof b !== 'object') continue
      add(b.source_url)
      add(b.chart_source_url)
      add(slice(b.source_quote))
      add(slice(b.chart_source_quote))
      if ((b.confidence === 'reported' || b.confidence === 'unverified') && typeof b.source_name === 'string' && b.source_name.length >= 4 && b.source_name.trim().toLowerCase() !== 'not read') tokens.add(b.source_name)
    }
    for (const r of [...(d.awards?.chart ?? []), ...(d.awards?.starting_prices_cabin_not_stated ?? [])]) {
      add(r.source_url)
      add(slice(r.source_quote))
    }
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
