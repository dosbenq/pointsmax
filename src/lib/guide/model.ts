// Pure helpers for the India guide: validation, merging bank files with the
// programme registry, ranking and number formatting. No file system access
// here (see load.ts).

import type {
  Bank,
  BankFile,
  CapTerm,
  Card,
  Dispute,
  CardNotice,
  Confidence,
  CorroboratingSource,
  Guide,
  GuideFile,
  GuideModel,
  GuidePick,
  Program,
  ProgramKind,
  ProgramRecord,
  RawCard,
  RawCapTerm,
  RawCardNotice,
  RawCardStatus,
  RawChange,
  RawTransfer,
  RawUpcoming,
  SiteFile,
  Transfer,
} from './types'

export class GuideDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GuideDataError'
  }
}

export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const CONFIDENCES: Confidence[] = ['official', 'official_partial', 'reported', 'disputed', 'unverified']
const KINDS: ProgramKind[] = ['airline', 'hotel']

function fail(file: string, message: string): never {
  throw new GuideDataError(`${file}: ${message}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireString(file: string, where: string, value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') fail(file, `${where} must be a non-empty string`)
  return value
}

function optionalText(file: string, where: string, value: unknown): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') fail(file, `${where} must be text or null`)
  return value.trim() === '' ? null : value
}

function requireUrl(file: string, where: string, value: unknown): string {
  const text = requireString(file, where, value)
  if (!/^https:\/\//.test(text)) fail(file, `${where} must be an https URL`)
  return text
}

function optionalUrl(file: string, where: string, value: unknown): string | null {
  return value === null || value === undefined ? null : requireUrl(file, where, value)
}

function requireSlug(file: string, where: string, value: unknown): string {
  const slug = requireString(file, where, value)
  if (slug !== slugify(slug)) fail(file, `${where} "${slug}" must be lowercase words joined by hyphens`)
  return slug
}

function positive(file: string, where: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    fail(file, `${where} must be a positive number`)
  }
  return value
}

function optionalDate(file: string, where: string, value: unknown): string | null {
  const date = optionalText(file, where, value)
  if (date && !ISO_DATE.test(date)) fail(file, `${where} must be YYYY-MM-DD or null`)
  return date
}

/** Checks the programme registry and returns it typed. */
export function parseProgramsFile(file: string, data: unknown): ProgramRecord[] {
  if (!Array.isArray(data)) fail(file, 'must be a JSON array of programmes')
  const seen = new Set<string>()
  return data.map((raw, i) => {
    const where = `[${i}]`
    if (!isRecord(raw)) fail(file, `${where} must be an object`)
    const slug = requireSlug(file, `${where}.slug`, raw.slug)
    if (seen.has(slug)) fail(file, `programme "${slug}" is listed twice`)
    seen.add(slug)
    const kind = raw.kind as ProgramKind
    if (!KINDS.includes(kind)) fail(file, `${where}.kind must be "airline" or "hotel"`)
    if (!Array.isArray(raw.aliases)) fail(file, `${where}.aliases must be an array`)
    return {
      slug,
      name: requireString(file, `${where}.name`, raw.name),
      short_name: requireString(file, `${where}.short_name`, raw.short_name),
      operator: requireString(file, `${where}.operator`, raw.operator),
      kind,
      alliance: optionalText(file, `${where}.alliance`, raw.alliance),
      aliases: raw.aliases.map((a, j) => requireString(file, `${where}.aliases[${j}]`, a)),
    }
  })
}

/** Checks site.json (ordering hints only). */
export function parseSiteFile(file: string, data: unknown): SiteFile {
  if (!isRecord(data)) fail(file, 'must be a JSON object')
  const list = (name: keyof SiteFile) => {
    const value = data[name]
    if (value === undefined) return undefined
    if (!Array.isArray(value)) fail(file, `${name} must be an array of slugs`)
    return value.map((s, i) => requireSlug(file, `${name}[${i}]`, s))
  }
  return { bank_order: list('bank_order'), featured_cards: list('featured_cards'), guide_order: list('guide_order') }
}

/** Checks one bank file and returns it typed. Throws GuideDataError on any problem. */
export function parseBankFile(file: string, data: unknown): BankFile {
  if (!isRecord(data)) fail(file, 'must be a JSON object')
  const bank = requireString(file, 'bank', data.bank)
  const bankSlug = requireSlug(file, 'bank_slug', data.bank_slug)
  const checkedOn = requireString(file, 'checked_on', data.checked_on)
  if (!ISO_DATE.test(checkedOn)) fail(file, 'checked_on must be YYYY-MM-DD')
  const summary = optionalText(file, 'summary', data.summary) ?? ''
  if (!Array.isArray(data.cards)) fail(file, 'cards must be an array')
  if (!Array.isArray(data.transfers)) fail(file, 'transfers must be an array')

  const cards: RawCard[] = data.cards.map((raw, i) => {
    const where = `cards[${i}]`
    if (!isRecord(raw)) fail(file, `${where} must be an object`)
    return {
      slug: requireSlug(file, `${where}.slug`, raw.slug),
      name: requireString(file, `${where}.name`, raw.name),
      points_name: requireString(file, `${where}.points_name`, raw.points_name),
      card_page_url: optionalUrl(file, `${where}.card_page_url`, raw.card_page_url),
      notes: optionalText(file, `${where}.notes`, raw.notes) ?? '',
      status: parseCardStatus(file, `${where}.status`, raw.status),
    }
  })

  const transfers: RawTransfer[] = data.transfers.flatMap((raw, i): RawTransfer[] => {
    const where = `transfers[${i}]`
    if (!isRecord(raw)) fail(file, `${where} must be an object`)
    const confidence = raw.confidence as Confidence
    if (!CONFIDENCES.includes(confidence)) {
      fail(file, `${where}.confidence must be one of ${CONFIDENCES.join(', ')}`)
    }
    // Unverified rows are never shown, so they are not checked further and not kept.
    if (confidence === 'unverified') return []

    if (!Array.isArray(raw.card_slugs) || raw.card_slugs.length === 0) {
      fail(file, `${where}.card_slugs must list at least one card`)
    }
    const kind = raw.program_kind as ProgramKind
    if (!KINDS.includes(kind)) fail(file, `${where}.program_kind must be "airline" or "hotel"`)

    let minTransfer: number | string | null = null
    if (typeof raw.min_transfer === 'string') {
      minTransfer = optionalText(file, `${where}.min_transfer`, raw.min_transfer)
    } else if (raw.min_transfer !== null && raw.min_transfer !== undefined) {
      minTransfer = positive(file, `${where}.min_transfer`, raw.min_transfer)
    }

    const thirdParty = confidence === 'reported' || confidence === 'disputed'
    // Only official rows must carry a ratio. A disputed row never shows a single
    // ratio. A missing ratio is stored as 0 and the row is treated as having no rate.
    const ratio = (name: 'ratio_points' | 'ratio_miles') =>
      confidence !== 'official' && (raw[name] === null || raw[name] === undefined)
        ? 0
        : positive(file, `${where}.${name}`, raw[name])

    // An offer ratio comes as a pair or not at all.
    const hasOffer = raw.offer_ratio_points != null || raw.offer_ratio_miles != null
    const offerPoints = hasOffer ? positive(file, `${where}.offer_ratio_points`, raw.offer_ratio_points) : null
    const offerMiles = hasOffer ? positive(file, `${where}.offer_ratio_miles`, raw.offer_ratio_miles) : null

    const corroborating = raw.corroborating_sources ?? []
    if (!Array.isArray(corroborating)) fail(file, `${where}.corroborating_sources must be an array`)

    return [{
      card_slugs: raw.card_slugs.map((s, j) => requireString(file, `${where}.card_slugs[${j}]`, s)),
      program: requireString(file, `${where}.program`, raw.program),
      program_slug: requireSlug(file, `${where}.program_slug`, raw.program_slug),
      program_kind: kind,
      program_name_in_source: optionalText(file, `${where}.program_name_in_source`, raw.program_name_in_source),
      ratio_points: ratio('ratio_points'),
      ratio_miles: ratio('ratio_miles'),
      min_transfer: minTransfer,
      cap: optionalText(file, `${where}.cap`, raw.cap),
      fee: optionalText(file, `${where}.fee`, raw.fee),
      transfer_time: optionalText(file, `${where}.transfer_time`, raw.transfer_time),
      conditions: optionalText(file, `${where}.conditions`, raw.conditions),
      source_url: requireUrl(file, `${where}.source_url`, raw.source_url),
      // Bank pages are quoted; a tracker article may be summarised instead.
      source_quote: thirdParty
        ? optionalText(file, `${where}.source_quote`, raw.source_quote)
        : requireString(file, `${where}.source_quote`, raw.source_quote),
      confidence,
      source_name: thirdParty
        ? requireString(file, `${where}.source_name`, raw.source_name)
        : optionalText(file, `${where}.source_name`, raw.source_name),
      source_date: optionalDate(file, `${where}.source_date`, raw.source_date),
      corroborating_sources: corroborating.map((c, j): CorroboratingSource => {
        const w = `${where}.corroborating_sources[${j}]`
        if (!isRecord(c)) fail(file, `${w} must be an object`)
        return {
          name: requireString(file, `${w}.name`, c.name),
          url: requireUrl(file, `${w}.url`, c.url),
          date: optionalDate(file, `${w}.date`, c.date),
          quote: optionalText(file, `${w}.quote`, c.quote),
        }
      }),
      stale: raw.stale === true,
      details: optionalText(file, `${where}.details`, raw.details),
      offer_ratio_points: offerPoints,
      offer_ratio_miles: offerMiles,
      offer_source_quote: optionalText(file, `${where}.offer_source_quote`, raw.offer_source_quote),
      group: parseGroup(file, `${where}.group`, raw.group),
      upcoming: parseUpcoming(file, `${where}.upcoming`, raw.upcoming),
      cap_terms: parseCapTerms(file, `${where}.cap_terms`, raw.cap_terms),
      dispute: parseDispute(file, `${where}.dispute`, raw.dispute),
    }]
  })

  const changes = parseChanges(file, data.upcoming_changes)
  const notices = parseNotices(file, data.card_notices)

  return { bank, bank_slug: bankSlug, checked_on: checkedOn, summary, sample: data.sample === true, cards, transfers, upcoming_changes: changes, card_notices: notices }
}

function parseGroup(file: string, where: string, value: unknown): 'A' | 'B' | null {
  if (value === null || value === undefined) return null
  if (value !== 'A' && value !== 'B') fail(file, `${where} must be "A", "B" or null`)
  return value
}

function requireDate(file: string, where: string, value: unknown): string {
  const date = requireString(file, where, value)
  if (!ISO_DATE.test(date)) fail(file, `${where} must be YYYY-MM-DD`)
  return date
}

function optionalPositive(file: string, where: string, value: unknown): number | null {
  return value === null || value === undefined ? null : positive(file, where, value)
}

function parseUpcoming(file: string, where: string, value: unknown): RawUpcoming | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) fail(file, `${where} must be an object`)
  const ratioPoints = optionalPositive(file, `${where}.ratio_points`, value.ratio_points)
  const ratioMiles = optionalPositive(file, `${where}.ratio_miles`, value.ratio_miles)
  const note = optionalText(file, `${where}.note`, value.note)
  if ((ratioPoints === null) !== (ratioMiles === null)) fail(file, `${where} needs both ratio_points and ratio_miles, or neither`)
  // A row the notice does not clearly cover gets the notice's wording instead of a rate.
  if (ratioPoints === null && !note) fail(file, `${where} has no new rate, so it needs a note`)
  return {
    change_id: requireString(file, `${where}.change_id`, value.change_id),
    effective: requireDate(file, `${where}.effective`, value.effective),
    ratio_points: ratioPoints,
    ratio_miles: ratioMiles,
    cap: optionalText(file, `${where}.cap`, value.cap),
    note,
    cap_terms: parseCapTerms(file, `${where}.cap_terms`, value.cap_terms),
  }
}

const CAP_PERIODS = ['year', 'month', 'transaction', 'transaction_or_year'] as const
const CAP_COUNTS = ['card_points', 'programme_units'] as const

/** Structured caps, written by the build from the cap text. Null: none stated; []: no maximum. */
export function parseCapTerms(file: string, where: string, value: unknown): RawCapTerm[] | null {
  if (value === null || value === undefined) return null
  if (!Array.isArray(value)) fail(file, `${where} must be an array or null`)
  return value.map((c, i) => {
    const w = `${where}[${i}]`
    if (!isRecord(c)) fail(file, `${w} must be an object`)
    const amount = positive(file, `${w}.amount`, c.amount)
    if (!Number.isInteger(amount)) fail(file, `${w}.amount must be a whole number`)
    const counts = c.counts as RawCapTerm['counts']
    if (!CAP_COUNTS.includes(counts)) fail(file, `${w}.counts must be one of ${CAP_COUNTS.join(', ')}`)
    const period = c.period as RawCapTerm['period']
    if (!CAP_PERIODS.includes(period)) fail(file, `${w}.period must be one of ${CAP_PERIODS.join(', ')}`)
    if (typeof c.shared !== 'boolean') fail(file, `${w}.shared must be true or false`)
    const sharedWith = optionalText(file, `${w}.shared_with`, c.shared_with)
    if (c.shared && !sharedWith) fail(file, `${w} is shared, so it must say what it is shared with`)
    return {
      amount,
      unit: requireString(file, `${w}.unit`, c.unit),
      counts,
      period,
      per: optionalText(file, `${w}.per`, c.per),
      shared: c.shared,
      shared_with: sharedWith,
      group: parseGroup(file, `${w}.group`, c.group),
    }
  })
}

function parseCardStatus(file: string, where: string, value: unknown): RawCardStatus | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) fail(file, `${where} must be an object`)
  if (value.confidence !== 'reported' && value.confidence !== 'disputed') fail(file, `${where}.confidence must be "reported" or "disputed"`)
  const sides = parseDispute(file, where, { id: 'status', question: null, sides: value.sources })
  return { text: requireString(file, `${where}.text`, value.text), short: requireString(file, `${where}.short`, value.short), confidence: value.confidence, sources: sides?.sides ?? [] }
}

/** Each side of a disagreement, with named, linked and dated claims. */
export function parseDispute(file: string, where: string, value: unknown): Dispute | null {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) fail(file, `${where} must be an object`)
  if (!Array.isArray(value.sides) || value.sides.length === 0) fail(file, `${where}.sides must list at least one side`)
  return {
    id: requireString(file, `${where}.id`, value.id),
    question: optionalText(file, `${where}.question`, value.question),
    sides: value.sides.map((side, i) => {
      const w = `${where}.sides[${i}]`
      if (!isRecord(side)) fail(file, `${w} must be an object`)
      if (!Array.isArray(side.claims) || side.claims.length === 0) fail(file, `${w}.claims must list at least one claim`)
      return {
        label: requireString(file, `${w}.label`, side.label),
        claims: side.claims.map((c, j) => {
          const cw = `${w}.claims[${j}]`
          if (!isRecord(c)) fail(file, `${cw} must be an object`)
          const quote = optionalText(file, `${cw}.quote`, c.quote)
          const note = optionalText(file, `${cw}.note`, c.note)
          if (!quote && !note) fail(file, `${cw} needs a quote or a note`)
          if (c.date_is !== 'published' && c.date_is !== 'checked') fail(file, `${cw}.date_is must be "published" or "checked"`)
          return {
            source_name: requireString(file, `${cw}.source_name`, c.source_name),
            url: requireUrl(file, `${cw}.url`, c.url),
            date: requireDate(file, `${cw}.date`, c.date),
            date_is: c.date_is,
            quote,
            note,
          }
        }),
      }
    }),
  }
}

function toCapTerms(raw: RawCapTerm[] | null | undefined): CapTerm[] | null {
  if (raw == null) return null
  return raw.map((c) => ({ amount: c.amount, unit: c.unit, counts: c.counts, period: c.period, per: c.per, shared: c.shared, sharedWith: c.shared_with, group: c.group }))
}

function parseChanges(file: string, value: unknown): RawChange[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) fail(file, 'upcoming_changes must be an array')
  return value.map((c, i) => {
    const w = `upcoming_changes[${i}]`
    if (!isRecord(c)) fail(file, `${w} must be an object`)
    if (!Array.isArray(c.card_slugs) || c.card_slugs.length === 0) fail(file, `${w}.card_slugs must list at least one card`)
    const group = parseGroup(file, `${w}.group`, c.group)
    if (!group) fail(file, `${w}.group must be "A" or "B"`)
    const confidence = c.confidence as Confidence
    if (confidence !== 'official') fail(file, `${w}.confidence must be official: only a bank's own notice can announce a change`)
    return {
      id: requireString(file, `${w}.id`, c.id),
      effective: requireDate(file, `${w}.effective`, c.effective),
      card_slugs: c.card_slugs.map((s, j) => requireString(file, `${w}.card_slugs[${j}]`, s)),
      group,
      old_ratio_points: positive(file, `${w}.old_ratio_points`, c.old_ratio_points),
      old_ratio_miles: positive(file, `${w}.old_ratio_miles`, c.old_ratio_miles),
      new_ratio_points: positive(file, `${w}.new_ratio_points`, c.new_ratio_points),
      new_ratio_miles: positive(file, `${w}.new_ratio_miles`, c.new_ratio_miles),
      new_cap: optionalText(file, `${w}.new_cap`, c.new_cap),
      confidence,
      source_name: requireString(file, `${w}.source_name`, c.source_name),
      source_url: requireUrl(file, `${w}.source_url`, c.source_url),
      source_quote: requireString(file, `${w}.source_quote`, c.source_quote),
    }
  })
}

