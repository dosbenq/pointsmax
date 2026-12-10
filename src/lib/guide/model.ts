// Pure helpers for the India guide: validation, merging bank files, ranking
// and number formatting. No file system access here (see load.ts).

import type {
  BankFile,
  Card,
  Confidence,
  Guide,
  GuideFile,
  GuideModel,
  GuidePick,
  Program,
  ProgramKind,
  RawCard,
  RawTransfer,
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

function positive(file: string, where: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    fail(file, `${where} must be a positive number`)
  }
  return value
}

/** Checks one bank research file and returns it typed. Throws GuideDataError on any problem. */
export function parseBankFile(file: string, data: unknown): BankFile {
  if (!isRecord(data)) fail(file, 'must be a JSON object')
  const bank = requireString(file, 'bank', data.bank)
  const checkedOn = requireString(file, 'checked_on', data.checked_on)
  if (!ISO_DATE.test(checkedOn)) fail(file, 'checked_on must be YYYY-MM-DD')
  if (!Array.isArray(data.cards)) fail(file, 'cards must be an array')
  if (!Array.isArray(data.transfers)) fail(file, 'transfers must be an array')

  const cards: RawCard[] = data.cards.map((raw, i) => {
    const where = `cards[${i}]`
    if (!isRecord(raw)) fail(file, `${where} must be an object`)
    const slug = requireString(file, `${where}.slug`, raw.slug)
    if (slug !== slugify(slug)) fail(file, `${where}.slug "${slug}" must be lowercase words joined by hyphens`)
    return {
      slug,
      name: requireString(file, `${where}.name`, raw.name),
      points_name: requireString(file, `${where}.points_name`, raw.points_name),
      card_page_url: requireUrl(file, `${where}.card_page_url`, raw.card_page_url),
      notes: optionalText(file, `${where}.notes`, raw.notes) ?? '',
      sample: raw.sample === true,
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

    let programSlug: string | undefined
    if (raw.program_slug !== undefined && raw.program_slug !== null) {
      programSlug = requireString(file, `${where}.program_slug`, raw.program_slug)
      if (programSlug !== slugify(programSlug)) fail(file, `${where}.program_slug "${programSlug}" must be lowercase words joined by hyphens`)
    }

    let minTransfer: number | string | null = null
    if (typeof raw.min_transfer === 'string') {
      minTransfer = optionalText(file, `${where}.min_transfer`, raw.min_transfer)
    } else if (raw.min_transfer !== null && raw.min_transfer !== undefined) {
      minTransfer = positive(file, `${where}.min_transfer`, raw.min_transfer)
    }

    const thirdParty = confidence === 'reported' || confidence === 'disputed'
    // Only official rows must carry a ratio. A partly confirmed row may confirm the
    // partner but not the rate, and a disputed row never shows a single ratio.
    // A missing ratio is stored as 0 and the row is treated as having no rate.
    const ratio = (name: 'ratio_points' | 'ratio_miles') =>
      confidence !== 'official' && (raw[name] === null || raw[name] === undefined)
        ? 0
        : positive(file, `${where}.${name}`, raw[name])

    const sourceDate = optionalText(file, `${where}.source_date`, raw.source_date)
    if (sourceDate && !ISO_DATE.test(sourceDate)) fail(file, `${where}.source_date must be YYYY-MM-DD or null`)

    const corroborating = raw.corroborating_sources ?? []
    if (!Array.isArray(corroborating)) fail(file, `${where}.corroborating_sources must be an array`)

    return [{
      card_slugs: raw.card_slugs.map((s, j) => requireString(file, `${where}.card_slugs[${j}]`, s)),
      program: requireString(file, `${where}.program`, raw.program),
      program_slug: programSlug,
      program_kind: kind,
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
      source_date: sourceDate,
      corroborating_sources: corroborating.map((c, j) => {
        const w = `${where}.corroborating_sources[${j}]`
        if (!isRecord(c)) fail(file, `${w} must be an object`)
        const date = optionalText(file, `${w}.date`, c.date)
        if (date && !ISO_DATE.test(date)) fail(file, `${w}.date must be YYYY-MM-DD or null`)
        return {
          name: requireString(file, `${w}.name`, c.name),
          url: requireUrl(file, `${w}.url`, c.url),
          date,
          quote: optionalText(file, `${w}.quote`, c.quote),
        }
      }),
      stale: raw.stale === true,
      source_notes: optionalText(file, `${where}.source_notes`, raw.source_notes),
      sample: raw.sample === true,
    }]
  })

  return { bank, checked_on: checkedOn, sample: data.sample === true, cards, transfers }
}

const DIGIT = /\d/

/** Checks one guide file. Prose may not contain digits: every number comes from the bank data. */
export function parseGuideFile(file: string, data: unknown, imageKeys: readonly string[]): GuideFile {
  if (!isRecord(data)) fail(file, 'must be a JSON object')
  const prose = (where: string, value: unknown) => {
    const text = requireString(file, where, value)
    if (DIGIT.test(text)) {
      fail(file, `${where} contains a number. Numbers must come from the bank data, not the prose.`)
    }
    return text
  }
  const slug = requireString(file, 'slug', data.slug)
  if (slug !== slugify(slug)) fail(file, `slug "${slug}" must be lowercase words joined by hyphens`)
  const image = requireString(file, 'image', data.image)
  if (!imageKeys.includes(image)) fail(file, `image "${image}" is not in the photo library`)
  if (!Array.isArray(data.intro) || data.intro.length === 0) fail(file, 'intro must have at least one paragraph')
  if (!Array.isArray(data.picks) || data.picks.length === 0) fail(file, 'picks must have at least one pick')
  const outro = data.outro === undefined ? [] : data.outro
  if (!Array.isArray(outro)) fail(file, 'outro must be an array of paragraphs')
  const order = data.order === undefined ? 'editorial' : data.order
  if (order !== 'editorial' && order !== 'best_rate') fail(file, 'order must be "editorial" or "best_rate"')

  return {
    slug,
    title: requireString(file, 'title', data.title),
    dek: prose('dek', data.dek),
    category: requireString(file, 'category', data.category),
    image,
    sample: data.sample === true,
    order,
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
  // Non-breaking spaces keep "2 : 1" on one line.
  return `${formatNumberIN(t.ratioPoints)} : ${formatNumberIN(t.ratioMiles)}`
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

interface BuildOptions {
  bankFiles: { file: string; data: BankFile }[]
  guideFiles: { file: string; data: GuideFile }[]
  hasArt: (cardSlug: string) => boolean
}

/** Merges bank files and guides into the model every page renders from. */
export function buildModel({ bankFiles, guideFiles, hasArt }: BuildOptions): GuideModel {
  // Real research replaces sample records for the same card, so the preview
  // ribbon goes away card by card as data lands.
  const realCardSlugs = new Set<string>()
  for (const { file, data } of bankFiles) {
    for (const c of data.cards) {
      if (data.sample || c.sample) continue
      if (realCardSlugs.has(c.slug)) fail(file, `card "${c.slug}" is defined in more than one bank file`)
      realCardSlugs.add(c.slug)
    }
  }

  const cards = new Map<string, Card>()
  const transfers: Transfer[] = []
  const programs = new Map<string, Program>()
  const banks = new Map<string, { name: string; slug: string; checkedOn: string }>()
  const idCounts = new Map<string, number>()

  for (const { file, data } of bankFiles) {
    const fileSample = data.sample === true
    const bankSlug = slugify(data.bank)
    const prev = banks.get(bankSlug)
    if (!prev || prev.checkedOn < data.checked_on) {
      banks.set(bankSlug, { name: data.bank, slug: bankSlug, checkedOn: data.checked_on })
    }

    for (const c of data.cards) {
      const sample = fileSample || c.sample === true
      if (sample && realCardSlugs.has(c.slug)) continue
      if (cards.has(c.slug)) fail(file, `card "${c.slug}" is defined more than once`)
      cards.set(c.slug, {
        slug: c.slug,
        name: c.name,
        bank: data.bank,
        bankSlug,
        pointsName: c.points_name,
        cardPageUrl: c.card_page_url,
        notes: c.notes ?? '',
        checkedOn: data.checked_on,
        art: hasArt(c.slug) ? `/card-art/${c.slug}.svg` : null,
        sample,
      })
    }

    for (const t of data.transfers) {
      if (t.confidence === 'unverified') continue
      const sample = fileSample || t.sample === true
      // program_slug lets the data map differently spelled names to one programme.
      const programSlug = t.program_slug ?? slugify(t.program)
      const existing = programs.get(programSlug)
      if (existing && existing.kind !== t.program_kind) {
        fail(file, `"${t.program}" is listed as both airline and hotel`)
      }
      if (!existing) programs.set(programSlug, { slug: programSlug, name: t.program, kind: t.program_kind })

      for (const cardSlug of t.card_slugs) {
        // A sample file gives way to real research for the same card.
        if (fileSample && realCardSlugs.has(cardSlug)) continue
        // A card can have more than one row for a programme (a standard rate and an offer, say).
        const baseId = `${cardSlug}--${programSlug}`
        const n = (idCounts.get(baseId) ?? 0) + 1
        idCounts.set(baseId, n)
        transfers.push({
          id: n === 1 ? baseId : `${baseId}--${n}`,
          cardSlug,
          programSlug,
          program: t.program,
          programKind: t.program_kind,
          ratioPoints: t.ratio_points,
          ratioMiles: t.ratio_miles,
          minTransfer: t.min_transfer,
          cap: t.cap,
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
          sourceNotes: t.source_notes ?? null,
          checkedOn: data.checked_on,
          sample,
        })
      }
    }
  }

  for (const t of transfers) {
    if (!cards.has(t.cardSlug)) throw new GuideDataError(`transfer to "${t.program}" names unknown card "${t.cardSlug}"`)
  }

  // Only keep programmes that still have a transfer after sample replacement.
  const usedPrograms = new Set(transfers.map((t) => t.programSlug))
  const programList = [...programs.values()].filter((p) => usedPrograms.has(p.slug))
    .sort((a, b) => a.name.localeCompare(b.name))

  const cardList = [...cards.values()].sort((a, b) => a.bank.localeCompare(b.bank) || a.name.localeCompare(b.name))
  const byCardProgram = new Map<string, Transfer[]>()
  for (const t of transfers) {
    const key = `${t.cardSlug}--${t.programSlug}`
    byCardProgram.set(key, [...(byCardProgram.get(key) ?? []), t])
  }

  const guides: Guide[] = guideFiles.map(({ data }) => {
    const resolved = data.picks.flatMap((p) => {
      const card = cards.get(p.card)
      // With several rows for one card and programme, the pick uses the best-evidenced one.
      const transfer = [...(byCardProgram.get(`${p.card}--${p.program}`) ?? [])].sort((a, b) => compareTransfers(a, b, (t) => t.id))[0]
      // A pick whose transfer is unverified or missing is not shown.
      return card && transfer ? [{ input: p, card, transfer }] : []
    })
    if (data.order === 'best_rate') {
      // Bank-confirmed rows rank above reported ones; disputed rows go last.
      // Array.prototype.sort is stable, so equal rates keep the file order.
      resolved.sort((a, b) => tierOf(a.transfer) - tierOf(b.transfer)
        || Number(!hasRatio(a.transfer)) - Number(!hasRatio(b.transfer))
        || (hasRatio(a.transfer) && hasRatio(b.transfer) ? milesPerPoint(b.transfer) - milesPerPoint(a.transfer) : 0))
    }
    // Only bank-confirmed rows can be called the best rate.
    const confirmed = resolved.filter((r) => rankable(r.transfer))
    const best = Math.max(...confirmed.map((r) => milesPerPoint(r.transfer)))
    const picks: GuidePick[] = resolved.map((r, i) => ({
      rank: i + 1,
      label: r.input.label,
      body: r.input.body,
      card: r.card,
      transfer: r.transfer,
      bestRatio: rankable(r.transfer) && milesPerPoint(r.transfer) === best,
    }))
    return {
      slug: data.slug,
      title: data.title,
      dek: data.dek,
      category: data.category,
      image: data.image,
      sample: data.sample === true || picks.some((p) => p.transfer.sample || p.card.sample),
      intro: data.intro,
      outro: data.outro ?? [],
      picks,
      checkedOn: latestDate(picks.map((p) => p.transfer.checkedOn)),
    }
  }).filter((g) => g.picks.length > 0)

  const hasSample = cardList.some((c) => c.sample)
    || transfers.some((t) => t.sample)
    || guides.some((g) => g.sample)

  return {
    cards: cardList,
    transfers,
    programs: programList,
    guides,
    banks: [...banks.values()].filter((b) => cardList.some((c) => c.bankSlug === b.slug))
      .sort((a, b) => a.name.localeCompare(b.name)),
    hasSample,
  }
}

export function transfersForCard(model: GuideModel, cardSlug: string): Transfer[] {
  const name = (t: Transfer) => t.program
  return model.transfers
    .filter((t) => t.cardSlug === cardSlug)
    .sort((a, b) => (a.programKind === b.programKind ? compareTransfers(a, b, name) : a.programKind === 'airline' ? -1 : 1))
}

export function transfersForProgram(model: GuideModel, programSlug: string): Transfer[] {
  const cardName = new Map(model.cards.map((c) => [c.slug, c.name]))
  const name = (t: Transfer) => cardName.get(t.cardSlug) ?? t.cardSlug
  return model.transfers.filter((t) => t.programSlug === programSlug).sort((a, b) => compareTransfers(a, b, name))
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

/** Best (highest) programme units per card point among the given transfers. */
/** Only rows confirmed on the bank's own page count; null when there are none. */
export function bestTransfer(transfers: Transfer[]): Transfer | null {
  return transfers.filter(rankable)
    .reduce<Transfer | null>((best, t) => (!best || milesPerPoint(t) > milesPerPoint(best) ? t : best), null)
}

/** Rows for a worked example: bank-confirmed first, then reported. Disputed rows never get one. */
export function exampleTransfers(transfers: Transfer[]): Transfer[] {
  return transfers.filter(hasRatio).sort((a, b) => tierOf(a) - tierOf(b))
}
