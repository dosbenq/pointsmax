import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Fragment } from 'react'
import { CardArt } from '@/components/guide/CardArt'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { RouteRow } from '@/components/guide/RouteRow'
import { joinNames, SectionHeading } from '@/components/guide/ui'
import { StatusMark } from '@/components/ui/StatusMark'
import { Container } from '@/components/ui/Surface'
import type { ClientCard } from '@/lib/guide/calc'
import { formatDate, ratioText } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import { programImage } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import { guidesForProgram } from '@/lib/guide/model'
import { compareRoutes, programmeSummary } from '@/lib/guide/views'

export const dynamicParams = false

export function generateStaticParams() {
  return data.programmes.map((p) => ({ slug: p.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const program = data.programme(slug)
  if (!program) return {}
  return guideMetadata({
    title: `Indian cards that transfer to ${program.name} | PointsMax`,
    description: `Which Indian credit cards transfer points to ${program.name}, at what rate, and what one lakh points becomes within each card's caps.`,
    path: `/programs/${slug}`,
    sample: false,
  })
}

function CardNames({ cards }: { cards: ClientCard[] }) {
  return (
    <>
      {cards.map((c, i) => (
        <Fragment key={c.slug}>
          {i > 0 ? (i === cards.length - 1 ? ' and ' : ', ') : null}
          <Link href={`/cards/${c.slug}`} className="hover:text-accent">{c.name}</Link>
        </Fragment>
      ))}
    </>
  )
}

export default async function ProgramPage({ params }: Props) {
  const { slug } = await params
  const program = data.programme(slug)
  if (!program) notFound()
  const summary = programmeSummary(data, slug)
  const cardName = (r: { cards: string[] }) => data.card(r.cards[0])?.name ?? ''
  const routes = [...data.routesForProgramme(slug)].sort(compareRoutes(data, 'today', cardName))
  const numbered = routes.filter((r) => r.tier !== 'unconfirmed')
  const unconfirmed = routes.filter((r) => r.tier === 'unconfirmed')
  const guides = guidesForProgram(getGuideModel(), slug)
  const legacy = getGuideModel().programs.find((p) => p.slug === slug)

  const list = (rs: typeof routes) => (
    <ul className="mt-6">
      {rs.map((r) => {
        const cards = r.cards.map((c) => data.card(c)).filter((c): c is ClientCard => Boolean(c))
        const lead = cards[0]
        return (
          <RouteRow
            key={r.id}
            route={r}
            card={lead}
            title={<CardNames cards={cards} />}
            subtitle={<>{data.bank(r.bank)?.name}{cards.length > 1 ? <> · same terms on all {cards.length} cards</> : null}</>}
            lead={<CardArt card={{ slug: lead.slug, name: lead.name, bank: data.bank(lead.bank)?.name ?? lead.bank, bankSlug: lead.bank, art: lead.art ? `/card-art/${lead.slug}.svg` : null }} size="sm" className="hidden shrink-0 sm:block" />}
          />
        )
      })}
    </ul>
  )

  return (
    <GuideShell sample={false} current="/programs">
      <Container className="pt-8 md:pt-14">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[0.8125rem] text-fg-muted">
          <Link href="/programs" className="inline-flex min-h-11 items-center hover:text-fg">Programmes</Link>
          <span aria-hidden>/</span>
          <Link href={`/programs#${program.kind === 'airline' ? 'airlines' : 'hotels'}`} className="inline-flex min-h-11 items-center hover:text-fg">{program.kind === 'airline' ? 'Airlines' : 'Hotels'}</Link>
        </nav>
        <div className="mt-3 grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-end md:gap-16">
          <div>
            <p className="pm-label text-accent">{program.operator}{program.alliance ? <> · {program.alliance}</> : null}</p>
            <h1 className="mt-4 font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">{program.name}</h1>
          </div>
          <div className="text-g-lead text-fg-soft md:pb-2">
            <p>{summary.cards} {summary.cards === 1 ? 'card' : 'cards'} from {summary.banks} {summary.banks === 1 ? 'bank' : 'banks'} transfer here.</p>
            {summary.best ? (
              <p className="mt-3">
                Best rate: <span className="font-semibold text-fg">{ratioText(summary.best.ratio)}</span> <StatusMark tier={summary.best.tier} />, from {joinNames(summary.best.cards.map((c) => data.card(c)?.name ?? c), 3)}.
              </p>
            ) : null}
            <p className="mt-3 text-[0.8125rem] text-fg-muted">Rates checked {formatDate(RATES_CHECKED)} · <Link href="/how-we-check" className="underline decoration-fg/30 underline-offset-4 hover:text-fg">How we check</Link></p>
          </div>
        </div>
      </Container>
      {legacy ? (
        <Container className="mt-10 md:mt-14">
          <Photo image={programImage(legacy)} priority sizes="(min-width: 1280px) 1200px, 100vw" className="aspect-[16/9] rounded-[var(--pm-r-md)] md:aspect-[21/8]" />
        </Container>
      ) : null}

      <section id="cards" aria-label="Cards that transfer here" className="mt-14 md:mt-16">
        <Container>
          <SectionHeading eyebrow={`${numbered.reduce((n, r) => n + r.cards.length, 0)} cards`} title="Cards that get you there" intro="Best rate first; at the same rate, rates the bank confirms come before reported ones. Open a row for its cap, minimum, fee and arrival time." />
          {list(numbered)}
        </Container>
      </section>
      {unconfirmed.length > 0 ? (
        <section aria-label="Unconfirmed routes" className="mt-14 md:mt-16">
          <Container>
            <SectionHeading title="Routes we could not confirm" intro="These may exist, but we could not confirm them, so we show no rate. Check your bank's app before relying on one." />
            {list(unconfirmed)}
          </Container>
        </section>
      ) : null}

      {guides.length > 0 ? (
        <section aria-label="Guides for this programme" className="mt-20 md:mt-24">
          <Container>
            <SectionHeading eyebrow="Guides" title={`Guides that include ${program.shortName}`} />
            <ul className="mt-4 divide-y divide-rule">
              {guides.map((g) => <li key={g.slug}><GuideCard guide={g} variant="row" /></li>)}
            </ul>
          </Container>
        </section>
      ) : null}
    </GuideShell>
  )
}
