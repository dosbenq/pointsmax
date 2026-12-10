import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CardArt } from '@/components/guide/CardArt'
import { ChangeNotices } from '@/components/guide/ChangeNotices'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { RateLadder } from '@/components/guide/RateLadder'
import { CardStatusNote, sharedTerms } from '@/components/guide/TransferFacts'
import { JumpList, TransferRow } from '@/components/guide/TransferRow'
import { ArrowLink, Eyebrow, SectionHeading, Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import { capAmountText, capScopeText, formatDate, guidesForCard, hasRatio, isBankConfirmed, noticesForCard, transfersForCard } from '@/lib/guide/model'
import type { CapTerm, Program, Transfer } from '@/lib/guide/types'

export const dynamicParams = false

export function generateStaticParams() {
  return getGuideModel().cards.map((c) => ({ slug: c.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const model = getGuideModel()
  const card = model.cards.find((c) => c.slug === slug)
  if (!card) return {}
  const n = new Set(transfersForCard(model, slug).map((t) => t.programSlug)).size
  return guideMetadata({
    title: `Where ${card.name} points can go | PointsMax`,
    description: n > 0
      ? `The ${n} airline and hotel programmes ${card.name} ${card.pointsName} transfer to, with the rate, cap and source for each.`
      : `What we found about transferring ${card.name} ${card.pointsName} to airlines and hotels.`,
    path: `/cards/${slug}`,
    sample: card.sample,
  })
}

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

/** Operator and alliance. The partner group is the section the row sits in, so it is not repeated. */
function programLine(p: Program | undefined) {
  if (!p) return null
  return [p.operator, p.kind === 'airline' ? p.alliance : null].filter(Boolean).join(' · ')
}

/**
 * "All 27 confirmed on Axis Bank's own site", or by tier: "3 confirmed on the
 * bank's own site, 19 partly confirmed there, 2 reported by named trackers".
 * "Confirmed" means the Confirmed tier only.
 */
function evidenceLine(transfers: Transfer[], bank: string) {
  const confirmed = transfers.filter((t) => t.confidence === 'official').length
  const partial = transfers.filter((t) => t.confidence === 'official_partial').length
  const reported = transfers.filter((t) => t.confidence === 'reported').length
  const disputed = transfers.filter((t) => t.confidence === 'disputed').length
  if (confirmed === transfers.length) return `${confirmed === 1 ? 'Confirmed' : `All ${confirmed} confirmed`} on ${bank}'s own site`
  if (reported === transfers.length) return `${reported === 1 ? 'Reported' : `All ${reported} reported`} by named trackers; ${bank} does not publish them where we can read them`
  return [
    confirmed > 0 ? `${confirmed} confirmed on ${bank}'s own site` : null,
    partial > 0 ? `${partial} partly confirmed (on ${bank}'s site, with a condition we could not settle)` : null,
    reported > 0 ? `${reported} reported by named trackers` : null,
    disputed > 0 ? `${disputed} where sources disagree` : null,
  ].filter(Boolean).join(', ')
}

interface RowList {
  id: string
  label: string
  transfers: Transfer[]
}

interface Section {
  id: string
  title: string
  eyebrow: string
  /** The cap every row in the section shares, stated once in the heading. */
  cap: CapTerm | null
  lists: RowList[]
}

function kindCount(n: number, kind: 'airline' | 'hotel') {
  return kind === 'airline' ? count(n, 'airline', 'airlines') : count(n, 'hotel group', 'hotel groups')
}

/** The one shared yearly or monthly cap on every row, if there is one. */
function sharedSectionCap(list: Transfer[]): CapTerm | null {
  const caps = list.map((t) => (t.capTerms ?? []).find((c) => c.shared && c.period !== 'transaction') ?? null)
  const first = caps[0]
  if (!first) return null
  const same = caps.every((c) => c && c.amount === first.amount && c.period === first.period && c.group === first.group && c.sharedWith === first.sharedWith)
  return same ? first : null
}

/**
 * The card's partners as sections. Axis partners are split into Group A and
 * Group B first, because each group has its own yearly cap; then airlines and hotels.
 */
function sectionsFor(transfers: Transfer[]): Section[] {
  const byKind = (list: Transfer[], prefix: string, labelPrefix: string): RowList[] => (['airline', 'hotel'] as const)
    .map((kind) => ({ kind, rows: list.filter((t) => t.programKind === kind) }))
    .filter((x) => x.rows.length > 0)
    .map((x) => ({ id: `${prefix}${x.kind === 'airline' ? 'airlines' : 'hotels'}`, label: `${labelPrefix}${x.kind === 'airline' ? 'Airlines' : 'Hotels'}`, transfers: x.rows }))
  if (transfers.length > 0 && transfers.every((t) => t.group)) {
    return (['A', 'B'] as const).flatMap((g) => {
      const list = transfers.filter((t) => t.group === g)
      if (list.length === 0) return []
      const lists = byKind(list, `group-${g.toLowerCase()}-`, '')
      return [{
        id: `group-${g.toLowerCase()}`,
        title: `Group ${g}`,
        eyebrow: lists.map((l) => kindCount(l.transfers.length, l.transfers[0].programKind)).join(' and ') + ', best rate first',
        cap: sharedSectionCap(list),
        lists,
      }]
    })
  }
  return byKind(transfers, '', '').map((l) => ({
    id: l.id,
    title: l.label,
    eyebrow: `${kindCount(l.transfers.length, l.transfers[0].programKind)}, best rate first`,
    cap: sharedSectionCap(l.transfers),
    lists: [{ ...l, label: '' }],
  }))
}

export default async function CardPage({ params }: Props) {
  const { slug } = await params
  const model = getGuideModel()
  const card = model.cards.find((c) => c.slug === slug)
  if (!card) notFound()

  const bank = model.banks.find((b) => b.slug === card.bankSlug)
  const programs = new Map(model.programs.map((p) => [p.slug, p]))
  const transfers = transfersForCard(model, card.slug)
  const airlines = transfers.filter((t) => t.programKind === 'airline')
  const hotels = transfers.filter((t) => t.programKind === 'hotel')
  const guides = guidesForCard(model, card.slug)
  const siblings = model.cards.filter((c) => c.bankSlug === card.bankSlug && c.slug !== card.slug)
  const siblingCounts = new Map(siblings.map((c) => [c.slug, new Set(transfersForCard(model, c.slug).map((t) => t.programSlug)).size]))
  const none = transfers.length === 0
  // Terms identical on every row (Atlas's minimum and fee) are stated once, above the lists.
  const sections = sectionsFor(transfers)
  // A cap every section heading already states, with its period and who shares it, is not repeated above the lists.
  const shared = sharedTerms(transfers).filter((x) => !(x.key === 'cap' && sections.length > 0 && sections.every((sec) => sec.cap)))
  const jumps = sections.flatMap((sec) => sec.lists.map((l) => ({
    href: `#${l.id}`,
    text: l.label ? `${sec.title} · ${l.label}` : sec.title,
    count: l.transfers.length,
  })))

  return (
    <GuideShell sample={model.hasSample} current="/cards">
      {/* Hero */}
      <Wrap className="grid gap-10 pt-8 md:grid-cols-12 md:gap-10 md:pt-14">
        <div className="md:col-span-7 lg:col-span-6">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 font-text text-[0.8125rem] text-g-ink-muted">
            <Link href="/cards" className="inline-flex min-h-11 items-center hover:text-g-ink">Cards</Link>
            <span aria-hidden>/</span>
            <Link href={`/cards#${card.bankSlug}`} className="inline-flex min-h-11 items-center hover:text-g-ink">{card.bank}</Link>
          </nav>
          <h1 className="mt-3 font-display text-g-h1 font-light text-g-ink [font-variation-settings:'opsz'_144]">{card.name}</h1>
          <p className="mt-6 max-w-[34rem] font-text text-g-lead text-g-ink-soft">
            {none ? (
              <>We found no airline or hotel programme that {card.pointsName} from this card transfer to.</>
            ) : (
              <>
                {card.pointsName} from this card move to {count(new Set(transfers.map((t) => t.programSlug)).size, 'programme', 'programmes')}
                {airlines.length > 0 && hotels.length > 0 ? <>: {count(airlines.length, 'airline', 'airlines')} and {count(hotels.length, 'hotel group', 'hotel groups')}</> : null}.
              </>
            )}
          </p>
          {!none ? <p className="mt-3 max-w-[34rem] font-text text-g-small text-g-ink-muted">{evidenceLine(transfers, card.bank)}.</p> : null}
          <CardStatusNote card={card} className="mt-6 max-w-[34rem]" />
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-g-rule pt-3 font-text text-[0.8125rem] text-g-ink-muted">
            <span>Checked <time dateTime={card.checkedOn}>{formatDate(card.checkedOn)}</time></span>
            {card.cardPageUrl ? (
              <a href={card.cardPageUrl} rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-g-ink underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">
                {card.bank} card page ↗
              </a>
            ) : (
              <span>No {card.bank} page found for this card</span>
            )}
          </div>
        </div>
        <div className="relative md:col-span-5 lg:col-span-6">
          <Photo image={GUIDE_IMAGES['gate-at-dusk']} priority sizes="(min-width: 768px) 45vw, 100vw" className="aspect-[16/10] md:aspect-[5/4]" />
          <div className="absolute -bottom-6 left-5 md:-bottom-8 md:-left-8">
            <CardArt card={card} size="lg" className="-rotate-3" />
          </div>
        </div>
      </Wrap>

      {/* Dated changes the bank has announced: read before anything else on the page */}
      {noticesForCard(model, card.slug).length > 0 ? (
        <Wrap className="mt-16 md:mt-20">
          <ChangeNotices notices={noticesForCard(model, card.slug)} className="max-w-[52rem]" />
        </Wrap>
      ) : null}

      {/* What we found: the card's own note, which matters most when it has no transfers */}
      {card.notes ? (
        <Wrap className="mt-16 md:mt-20">
          <div className={none ? 'max-w-[46rem] border-l-2 border-g-accent pl-5' : 'max-w-[46rem] border-l-2 border-g-rule-strong pl-5'}>
            <Eyebrow>{none ? 'What we found' : 'Worth knowing'}</Eyebrow>
            <p className="mt-2 font-text text-g-body text-g-ink">{card.notes}</p>
          </div>
        </Wrap>
      ) : null}

      {!none ? (
        <section aria-labelledby="at-a-glance" className="mt-12 md:mt-16">
          <Wrap>
            <RateLadder transfers={transfers} pointsName={card.pointsName} programs={programs} left={transfers.filter((t) => !hasRatio(t))} />
          </Wrap>
        </section>
      ) : null}

      {!none ? (
        <Wrap className="mt-10 md:mt-12">
          <JumpList items={jumps} label="Partners" />
        </Wrap>
      ) : null}

      {shared.length > 0 ? (
        <Wrap className="mt-8 md:mt-10">
          <div className="flex flex-wrap gap-x-10 gap-y-3 border-b border-g-rule pb-4">
            <p className="w-full font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted md:w-auto md:self-center">On every transfer below</p>
            {shared.map((x) => (
              <div key={x.key} className="font-text text-g-small text-g-ink">
                <span className="text-g-ink-muted">{x.label}: </span>{x.value}
              </div>
            ))}
          </div>
        </Wrap>
      ) : null}

      {/* Every transfer, grouped (Axis: by partner group, which sets the cap), best rate first within each list */}
      {sections.map((sec) => (
        <section key={sec.id} id={sec.id} aria-label={sec.title} className="mt-14 scroll-mt-24 md:mt-16">
          <Wrap>
            <SectionHeading
              eyebrow={sec.eyebrow}
              title={sec.title}
              intro={
                <>
                  {sec.cap ? <><span className="font-semibold text-g-ink">{capAmountText(sec.cap, card.pointsName)}</span>: {capScopeText(sec.cap).replace(/^Group [AB] cap, /, '').replace(/^(?!Group )./, (c) => c.toLowerCase())}. Every partner in this {sec.cap.group ? 'group' : 'list'} draws on it. </> : null}
                  {sec.lists.some((l) => l.transfers.some((t) => !isBankConfirmed(t))) ? 'Bank-confirmed rates come first; rates only trackers report follow, whatever their size. ' : null}
                  Open a row for its cap, minimum, arrival time, conditions and source.
                </>
              }
            />
            {sec.lists.map((l) => (
              <div key={l.id} id={l.id} className="mt-6 scroll-mt-24">
                {l.label ? <p className="border-b border-g-ink/70 pb-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted">{l.label} <span className="font-normal tabular-nums">{l.transfers.length}</span></p> : null}
                <ul>
                  {l.transfers.map((t) => {
                    const p = programs.get(t.programSlug)
                    return (
                      <TransferRow
                        key={t.id}
                        id={`t-${t.programSlug}`}
                        transfer={t}
                        pointsName={card.pointsName}
                        cardSlugs={[card.slug]}
                        title={<Link href={`/programs/${t.programSlug}`} className="hover:text-g-accent-deep">{t.program}</Link>}
                        subtitle={programLine(p)}
                        skip={shared.map((x) => x.key)}
                        capScope={!sec.cap}
                      />
                    )
                  })}
                </ul>
              </div>
            ))}
          </Wrap>
        </section>
      ))}

      {/* How this bank's transfers work */}
      {bank?.summary ? (
        <Wrap className="mt-20 md:mt-24">
          <aside aria-labelledby="bank-summary" className="grid gap-4 bg-g-paper-deep px-5 py-8 sm:px-8 md:grid-cols-[14rem_1fr] md:gap-10 md:px-10">
            <div>
              <Eyebrow>{card.bank}</Eyebrow>
              <h2 id="bank-summary" className="mt-2 font-display text-g-h3 text-g-ink">How {card.bank} transfers work</h2>
            </div>
            <p className="font-text text-g-body text-g-ink-soft">{bank.summary}</p>
          </aside>
        </Wrap>
      ) : null}

      {guides.length > 0 ? (
        <section aria-label="Guides for this card" className="mt-20 md:mt-24">
          <Wrap>
            <SectionHeading eyebrow="Guides" title="Guides that include this card" />
            <ul className="mt-4 divide-y divide-g-rule">
              {guides.map((g) => <li key={g.slug}><GuideCard guide={g} variant="row" /></li>)}
            </ul>
          </Wrap>
        </section>
      ) : null}

      {siblings.length > 0 ? (
        <section aria-label={`Other ${card.bank} cards`} className="mt-20 md:mt-24">
          <Wrap>
            <SectionHeading
              eyebrow={card.bank}
              title={none ? `${card.bank} cards that do transfer` : `Other ${card.bank} cards`}
              action={<ArrowLink href={`/cards#${card.bankSlug}`}>All cards</ArrowLink>}
            />
            <ul className="mt-6 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {(none ? siblings.filter((c) => (siblingCounts.get(c.slug) ?? 0) > 0) : siblings).map((c) => {
                const n = siblingCounts.get(c.slug) ?? 0
                return (
                  <li key={c.slug} className="border-b border-g-rule">
                    <Link href={`/cards/${c.slug}`} className="group flex min-h-14 items-center justify-between gap-4 py-3">
                      <span className="font-text text-[0.9375rem] font-medium text-g-ink group-hover:text-g-accent-deep">{c.name}</span>
                      <span className="shrink-0 font-text text-[0.8125rem] text-g-ink-muted">{n === 0 ? 'No transfers' : count(n, 'programme', 'programmes')}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Wrap>
        </section>
      ) : null}
    </GuideShell>
  )
}