const NOTICE_KINDS = ['transfer', 'fee', 'pooling'] as const

function parseNotices(file: string, value: unknown): RawCardNotice[] {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) fail(file, 'card_notices must be an array')
  return value.map((n, i) => {
    const w = `card_notices[${i}]`
    if (!isRecord(n)) fail(file, `${w} must be an object`)
    if (!Array.isArray(n.card_slugs) || n.card_slugs.length === 0) fail(file, `${w}.card_slugs must list at least one card`)
    const kind = n.kind as RawCardNotice['kind']
    if (!NOTICE_KINDS.includes(kind)) fail(file, `${w}.kind must be one of ${NOTICE_KINDS.join(', ')}`)
    return {
      card_slugs: n.card_slugs.map((s, j) => requireString(file, `${w}.card_slugs[${j}]`, s)),
      effective: requireDate(file, `${w}.effective`, n.effective),
      kind,
      text: requireString(file, `${w}.text`, n.text),
      source_name: requireString(file, `${w}.source_name`, n.source_name),
      source_url: requireUrl(file, `${w}.source_url`, n.source_url),
    }
  })
}

const DIGIT = /\d/

/** Checks one guide file. Prose may not contain digits: every number comes from the bank data. */
export function parseGuideFile(file: string, data: unknown, imageKeys: readonly string[]): GuideFile {
  if (!isRecord(data)) fail(file, 'must be a JSON object')
  const prose = (where: string, value: unknown) => {
    const text = requireString(file, where, value)
    // {{date:<change-id>}} is filled from the data, so its digits do not count.
    // Tokens ({{date:...}}, {{miles:...}}: see calc/prose.ts) are filled from the data, so their digits do not count.
    if (DIGIT.test(text.replace(/\{\{[^}]*\}\}/g, ''))) {
      fail(file, `${where} contains a number. Numbers must come from the bank data, not the prose.`)
    }
    return text
  }
  const slug = requireSlug(file, 'slug', data.slug)
  const image = requireString(file, 'image', data.image)
  if (!imageKeys.includes(image)) fail(file, `image "${image}" is not in the photo library`)
  if (!Array.isArray(data.intro) || data.intro.length === 0) fail(file, 'intro must have at least one paragraph')
  if (!Array.isArray(data.picks) || data.picks.length === 0) fail(file, 'picks must have at least one pick')
  const outro = data.outro === undefined ? [] : data.outro
  if (!Array.isArray(outro)) fail(file, 'outro must be an array of paragraphs')
  const order = data.order === undefined ? 'editorial' : data.order
  if (order !== 'editorial' && order !== 'best_rate') fail(file, 'order must be "editorial" or "best_rate"')
  const pickHeading = data.pick_heading === undefined ? 'card' : data.pick_heading
  if (pickHeading !== 'card' && pickHeading !== 'program') fail(file, 'pick_heading must be "card" or "program"')

  return {
    slug,
    title: prose('title', data.title),
    dek: prose('dek', data.dek),
    category: requireString(file, 'category', data.category),
    image,
    sample: data.sample === true,
    order,
    pick_heading: pickHeading,
    intro: data.intro.map((p, i) => prose(`intro[${i}]`, p)),
    outro: outro.map((p, i) => prose(`outro[${i}]`, p)),
    picks: data.picks.map((raw, i) => {
      if (!isRecord(raw)) fail(file, `picks[${i}] must be an object`)
      return {
        card: requireString(file, `picks[${i}].card`, raw.card),
        program: requireString(file, `picks[${i}].program`, raw.program),
        label: prose(`picks[${i}].label`, raw.label),
        body: prose(`picks[${i}].body`, raw.body),
      }
    }),
  }
}

