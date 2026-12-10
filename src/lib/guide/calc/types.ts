// Types for the slim client bundle (src/data/guide/client.json, written by
// research/build_guide_data.py) and for the calculation engine's results.
// The bundle carries answers only: no quotes, URLs, sources or notes.

/**
 * What the interface shows about a rate:
 *   confirmed    on the bank's own page: no marker at all
 *   reported     not published by the bank (or partly, or possibly out of date): a quiet "Reported" marker
 *   unconfirmed  we could not confirm the route: no ratio and no numbers, ever
 */
export type Tier = 'confirmed' | 'reported' | 'unconfirmed'
export type ProgrammeKind = 'airline' | 'hotel'
export type Group = 'A' | 'B'
export type Ratio = readonly [points: number, miles: number]
/** "today", or an ISO date: the rates after every announced change effective on or before it. */
export type When = 'today' | string

export interface CapTerm {
  amount: number
  /** "EDGE Miles", "points", "miles": what `amount` counts. */
  unit: string
  /** The card's own points, or the programme's miles or points. */
  counts: 'card_points' | 'programme_units'
  /** "transaction_or_year": the bank says "per transaction or calendar year"; the engine reads it as a yearly limit. */
  period: 'year' | 'month' | 'transaction' | 'transaction_or_year'
  per: string | null
  /** True when other partners (or other uses) draw on the same allowance. */
  shared: boolean
  sharedWith: string | null
  group: Group | null
}

export interface MinTerms {
  /** Fewest card points one transfer may move. */
  points: number | null
  /** Points move in steps of this many ("in multiples of 2,000"). */
  multipleOf: number | null
  /** Fewest programme units the programme accepts per transfer. */
  programmeUnits: number | null
  /** Reports disagree on the minimum; this is the higher figure. */
  uncertain: boolean
}

export interface RouteChange {
  id: string
  effective: string
  /** Null when the notice covers the route's group but not clearly this partner: no number after that date. */
  ratio: Ratio | null
  /** Indexes into ClientData.capTerms: the caps from the change date. */
  caps: number[] | null
}

/** One transfer route: a bank's terms from one or more cards to one programme. */
export interface Route {
  id: string
  bank: string
  cards: string[]
  programme: string
  kind: ProgrammeKind
  tier: Tier
  /** Null exactly when the tier is unconfirmed. */
  ratio: Ratio | null
  /** A limited-period offer published alongside the standard rate. The engine uses the standard rate. */
  offer: Ratio | null
  /** Axis partner group. */
  group: Group | null
  /** Indexes into ClientData.capTerms. Null: no cap stated. []: the bank says no maximum. */
  caps: number[] | null
  min: MinTerms | null
  fee: string | null
  time: string | null
  change: RouteChange | null
}

export interface ClientBank {
  slug: string
  name: string
  checkedOn: string
}

export interface ClientCard {
  slug: string
  name: string
  /** The name for sentences and tight spaces ("HDFC Infinia"), from the data build. */
  shortName: string
  bank: string
  pointsName: string
  /** True when public/card-art/<slug>.svg exists. */
  art: boolean
  featured: boolean
  status: { text: string; tier: Exclude<Tier, 'confirmed'> } | null
  /** Whether new applicants can get the card. Never suggest a "closed" card. */
  availability: 'open' | 'closed' | 'invitation'
  /** "reported" when only trackers say the card is closed. */
  availabilityTier: Tier
}

export interface ClientProgramme {
  slug: string
  name: string
  shortName: string
  operator: string
  kind: ProgrammeKind
  alliance: string | null
}

export interface ClientNotice {
  effective: string
  cards: string[]
  kind: 'transfer' | 'fee' | 'pooling'
  text: string
}

export interface ClientData {
  schema: 1
  /** The latest date the rates were checked (site-level "Rates checked" line). */
  checkedOn: string
  banks: ClientBank[]
  cards: ClientCard[]
  programmes: ClientProgramme[]
  capTerms: CapTerm[]
  routes: Route[]
  notices: ClientNotice[]
}

// ---------------------------------------------------------------------------
// Engine results
// ---------------------------------------------------------------------------

/** A volume limit (yearly or monthly) that transfers draw on. Per-transaction caps are not allowances. */
export interface Allowance {
  /** Stable key: transfers with the same id draw on the same allowance. */
  id: string
  amount: number
  unit: string
  counts: CapTerm['counts']
  period: 'year' | 'month'
  /** The bank said "per transaction or calendar year"; read as yearly. */
  readAsYear: boolean
  shared: boolean
  sharedWith: string | null
  group: Group | null
  per: string | null
  /** The card it belongs to, or null for a programme's own limit (shared by every card of the bank). */
  card: string | null
}

export interface AllowanceState {
  allowance: Allowance
  /** Already used this period, before this transfer (in the allowance's own unit). */
  usedBefore: number
  /** What this transfer uses. */
  uses: number
  /** Left after this transfer. */
  remaining: number
}

export type Limit =
  /** An allowance allowed fewer points than asked. `allowed` is in card points. */
  | { kind: 'allowance'; allowanceId: string; allowed: number }
  /** Points move in whole steps (the ratio's block, or the bank's multiple); `dropped` points stay behind. */
  | { kind: 'step'; step: number; dropped: number }
  /** Below the minimum transfer: nothing moves. */
  | { kind: 'minimum'; points: number | null; programmeUnits: number | null }

export type TransferStatus =
  /** Computed. `miles` may still be 0 when a limit stops the transfer. */
  | 'ok'
  /** The card has no route to the programme. */
  | 'no-route'
  /** The route exists but is not confirmed: no numbers. */
  | 'unconfirmed'
  /** After an announced change that covers the route's group but does not clearly name this partner: no numbers. */
  | 'unclear'

export interface TransferResult {
  status: TransferStatus
  card: string
  programme: string
  route: Route | null
  tier: Tier | null
  when: When
  /** True when the rate comes from an announced change. */
  changed: boolean
  ratio: Ratio | null
  /** Points asked to move. */
  asked: number
  /** Points that actually move. */
  pointsUsed: number
  /** Programme units that arrive. */
  miles: number
  /** Everything that cut `asked` down, in the order applied. */
  limits: Limit[]
  /** Each yearly or monthly allowance the transfer draws on. */
  allowances: AllowanceState[]
  /** How many transfers it takes (more than one when a per-transaction cap applies). */
  transactions: number
}

/** Used amount per allowance id, in the allowance's own unit. Immutable: functions return a new ledger. */
export type Ledger = Readonly<Record<string, number>>
