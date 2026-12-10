// Shapes for the India guide. The data files are written by
// research/build_guide_data.py: one file per bank in src/data/guide/banks/ and
// the programme registry in src/data/guide/programs.json. Guides live in
// src/data/guide/guides/, and site-side choices (which cards lead, guide order)
// in src/data/guide/site.json.

/**
 * official          on the bank's own page: shown as fact
 * official_partial  on the bank's own page, some conditions unclear: "Partly confirmed"
 * reported          the bank shows it only after login (or not at all); named trackers report it
 * disputed          sources disagree: shown as "Sources disagree", never with a headline ratio
 * unverified        never shown
 */
export type Confidence = 'official' | 'official_partial' | 'reported' | 'disputed' | 'unverified'
export type ProgramKind = 'airline' | 'hotel'

export interface CorroboratingSource {
  name: string
  url: string
  date: string | null
  quote: string | null
}

/** One entry of src/data/guide/programs.json. */
export interface ProgramRecord {
  slug: string
  name: string
  short_name: string
  operator: string
  kind: ProgramKind
  alliance: string | null
  aliases: string[]
}

/** One bank file, exactly as the build writes it. */
export interface BankFile {
  bank: string
  bank_slug: string
  checked_on: string
  summary: string
  /** Fixture data for designing pages. Turns on the preview ribbon. */
  sample?: boolean
  cards: RawCard[]
  transfers: RawTransfer[]
  upcoming_changes?: RawChange[]
  card_notices?: RawCardNotice[]
}

export interface RawCard {
  slug: string
  name: string
  points_name: string
  /** Null when no bank page for the card was found (tracker-only cards). */
  card_page_url: string | null
  notes?: string
  /** Availability that sources report and the bank has not announced (Atlas: closed to new applicants). */
  status?: RawCardStatus | null
}

export interface RawCardStatus {
  text: string
  /** For card lists: "reported closed to new applicants". */
  short: string
  confidence: 'reported' | 'disputed'
  sources: Dispute['sides']
}

export interface RawTransfer {
  card_slugs: string[]
  /** Canonical programme name. The page uses the registry's name for `program_slug`. */
  program: string
  program_slug: string
  program_kind: ProgramKind
  /** The programme's name exactly as the source spelled it. */
  program_name_in_source?: string | null
  ratio_points: number
  ratio_miles: number
  /** A number of card points, or the bank's own wording ("500 EDGE Miles"). */
  min_transfer: number | string | null
  cap: string | null
  fee: string | null
  transfer_time: string | null
  conditions: string | null
  source_url: string
  source_quote: string | null
  confidence: Confidence
  source_name?: string | null
  source_date?: string | null
  corroborating_sources?: CorroboratingSource[]
  stale?: boolean
  /** Everything else the research recorded about this row. Long; shown folded. */
  details?: string | null
  /** A limited-period offer ratio published alongside the standard one (Axis IndiGo). */
  offer_ratio_points?: number | null
  offer_ratio_miles?: number | null
  offer_source_quote?: string | null
  /** Axis partner group, which sets the yearly cap the row draws on. */
  group?: 'A' | 'B' | null
  /** An announced change that covers this row, from `upcoming_changes` in the same file. */
  upcoming?: RawUpcoming | null
  /**
   * `cap` as numbers, written by the build from the cap text: null when no cap
   * is stated, [] when the source says there is no maximum.
   */
  cap_terms?: RawCapTerm[] | null
  /** Where named sources disagree about this row: each side and who says what. */
  dispute?: Dispute | null
}

export interface DisputeClaim {
  source_name: string
  url: string
  date: string
  /** "published": the source's own date; "checked": the day the page was read. */
  date_is: 'published' | 'checked'
  /** The source's own words, 30 words or fewer. */
  quote: string | null
  /** What the page shows, in our words, where the point is an absence or a table entry. */
  note: string | null
}

export interface Dispute {
  id: string
  question: string | null
  sides: { label: string; claims: DisputeClaim[] }[]
}

/** One limit on a transfer, in structured form. */
export interface RawCapTerm {
  amount: number
  /** "EDGE Miles", "points", "miles": what `amount` counts. */
  unit: string
  /** The card's own points, or the programme's miles or points. */
  counts: 'card_points' | 'programme_units'
  /** "transaction_or_year": the source says "per transaction or calendar year" without saying which. */
  period: 'year' | 'month' | 'transaction' | 'transaction_or_year'
  per: string | null
  /** True when other partners (or other uses) draw on the same allowance. */
  shared: boolean
  shared_with: string | null
  group: 'A' | 'B' | null
}

export interface RawUpcoming {
  change_id: string
  effective: string
  /** Null when the notice covers the row's group but not clearly this partner: see `note`. */
  ratio_points: number | null
  ratio_miles: number | null
  cap: string | null
  note: string | null
  /** The caps that apply from the change date: the new cap, or today's when the notice keeps it. */
  cap_terms?: RawCapTerm[] | null
}