/** Programme units per card point. Higher is better for the cardholder. */
export function milesPerPoint(t: Pick<Transfer, 'ratioPoints' | 'ratioMiles'>): number {
  return t.ratioMiles / t.ratioPoints
}

/** Programme units you get for `points` card points, rounded down. */
export function convert(points: number, t: Pick<Transfer, 'ratioPoints' | 'ratioMiles'>): number {
  return Math.floor((points * t.ratioMiles) / t.ratioPoints + 1e-9)
}

export function unitFor(kind: ProgramKind): string {
  return kind === 'airline' ? 'miles' : 'points'
}

const IN_NUMBER = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

/** Indian digit grouping: 100000 -> "1,00,000". */
export function formatNumberIN(n: number): string {
  return IN_NUMBER.format(n)
}

export function ratioLabel(t: Pick<Transfer, 'ratioPoints' | 'ratioMiles'>): string {
  return `${formatNumberIN(t.ratioPoints)} : ${formatNumberIN(t.ratioMiles)}`
}

/** A date that guide prose takes from an announced change: {{date:axis-atlas-2027-group-a}}. */
const DATE_TOKEN = /\{\{date:([a-z0-9-]+)\}\}/g

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2027-01-01" -> "1 January 2027". */
export function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS_LONG[m - 1]} ${y}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-12-10" -> "10 Dec 2026" (no time zone surprises). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

