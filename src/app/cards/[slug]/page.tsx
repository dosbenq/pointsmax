import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CardArt } from '@/components/guide/CardArt'
import { ChangeNotices } from '@/components/guide/ChangeNotices'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { RateLadder } from '@/components/guide/RateLadder'
import { sharedTerms } from '@/components/guide/TransferFacts'
import { TransferRow } from '@/components/guide/TransferRow'
import { ArrowLink, Eyebrow, SectionHeading, Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import { formatDate, guidesForCard, hasRatio, isBankConfirmed, noticesForCard, transfersForCard } from '@/lib/guide/model'
import type { Program, Transfer } from '@/lib/guide/types'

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

function programLine(p: Program | undefined, t: Transfer) {
  if (!p) return null
  return [p.operator, p.kind === 'airline' ? p.alliance : null, t.group ? `Group ${t.group}` : null].filter(Boolean).join(' · ')
}

/** "All 27 confirmed on Axis Bank's own site" or "3 confirmed by the bank, 19 reported by trackers". */
function evidenceLine(transfers: Transfer[], bank: string) {
  const confirmed = transfers.filter(isBankConfirmed).length
  const reported = transfers.filter((t) => t.confidence === 'reported').length
  const disputed = transfers.filter((t) => t.confidence === 'disputed').length
  if (confirmed === transfers.length) return `${confirmed === 1 ? 'Confirmed' : `All ${confirmed} confirmed`} on ${bank}'s own site`
  if (reported === transfers.length) return `${reported === 1 ? 'Reported' : `All ${reported} reported`} by named trackers; ${bank} does not publish them where we can read them`
  return [
    confirmed > 0 ? `${confirmed} confirmed on ${bank}'s own site` : null,
    reported > 0 ? `${reported} reported by named trackers` : null,
    disputed > 0 ? `${disputed} where sources disagree` : null,
  ].filter(Boolean).join(', ')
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
  const shared = sharedTerms(transfers)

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

      {shared.length > 0 ? (
        <Wrap className="mt-14 md:mt-16">
          <div className="flex flex-wrap gap-x-10 gap-y-3 border-y border-g-rule py-4">
            <p className="w-full font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-ink-muted md:w-auto md:self-center">On every transfer below</p>
            {shared.map((x) => (
              <div key={x.key} className="font-text text-g-small text-g-ink">
                <span className="text-g-ink-muted">{x.label}: </span>{x.value}
              </div>
            ))}
          </div>
        </Wrap>
      ) : null}

      {/* Every transfer, grouped by kind, best rate first within each */}
      {[{ title: 'Airlines', list: airlines }, { title: 'Hotels', list: hotels }].map(({ title, list }) =>
        list.length === 0 ? null : (
          <section key={title} aria-label={title} className="mt-16 md:mt-20">
            <Wrap>
              <SectionHeading
                eyebrow={`${list.length} ${title === 'Airlines' ? (list.length === 1 ? 'airline' : 'airlines') : (list.length === 1 ? 'hotel group' : 'hotel groups')}, best rate first`}
                title={title}
                intro={list.some((t) => !isBankConfirmed(t)) ? 'Bank-confirmed rates come first; rates only trackers report follow, whatever their size.' : undefined}
              />
              <ul className="mt-6">
                {list.map((t) => {
                  const p = programs.get(t.programSlug)
                  return (
                    <TransferRow
                      key={t.id}
                      id={`t-${t.programSlug}`}
                      transfer={t}
                      pointsName={card.pointsName}
                      cardSlugs={[card.slug]}
                      title={<Link href={`/programs/${t.programSlug}`} className="hover:text-g-accent-deep">{t.program}</Link>}
                      subtitle={programLine(p, t)}
                      skip={shared.map((x) => x.key)}
                    />
                  )
                })}
              </ul>
            </Wrap>
          </section>
        ),
      )}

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
