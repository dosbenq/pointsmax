// Shapes for the India guide. Bank research arrives as one JSON file per bank
// in src/data/guide/banks/; guides live in src/data/guide/guides/.

/**
 * official          on the bank's own page: shown as fact
 * official_partial  on the bank's own page, some conditions unclear: "Partly confirmed"
 * reported          the bank shows it only after login; named third-party trackers report it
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

/** One bank research file, exactly as the researchers write it. */
export interface BankFile {
  bank: string
  checked_on: string
  /** Fixture data for designing pages. Any sample record turns on the preview ribbon. */
  sample?: boolean
  cards: RawCard[]
  transfers: RawTransfer[]
}

export interface RawCard {
  slug: string
  name: string
  points_name: string
  card_page_url: string
  notes?: string
  sample?: boolean
}

export interface RawTransfer {
  card_slugs: string[]
  program: string
  /** Overrides the slug derived from `program`, so differently spelled names can share one programme page. */
  program_slug?: string
  program_kind: ProgramKind
  ratio_points: number
  ratio_miles: number
  /** A number of card points, or the bank's own wording ("300 EDGE Reward Points per request"). */
  min_transfer: number | string | null
  cap: string | null
  fee: string | null
  transfer_time: string | null
  conditions: string | null
  source_url: string
  source_quote: string | null
  confidence: Confidence
  /** Third-party evidence (reported / disputed rows). */
  source_name?: string | null
  source_date?: string | null
  corroborating_sources?: CorroboratingSource[]
  stale?: boolean
  source_notes?: string | null
  sample?: boolean
}

export interface Card {
  slug: string
  name: string
  bank: string
  bankSlug: string
  pointsName: string
  cardPageUrl: string
  notes: string
  checkedOn: string
  /** Path under /public, or null when we have no art for this card. */
  art: string | null
  sample: boolean
}

/** A transfer the site is allowed to show (never `unverified`). */
export interface Transfer {
  id: string
  cardSlug: string
  programSlug: string
  program: string
  programKind: ProgramKind
  ratioPoints: number
  ratioMiles: number
  minTransfer: number | string | null
  cap: string | null
  fee: string | null
  transferTime: string | null
  conditions: string | null
  sourceUrl: string
  sourceQuote: string | null
  confidence: Exclude<Confidence, 'unverified'>
  /** Name of the third-party source for reported / disputed rows. */
  sourceName: string | null
  sourceDate: string | null
  corroborating: CorroboratingSource[]
  stale: boolean
  sourceNotes: string | null
  checkedOn: string
  sample: boolean
}

export interface Program {
  slug: string
  name: string
  kind: ProgramKind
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
  banks: { name: string; slug: string; checkedOn: string }[]
  hasSample: boolean
}