export function latestDate(dates: string[]): string | null {
  return dates.length === 0 ? null : [...dates].sort().at(-1) ?? null
}

/**
 * Evidence tier: 0 = the bank's own page (official or partly confirmed),
 * 1 = reported by named trackers, 2 = sources disagree.
 */
export function tierOf(t: Pick<Transfer, 'confidence'>): 0 | 1 | 2 {
  if (t.confidence === 'reported') return 1
  if (t.confidence === 'disputed') return 2
  return 0
}

/** True when the row may show a headline ratio and a worked example: never for disputed rows or rows with no stated rate. */
export function hasRatio(t: Pick<Transfer, 'confidence' | 'ratioPoints' | 'ratioMiles'>): boolean {
  return t.confidence !== 'disputed' && t.ratioPoints > 0 && t.ratioMiles > 0
}

/** True for rows confirmed on the bank's own page. */
export function isBankConfirmed(t: Pick<Transfer, 'confidence'>): boolean {
  return tierOf(t) === 0
}

/** Bank-confirmed and with a stated rate: the only rows that can be "the best rate". */
function rankable(t: Transfer): boolean {
  return isBankConfirmed(t) && hasRatio(t)
}

/**
 * Bank-confirmed rows first, then reported, then disputed. Within a tier,
 * best rate first (disputed rows have no rate), official before partly
 * confirmed, then by name.
 */
export function compareTransfers(a: Transfer, b: Transfer, nameOf: (t: Transfer) => string): number {
  return (
    tierOf(a) - tierOf(b)
    || Number(!hasRatio(a)) - Number(!hasRatio(b))
    || (hasRatio(a) && hasRatio(b) ? milesPerPoint(b) - milesPerPoint(a) : 0)
    || Number(a.confidence !== 'official') - Number(b.confidence !== 'official')
    || nameOf(a).localeCompare(nameOf(b))
  )
}

/** Sort key for programme names: "The British Airways Club" files under B. */
export function programSortName(name: string): string {
  return name.replace(/^the\s+/i, '')
}