/** A bank's announced change to transfer rates, effective on a future date. */
export interface RawChange {
  id: string
  effective: string
  card_slugs: string[]
  group: 'A' | 'B'
  old_ratio_points: number
  old_ratio_miles: number
  new_ratio_points: number
  new_ratio_miles: number
  new_cap: string | null
  confidence: Confidence
  source_name: string
  source_url: string
  source_quote: string
}

/** A dated change to a card announced by the bank: rates, fees or pooling. */
export interface RawCardNotice {
  card_slugs: string[]
  effective: string
  kind: 'transfer' | 'fee' | 'pooling'
  text: string
  source_name: string
  source_url: string
}

/** Optional site-side ordering hints. Never written by the research build. */
export interface SiteFile {
  /** Bank slugs in display order. Banks not listed follow, by name. */
  bank_order?: string[]
  /** Card slugs that lead their bank's list, in order: the cards people actually hold. */
  featured_cards?: string[]
  /** Guide slugs in display order. Guides not listed follow, by title. */
  guide_order?: string[]
}

export interface Bank {
  name: string
  slug: string
  checkedOn: string
  summary: string
}

export interface Card {
  slug: string
  name: string
  bank: string
  bankSlug: string
  pointsName: string
  cardPageUrl: string | null
  notes: string
  checkedOn: string
  /** Path under /public, or null when we have no art for this card. */
  art: string | null
  /** Listed in site.json as one of the cards people actually hold. */
  featured: boolean
  /** Availability reported by sources, not announced by the bank. */
  status: RawCardStatus | null
  sample: boolean
}

export interface CapTerm {
  amount: number
  unit: string
  counts: 'card_points' | 'programme_units'
  period: 'year' | 'month' | 'transaction' | 'transaction_or_year'
  per: string | null
  shared: boolean
  sharedWith: string | null
  group: 'A' | 'B' | null
}

export interface Upcoming {
  effective: string
  ratioPoints: number | null
  ratioMiles: number | null
  cap: string | null
  /** Caps from the change date (today's when the notice keeps them). */
  capTerms: CapTerm[] | null
  note: string | null
  sourceName: string
  sourceUrl: string
  sourceQuote: string
}

export interface CardNotice {
  cardSlugs: string[]
  effective: string
  kind: 'transfer' | 'fee' | 'pooling'
  text: string
  sourceName: string
  sourceUrl: string
}

export interface Offer {
  ratioPoints: number
  ratioMiles: number
  sourceQuote: string | null
}

/** A transfer the site is allowed to show (never `unverified`), for one card. */
export interface Transfer {
  id: string
  /** The data row this came from. Cards that share every term share a row. */
  rowId: string
  cardSlug: string
  bankSlug: string
  programSlug: string
  /** The registry's canonical programme name. */
  program: string
  programKind: ProgramKind
  programNameInSource: string | null
  ratioPoints: number
  ratioMiles: number
  minTransfer: number | string | null
  cap: string | null
  /** The cap as numbers: null when none is stated, [] when the source says there is no maximum. */
  capTerms: CapTerm[] | null
  /** Each side of a disagreement between sources, with who says what. */
  dispute: Dispute | null
  fee: string | null
  transferTime: string | null
  conditions: string | null
  sourceUrl: string
  sourceQuote: string | null
  confidence: Exclude<Confidence, 'unverified'>
  /** Who published the source: the bank for bank rows, the tracker for reported ones. */
  sourceName: string | null
  sourceDate: string | null
  corroborating: CorroboratingSource[]
  stale: boolean
  details: string | null
  offer: Offer | null
  group: 'A' | 'B' | null
  /** A dated change the bank has announced for this row. */
  upcoming: Upcoming | null
  checkedOn: string
  sample: boolean
}

export interface Program {
  slug: string
  name: string
  shortName: string
  operator: string
  kind: ProgramKind
  alliance: string | null
  aliases: string[]
}

export interface GuidePickInput {
  card: string
  program: string
  label: string
  body: string
}

export interface GuideFile {
  slug: string
  title: string
  dek: string
  category: string
  image: string
  sample?: boolean
  /**
   * "best_rate": picks are ranked by programme units per card point, best first
   * (ties keep the file order). "editorial" (default): the file order is the ranking.
   */
  order?: 'editorial' | 'best_rate'
  /** What each pick's headline names: the card (default) or the programme, for guides about one card. */
  pick_heading?: 'card' | 'program'
  intro: string[]
  picks: GuidePickInput[]
  outro?: string[]
}

export interface GuidePick {
  rank: number
  label: string
  body: string
  card: Card
  transfer: Transfer
  /** True for the pick(s) with the most programme units per card point in this guide. */
  bestRatio: boolean
}

export interface Guide {
  slug: string
  title: string
  dek: string
  category: string
  image: string
  sample: boolean
  pickHeading: 'card' | 'program'
  intro: string[]
  outro: string[]
  picks: GuidePick[]
  /** Latest checked-on date among the transfers this guide uses. */
  checkedOn: string | null
}

export interface GuideModel {
  cards: Card[]
  transfers: Transfer[]
  programs: Program[]
  guides: Guide[]
  banks: Bank[]
  /** Dated changes banks have announced, soonest first. */
  notices: CardNotice[]
  hasSample: boolean
}