/** Orders items by a list of slugs; unlisted items keep their incoming order after the listed ones. */
function byOrder<T>(items: T[], slugOf: (item: T) => string, order: string[] | undefined): T[] {
  const rank = new Map((order ?? []).map((s, i) => [s, i]))
  return items
    .map((item, i) => ({ item, i, r: rank.get(slugOf(item)) ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.item)
}

interface BuildOptions {
  bankFiles: { file: string; data: BankFile }[]
  programs: ProgramRecord[]
  guideFiles: { file: string; data: GuideFile }[]
  site?: SiteFile
  hasArt: (cardSlug: string) => boolean
}

/** Merges bank files, the programme registry and guides into the model every page renders from. */
export function buildModel({ bankFiles, programs: registry, guideFiles, site = {}, hasArt }: BuildOptions): GuideModel {
  const registryBySlug = new Map(registry.map((p) => [p.slug, p]))
  const featured = new Set(site.featured_cards ?? [])

  const cards = new Map<string, Card>()
  const transfers: Transfer[] = []
  const banks = new Map<string, Bank>()
  const notices: CardNotice[] = []
  const idCounts = new Map<string, number>()

  for (const { file, data } of bankFiles) {
    const sample = data.sample === true
    if (banks.has(data.bank_slug)) fail(file, `bank "${data.bank_slug}" has more than one file`)
    banks.set(data.bank_slug, { name: data.bank, slug: data.bank_slug, checkedOn: data.checked_on, summary: data.summary })

    for (const c of data.cards) {
      if (cards.has(c.slug)) fail(file, `card "${c.slug}" is defined more than once`)
      cards.set(c.slug, {
        slug: c.slug,
        name: c.name,
        bank: data.bank,
        bankSlug: data.bank_slug,
        pointsName: c.points_name,
        cardPageUrl: c.card_page_url,
        notes: c.notes ?? '',
        checkedOn: data.checked_on,
        art: hasArt(c.slug) ? `/card-art/${c.slug}.svg` : null,
        featured: featured.has(c.slug),
        status: c.status ?? null,
        sample,
      })
    }

    const changes = new Map((data.upcoming_changes ?? []).map((c) => [c.id, c]))
    for (const c of data.upcoming_changes ?? []) {
      for (const s of c.card_slugs) if (!cards.has(s)) fail(file, `upcoming change "${c.id}" names unknown card "${s}"`)
    }
    for (const n of data.card_notices ?? []) {
      for (const s of n.card_slugs) if (!cards.has(s)) fail(file, `card notice names unknown card "${s}"`)
      notices.push({ cardSlugs: n.card_slugs, effective: n.effective, kind: n.kind, text: n.text, sourceName: n.source_name, sourceUrl: n.source_url })
    }

    data.transfers.forEach((t, rowIndex) => {
      if (t.confidence === 'unverified') return
      let upcoming: Transfer['upcoming'] = null
      if (t.upcoming) {
        const change = changes.get(t.upcoming.change_id)
        if (!change) fail(file, `transfers[${rowIndex}].upcoming names unknown change "${t.upcoming.change_id}"`)
        if (change.effective !== t.upcoming.effective) fail(file, `transfers[${rowIndex}].upcoming.effective does not match change "${change.id}"`)
        if (!t.card_slugs.every((s) => change.card_slugs.includes(s))) fail(file, `transfers[${rowIndex}] has cards that change "${change.id}" does not cover`)
        upcoming = {
          effective: change.effective,
          ratioPoints: t.upcoming.ratio_points,
          ratioMiles: t.upcoming.ratio_miles,
          cap: t.upcoming.cap,
          capTerms: toCapTerms(t.upcoming.cap_terms),
          note: t.upcoming.note,
          sourceName: change.source_name,
          sourceUrl: change.source_url,
          sourceQuote: change.source_quote,
        }
      }
      const program = registryBySlug.get(t.program_slug)
      if (!program) fail(file, `transfers[${rowIndex}] names programme "${t.program_slug}", which is not in programs.json`)
      if (program.kind !== t.program_kind) {
        fail(file, `transfers[${rowIndex}] lists "${program.name}" as ${t.program_kind}, but programs.json says ${program.kind}`)
      }
      const offer = t.offer_ratio_points && t.offer_ratio_miles
        ? { ratioPoints: t.offer_ratio_points, ratioMiles: t.offer_ratio_miles, sourceQuote: t.offer_source_quote ?? null }
        : null

      for (const cardSlug of t.card_slugs) {
        const card = cards.get(cardSlug)
        if (!card || card.bankSlug !== data.bank_slug) {
          fail(file, `transfer to "${program.name}" names unknown card "${cardSlug}"`)
        }
        // A card can have more than one row for a programme (a standard rate and an offer, say).
        const baseId = `${cardSlug}--${program.slug}`
        const n = (idCounts.get(baseId) ?? 0) + 1
        idCounts.set(baseId, n)
        transfers.push({
          id: n === 1 ? baseId : `${baseId}--${n}`,
          rowId: `${data.bank_slug}#${rowIndex}`,
          cardSlug,
          bankSlug: data.bank_slug,
          programSlug: program.slug,
          program: program.name,
          programKind: program.kind,
          programNameInSource: t.program_name_in_source ?? null,
          ratioPoints: t.ratio_points,
          ratioMiles: t.ratio_miles,
          minTransfer: t.min_transfer,
          cap: t.cap,
          capTerms: toCapTerms(t.cap_terms),
          dispute: t.dispute ?? null,
          fee: t.fee,
          transferTime: t.transfer_time,
          conditions: t.conditions,
          sourceUrl: t.source_url,
          sourceQuote: t.source_quote,
          confidence: t.confidence,
          sourceName: t.source_name ?? null,
          sourceDate: t.source_date ?? null,
          corroborating: t.corroborating_sources ?? [],
          stale: t.stale === true,
          details: t.details ?? null,
          offer,
          group: t.group ?? null,
          upcoming,
          checkedOn: data.checked_on,
          sample,
        })
      }
    })
  }

  for (const slug of featured) {
    if (!cards.has(slug)) throw new GuideDataError(`site.json: featured card "${slug}" is not in any bank file`)
  }

  // Programmes come from the registry; only those with a transfer get a page.
  const usedPrograms = new Set(transfers.map((t) => t.programSlug))
  const programList: Program[] = registry
    .filter((p) => usedPrograms.has(p.slug))
    .map((p) => ({ slug: p.slug, name: p.name, shortName: p.short_name, operator: p.operator, kind: p.kind, alliance: p.alliance, aliases: p.aliases }))
    .sort((a, b) => programSortName(a.name).localeCompare(programSortName(b.name)))

  const bankList = byOrder(
    [...banks.values()].sort((a, b) => a.name.localeCompare(b.name)),
    (b) => b.slug,
    site.bank_order,
  )
  const bankRank = new Map(bankList.map((b, i) => [b.slug, i]))
  // Bank order, then featured cards in site.json order, then the data file's order.
  const cardList = byOrder([...cards.values()], (c) => c.slug, site.featured_cards)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (bankRank.get(a.c.bankSlug) ?? 0) - (bankRank.get(b.c.bankSlug) ?? 0) || a.i - b.i)
    .map((x) => x.c)

  const byCardProgram = new Map<string, Transfer[]>()
  for (const t of transfers) {
    const key = `${t.cardSlug}--${t.programSlug}`
    byCardProgram.set(key, [...(byCardProgram.get(key) ?? []), t])
  }

  const changeDates = new Map(bankFiles.flatMap(({ data }) => (data.upcoming_changes ?? []).map((c) => [c.id, c.effective] as const)))

  const guides: Guide[] = guideFiles.map(({ file, data }) => {
    const fill = (text: string) => text.replace(DATE_TOKEN, (_, id: string) => {
      const date = changeDates.get(id)
      if (!date) fail(file, `{{date:${id}}} names no announced change`)
      return formatDateLong(date)
    })
    const resolved = data.picks.flatMap((p) => {
      const card = cards.get(p.card)
      if (!card) fail(file, `pick names unknown card "${p.card}"`)
      if (!registryBySlug.has(p.program)) fail(file, `pick names unknown programme "${p.program}"`)
      // With several rows for one card and programme, the pick uses the best-evidenced one.
      const transfer = [...(byCardProgram.get(`${p.card}--${p.program}`) ?? [])].sort((a, b) => compareTransfers(a, b, (t) => t.id))[0]
      // A pick whose transfer is unverified or missing is not shown.
      return transfer ? [{ input: p, card, transfer }] : []
    })
    if (data.order === 'best_rate') {
      // Bank-confirmed rows rank above reported ones; disputed rows go last.
      // Array.prototype.sort is stable, so equal rates keep the file order.
      resolved.sort((a, b) => tierOf(a.transfer) - tierOf(b.transfer)
        || Number(!hasRatio(a.transfer)) - Number(!hasRatio(b.transfer))
        || (hasRatio(a.transfer) && hasRatio(b.transfer) ? milesPerPoint(b.transfer) - milesPerPoint(a.transfer) : 0))
    }
    // Only bank-confirmed rows can be called the best rate, and only when every
    // pick goes to the same programme: a mile in one programme is not a mile in another.
    const confirmed = resolved.filter((r) => rankable(r.transfer))
    const best = Math.max(...confirmed.map((r) => milesPerPoint(r.transfer)))
    const oneProgramme = new Set(resolved.map((r) => r.transfer.programSlug)).size === 1
    const picks: GuidePick[] = resolved.map((r, i) => ({
      rank: i + 1,
      label: fill(r.input.label),
      body: fill(r.input.body),
      card: r.card,
      transfer: r.transfer,
      bestRatio: oneProgramme && rankable(r.transfer) && milesPerPoint(r.transfer) === best,
    }))
    return {
      slug: data.slug,
      title: fill(data.title),
      dek: fill(data.dek),
      category: data.category,
      image: data.image,
      sample: data.sample === true || picks.some((p) => p.transfer.sample || p.card.sample),
      pickHeading: data.pick_heading ?? 'card',
      intro: data.intro.map(fill),
      outro: (data.outro ?? []).map(fill),
      picks,
      checkedOn: latestDate(picks.map((p) => p.transfer.checkedOn)),
    }
  }).filter((g) => g.picks.length > 0)

  const guideList = byOrder([...guides].sort((a, b) => a.title.localeCompare(b.title)), (g) => g.slug, site.guide_order)

  const hasSample = cardList.some((c) => c.sample)
    || transfers.some((t) => t.sample)
    || guideList.some((g) => g.sample)

  return {
    cards: cardList,
    transfers,
    programs: programList,
    guides: guideList,
    banks: bankList.filter((b) => cardList.some((c) => c.bankSlug === b.slug)),
    notices: notices.sort((a, b) => a.effective.localeCompare(b.effective)),
    hasSample,
  }
}

export function transfersForCard(model: GuideModel, cardSlug: string): Transfer[] {
  const name = (t: Transfer) => programSortName(t.program)
  return model.transfers
    .filter((t) => t.cardSlug === cardSlug)
    .sort((a, b) => (a.programKind === b.programKind ? compareTransfers(a, b, name) : a.programKind === 'airline' ? -1 : 1))
}

export function transfersForProgram(model: GuideModel, programSlug: string): Transfer[] {
  const cardName = new Map(model.cards.map((c) => [c.slug, c.name]))
  const name = (t: Transfer) => cardName.get(t.cardSlug) ?? t.cardSlug
  return model.transfers.filter((t) => t.programSlug === programSlug).sort((a, b) => compareTransfers(a, b, name))
}

/**
 * Transfers grouped by the data row they came from, in the order given. Cards
 * that share every term (rate, cap, source) share a row, so a programme page
 * can show "Axis Magnus, Axis Reserve" once instead of twice.
 */
export function groupByRow(transfers: Transfer[]): Transfer[][] {
  const groups = new Map<string, Transfer[]>()
  for (const t of transfers) groups.set(t.rowId, [...(groups.get(t.rowId) ?? []), t])
  return [...groups.values()]
}

export function guidesForCard(model: GuideModel, cardSlug: string): Guide[] {
  return model.guides.filter((g) => g.picks.some((p) => p.card.slug === cardSlug))
}

export function guidesForProgram(model: GuideModel, programSlug: string): Guide[] {
  return model.guides.filter((g) => g.picks.some((p) => p.transfer.programSlug === programSlug))
}

/** "mile"/"miles" for airlines, "point"/"points" for hotels. */
export function unitWord(kind: ProgramKind, n: number): string {
  const plural = unitFor(kind)
  return n === 1 ? plural.slice(0, -1) : plural
}

function singular(name: string): string {
  return name.endsWith('s') ? name.slice(0, -1) : name
}

/** "2 Reward Points become 1 mile". */
export function describeRatio(t: Pick<Transfer, 'ratioPoints' | 'ratioMiles' | 'programKind'>, pointsName: string): string {
  if (!(t.ratioPoints > 0 && t.ratioMiles > 0)) return 'Rate not stated'
  const pts = t.ratioPoints === 1 ? singular(pointsName) : pointsName
  const verb = t.ratioPoints === 1 ? 'becomes' : 'become'
  return `${formatNumberIN(t.ratioPoints)} ${pts} ${verb} ${formatNumberIN(t.ratioMiles)} ${unitWord(t.programKind, t.ratioMiles)}`
}

/** The amount used in worked examples: one lakh points. */
export const EXAMPLE_POINTS = 100_000

/** "hdfc.bank.in" from a source URL, for link text. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function highest(list: Transfer[]): Transfer | null {
  return list.reduce<Transfer | null>((best, t) => (!best || milesPerPoint(t) > milesPerPoint(best) ? t : best), null)
}

/**
 * Best (highest) programme units per card point among rows in the Confirmed
 * tier only: read on the bank's own page with nothing left unsettled. Partly
 * confirmed rows never count as "confirmed". Null when there are none.
 */
export function bestTransfer(transfers: Transfer[]): Transfer | null {
  return highest(transfers.filter((t) => t.confidence === 'official' && hasRatio(t)))
}

/** Best reported rate, for cards with no bank-confirmed rows (shown labelled "reported"). */
export function bestReportedTransfer(transfers: Transfer[]): Transfer | null {
  return highest(transfers.filter((t) => t.confidence === 'reported' && hasRatio(t)))
}

export type RateTier = 'official' | 'official_partial' | 'reported'

/**
 * The best rate from the strongest tier the rows have: Confirmed if any row is
 * confirmed, else Partly confirmed, else Reported. Disputed rows never count.
 */
export function bestByTier(transfers: Transfer[]): { tier: RateTier; transfer: Transfer } | null {
  for (const tier of ['official', 'official_partial', 'reported'] as const) {
    const best = highest(transfers.filter((t) => t.confidence === tier && hasRatio(t)))
    if (best) return { tier, transfer: best }
  }
  return null
}

/** "best confirmed rate 1 : 2", "best partly confirmed rate 1 : 1", "best reported rate 5 : 2". */
export function bestRateLabel(best: { tier: RateTier; transfer: Transfer }): string {
  const word = best.tier === 'official' ? 'confirmed' : best.tier === 'official_partial' ? 'partly confirmed' : 'reported'
  return `best ${word} rate ${ratioLabel(best.transfer)}${best.transfer.stale ? ', may be out of date' : ''}`
}

/** The tag that goes with a tier. */
export const TIER_TAG: Record<RateTier, { tone: 'confirmed' | 'partial' | 'reported'; text: string }> = {
  official: { tone: 'confirmed', text: 'Confirmed' },
  official_partial: { tone: 'partial', text: 'Partly confirmed' },
  reported: { tone: 'reported', text: 'Reported' },
}

/** Rows for a worked example: bank-confirmed first, then reported. Disputed rows never get one. */
export function exampleTransfers(transfers: Transfer[]): Transfer[] {
  return transfers.filter(hasRatio).sort((a, b) => tierOf(a) - tierOf(b))
}

type Ratio = Pick<Transfer, 'ratioPoints' | 'ratioMiles'>

/** How many card points a cap lets through at this rate (a cap in miles is converted back). */
export function capInCardPoints(term: CapTerm, ratio: Ratio): number {
  return term.counts === 'card_points' ? term.amount : Math.floor((term.amount * ratio.ratioPoints) / ratio.ratioMiles + 1e-9)
}

/**
 * Caps that limit what one person can move in a period. A per-transaction cap
 * does not: you can make another transfer. "Per transaction or calendar year"
 * is read as the stricter, yearly limit.
 */
function limitsVolume(term: CapTerm): boolean {
  return term.period !== 'transaction'
}

export interface WorkedExample {
  /** Card points that go in: the example amount, or what the cap allows when that is less. */
  points: number
  /** Programme units that come out, rounded down. */
  out: number
  /** The cap that cut the example down, or null when the example fits. */
  cap: CapTerm | null
  /** The example amount asked for, before any cap. */
  asked: number
}

/**
 * What `points` card points become at this rate, within the caps. When a cap
 * allows less than `points`, the example uses what the cap allows, so the
 * figure is one a reader can actually get in that period.
 */
export function workedExample(ratio: Ratio, capTerms: CapTerm[] | null, points = EXAMPLE_POINTS): WorkedExample {
  let limit = points
  let cap: CapTerm | null = null
  for (const term of capTerms ?? []) {
    if (!limitsVolume(term)) continue
    const allowed = capInCardPoints(term, ratio)
    if (allowed < limit) {
      limit = allowed
      cap = term
    }
  }
  return { points: limit, out: convert(limit, ratio), cap, asked: points }
}

/** Today's worked example for a row. */
export function exampleFor(t: Pick<Transfer, 'ratioPoints' | 'ratioMiles' | 'capTerms'>, points = EXAMPLE_POINTS): WorkedExample {
  return workedExample(t, t.capTerms, points)
}

/** The worked example under an announced new rate, with the caps that apply from then. */
export function upcomingExample(t: Pick<Transfer, 'upcoming' | 'capTerms'>, points = EXAMPLE_POINTS): WorkedExample | null {
  const next = upcomingRatio(t)
  if (!next || !t.upcoming) return null
  return workedExample(next, t.upcoming.capTerms ?? t.capTerms, points)
}

/** True when the row states a cap that can limit how much moves in a period. */
export function hasVolumeCap(t: Pick<Transfer, 'capTerms'>): boolean {
  return (t.capTerms ?? []).some(limitsVolume)
}

/** "a year", "a month". */
export function capPeriodWord(period: CapTerm['period']): string {
  if (period === 'month') return 'a month'
  if (period === 'transaction') return 'per transfer'
  return 'a year'
}

/** The cap's unit as the reader knows it: the card's own points name for "points". */
export function capUnit(term: CapTerm, pointsName: string): string {
  if (term.counts === 'programme_units') return term.unit
  return term.unit === 'points' ? pointsName : term.unit
}

/** "Up to 30,000 EDGE Miles a year". */
export function capAmountText(term: CapTerm, pointsName: string): string {
  return `Up to ${formatNumberIN(term.amount)} ${capUnit(term, pointsName)} ${capPeriodWord(term.period)}`
}

/** "Group A cap, shared by all Group A partners", or what else limits the example. */
export function capScopeText(term: CapTerm): string {
  const parts: string[] = []
  if (term.group) parts.push(`Group ${term.group} cap`)
  if (term.shared && term.sharedWith) parts.push(`shared by ${term.sharedWith}`)
  if (term.period === 'transaction_or_year') parts.push('the source says per transaction or calendar year, read here as a yearly limit')
  if (parts.length === 0) return term.counts === 'programme_units' ? 'The programme’s own yearly limit for this route' : 'For this partner only'
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export interface RateStep {
  /** Card points that go in: EXAMPLE_POINTS, or what the cap allows when that is less. */
  points: number
  /** The cap that limits this step, shared by every row on it. */
  cap: CapTerm | null
  /** Programme units from `points` card points. */
  out: number
  ratioPoints: number
  ratioMiles: number
  kind: ProgramKind
  /** True when every row on this step is reported, not bank-confirmed. */
  reported: boolean
  /**
   * The announced change shared by every row on this step: a new rate,
   * "unclear" (the notice covers the group but not clearly these partners), or null.
   */
  upcoming: { effective: string; ratioPoints: number; ratioMiles: number; out: number; points: number; cap: CapTerm | null } | 'unclear' | null
  transfers: Transfer[]
}

function capKey(cap: CapTerm | null): string {
  return cap ? `${cap.amount}:${cap.counts}:${cap.period}:${cap.group ?? ''}:${cap.sharedWith ?? ''}` : '-'
}

/**
 * A card's partners grouped by what one lakh points becomes within their caps,
 * best first: "2,00,000 points: Hilton, IHG, ...", then "60,000 miles (up to
 * 30,000 a year, Group A): Air India, KrisFlyer, ...". Bank-confirmed and
 * reported rows never share a step, nor do rows with different caps or
 * announced changes. Disputed rows and rows with no rate are left out.
 */
export function rateLadder(transfers: Transfer[]): RateStep[] {
  const steps = new Map<string, RateStep>()
  for (const t of transfers) {
    if (!hasRatio(t)) continue
    const reported = !isBankConfirmed(t)
    const next = upcomingRatio(t)
    const nextEx = upcomingExample(t)
    const upcoming: RateStep['upcoming'] = next && nextEx && t.upcoming
      ? { effective: t.upcoming.effective, ...next, out: nextEx.out, points: nextEx.points, cap: nextEx.cap }
      : t.upcoming ? 'unclear' : null
    const upKey = upcoming === null ? '-' : upcoming === 'unclear' ? '?' : `${upcoming.effective}:${upcoming.ratioPoints}:${upcoming.ratioMiles}:${capKey(upcoming.cap)}`
    const ex = exampleFor(t)
    const key = `${t.programKind}|${t.ratioPoints}:${t.ratioMiles}|${reported}|${capKey(ex.cap)}|${upKey}`
    const step = steps.get(key) ?? {
      points: ex.points,
      cap: ex.cap,
      out: ex.out,
      ratioPoints: t.ratioPoints,
      ratioMiles: t.ratioMiles,
      kind: t.programKind,
      reported,
      upcoming,
      transfers: [],
    }
    step.transfers.push(t)
    steps.set(key, step)
  }
  const after = (s: RateStep) => (s.upcoming && s.upcoming !== 'unclear' ? s.upcoming.ratioMiles / s.upcoming.ratioPoints : 0)
  // What a reader can actually get comes first: a capped step sorts by its capped figure.
  return [...steps.values()].sort((a, b) =>
    Number(a.reported) - Number(b.reported)
    || b.out - a.out
    || b.ratioMiles / b.ratioPoints - a.ratioMiles / a.ratioPoints
    || (a.kind === b.kind ? 0 : a.kind === 'airline' ? -1 : 1)
    || after(b) - after(a))
}

/** Summary counts for the home page, worded by tier. Pairs are (card, programme). */
export function evidenceCounts(model: GuideModel) {
  const pairs = (list: Transfer[]) => new Set(list.map((t) => `${t.cardSlug}--${t.programSlug}`)).size
  return {
    bankConfirmed: pairs(model.transfers.filter(isBankConfirmed)),
    reported: pairs(model.transfers.filter((t) => t.confidence === 'reported')),
    disputed: pairs(model.transfers.filter((t) => t.confidence === 'disputed')),
    cards: model.cards.length,
    banks: model.banks.length,
    programs: model.programs.length,
  }
}

/** Today as YYYY-MM-DD. Pages are static, so this is the build date. */
export function todayISO(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** True while an announced change has not yet taken effect (compared with the build date). */
export function isAhead(effective: string, today = todayISO()): boolean {
  return effective > today
}

/** Rows that have an announced new rate (not just the notice's wording). */
export function hasUpcomingRate(t: Pick<Transfer, 'upcoming'>): boolean {
  return t.upcoming !== null && t.upcoming.ratioPoints !== null && t.upcoming.ratioMiles !== null
}

/** The announced rate as a ratio pair, for convert() and ratioLabel(). */
export function upcomingRatio(t: Pick<Transfer, 'upcoming'>): { ratioPoints: number; ratioMiles: number } | null {
  const u = t.upcoming
  return u && u.ratioPoints !== null && u.ratioMiles !== null ? { ratioPoints: u.ratioPoints, ratioMiles: u.ratioMiles } : null
}

export function noticesForCard(model: GuideModel, cardSlug: string): CardNotice[] {
  return model.notices.filter((n) => n.cardSlugs.includes(cardSlug))
}
