import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AddToWallet } from '@/components/guide/AddToWallet'
import { ChangeNotices } from '@/components/guide/ChangeNotices'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { RateLadder } from '@/components/guide/RateLadder'
import { RouteRow } from '@/components/guide/RouteRow'
import { JumpList, SectionHeading } from '@/components/guide/ui'
import { CapMeter } from '@/components/ui/CapMeter'
import { CardObject } from '@/components/ui/CardObject'
import { StatusMark } from '@/components/ui/StatusMark'
import { Container, Surface } from '@/components/ui/Surface'
import { allowancesForCard, type ClientCard, type Route } from '@/lib/guide/calc'
import { formatDate, todayISO } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import { getGuideModel } from '@/lib/guide/load'
import { guidesForCard } from '@/lib/guide/model'
import { cardSummary, compareRoutes } from '@/lib/guide/views'

export const dynamicParams = false

export function generateStaticParams() {
  return data.cards.map((c) => ({ slug: c.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const card = data.card(slug)
  if (!card) return {}
  const n = cardSummary(data, slug).programmes
  return guideMetadata({
    title: `Where ${card.name} points can go | PointsMax`,
    description: n > 0
      ? `The ${n} airline and hotel programmes ${card.name} ${card.pointsName} transfer to, with the rate and what one lakh points becomes within the caps.`
      : `${card.name}: no airline or hotel transfer that we could find.`,
    path: `/cards/${slug}`,
    sample: false,
  })
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

interface Section {
  id: string
  title: string
  lists: { id: string; label: string; routes: Route[] }[]
}

/** Axis partners split by group (each group has its own yearly cap), then airlines and hotels. */
function sectionsFor(card: ClientCard): Section[] {
  const name = (r: Route) => data.programme(r.programme)?.name.replace(/^the\s+/i, '') ?? r.programme
  const routes = [...data.routesForCard(card.slug)].sort(compareRoutes(data, 'today', name))
  const byKind = (list: Route[], prefix: string) => (['airline', 'hotel'] as const)
    .map((kind) => ({ kind, routes: list.filter((r) => r.kind === kind) }))
    .filter((x) => x.routes.length > 0)
    .map((x) => ({ id: `${prefix}${x.kind === 'airline' ? 'airlines' : 'hotels'}`, label: x.kind === 'airline' ? 'Airlines' : 'Hotels', routes: x.routes }))
  if (routes.length > 0 && routes.every((r) => r.group)) {
    return (['A', 'B'] as const).flatMap((g) => {
      const list = routes.filter((r) => r.group === g)
      return list.length ? [{ id: `group-${g.toLowerCase()}`, title: `Group ${g}`, lists: byKind(list, `group-${g.toLowerCase()}-`) }] : []
    })
  }
  return byKind(routes, '').map((l) => ({ id: l.id, title: l.label, lists: [{ ...l, label: '' }] }))
}

export default async function CardPage({ params }: Props) {
  const { slug } = await params
  const card = data.card(slug)
  if (!card) notFound()
  const bank = data.bank(card.bank)
  const summary = cardSummary(data, card.slug)
  const sections = sectionsFor(card)
  const allowances = allowancesForCard(data, card.slug)
  const notices = data.notices(card.slug)
  const guides = guidesForCard(getGuideModel(), card.slug)
  const siblings = data.cards.filter((c) => c.bank === card.bank && c.slug !== card.slug)
  const none = summary.programmes === 0
  const today = todayISO()
  const jumps = sections.flatMap((sec) => sec.lists.map((l) => ({ href: `#${l.id}`, text: l.label ? `${sec.title} · ${l.label}` : sec.title, count: l.routes.length })))

  return (
    <GuideShell sample={false} current="/cards" surface="night">
      <Surface tone="night" pad="none" className="pb-14 pt-8 md:pb-20 md:pt-14">
        <Container className="grid items-center gap-10 md:grid-cols-12">
          <div className="md:col-span-6 lg:col-span-6">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-fg-muted">
              <Link href="/cards" className="inline-flex min-h-11 items-center hover:text-fg">Cards</Link>
              <span aria-hidden>/</span>
              <Link href={`/cards#${card.bank}`} className="inline-flex min-h-11 items-center hover:text-fg">{bank?.name}</Link>
            </nav>
            <h1 className="mt-3 font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">{card.name}</h1>
            <p className="mt-6 max-w-[34rem] text-g-lead text-fg-soft">
              {none ? <>We found no airline or hotel programme that {card.pointsName} from this card transfer to.</> : (
                <>{card.pointsName} from this card move to {count(summary.programmes, 'programme', 'programmes')}{summary.airlines > 0 && summary.hotels > 0 ? <>: {count(summary.airlines, 'airline', 'airlines')} and {count(summary.hotels, 'hotel group', 'hotel groups')}</> : null}.</>
              )}
            </p>
            {card.status ? <p className="mt-4 flex items-center gap-2 text-[0.9375rem] text-fg-soft">{card.status.text} <StatusMark tier={card.status.tier} /></p> : null}
            <AddToWallet card={card.slug} name={card.name} className="mt-8" />
            <p className="mt-6 text-[0.8125rem] text-fg-muted">Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time> · <Link href="/how-we-check" className="underline decoration-fg/30 underline-offset-4 hover:text-fg">How we check</Link></p>
          </div>
          <div className="flex justify-center md:col-span-6 lg:col-span-6">
            <CardObject card={card} size="hero" priority transitionName label={card.name} />
          </div>
        </Container>
      </Surface>

      {notices.length > 0 ? (
        <Container className="mt-14 md:mt-16"><ChangeNotices notices={notices} today={today} className="max-w-[52rem]" /></Container>
      ) : null}

      {!none ? (
        <section aria-labelledby="at-a-glance" className="mt-12 md:mt-16">
          <Container><RateLadder card={card} /></Container>
        </section>
      ) : null}

      {!none ? <Container className="mt-10 md:mt-12"><JumpList items={jumps} label="Partners" /></Container> : null}

      {sections.map((sec) => {
        const shared = allowances.filter((a) => a.allowance.shared && a.programmes.some((p) => sec.lists.some((l) => l.routes.some((r) => r.programme === p))))
        return (
          <section key={sec.id} id={sec.id} aria-label={sec.title} className="mt-14 scroll-mt-24 md:mt-16">
            <Container>
              <SectionHeading eyebrow={count(sec.lists.reduce((n, l) => n + l.routes.length, 0), 'partner', 'partners')} title={sec.title} intro="Best rate first. Open a row for its cap, minimum, fee and arrival time." />
              {shared.map((a) => (
                <CapMeter key={a.allowance.id} className="mt-6 max-w-[40rem]" allowance={a.allowance} pointsName={card.pointsName} segments={[]} />
              ))}
              {sec.lists.map((l) => (
                <div key={l.id} id={l.id} className="mt-6 scroll-mt-24">
                  {l.label ? <p className="pm-label border-b border-fg/70 pb-2">{l.label} <span className="font-normal tabular-nums">{l.routes.length}</span></p> : null}
                  <ul>
                    {l.routes.map((r) => {
                      const p = data.programme(r.programme)
                      return (
                        <RouteRow
                          key={r.id}
                          id={`t-${r.programme}`}
                          route={r}
                          card={card}
                          title={<Link href={`/programs/${r.programme}`} className="hover:text-accent">{p?.name ?? r.programme}</Link>}
                          subtitle={p ? [p.operator, p.kind === 'airline' ? p.alliance : null].filter(Boolean).join(' · ') : null}
                        />
                      )
                    })}
                  </ul>
                </div>
              ))}
            </Container>
          </section>
        )
      })}

      {guides.length > 0 ? (
        <section aria-label="Guides for this card" className="mt-20 md:mt-24">
          <Container>
            <SectionHeading eyebrow="Guides" title="Guides that include this card" />
            <ul className="mt-4 divide-y divide-rule">
              {guides.map((g) => <li key={g.slug}><GuideCard guide={g} variant="row" /></li>)}
            </ul>
          </Container>
        </section>
      ) : null}

      {siblings.length > 0 ? (
        <section aria-label={`Other ${bank?.name} cards`} className="mt-20 md:mt-24">
          <Container>
            <SectionHeading eyebrow={bank?.name} title={`Other ${bank?.name} cards`} />
            <ul className="mt-6 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {siblings.map((c) => {
                const n = cardSummary(data, c.slug).programmes
                return (
                  <li key={c.slug} className="border-b border-rule">
                    <Link href={`/cards/${c.slug}`} className="group flex min-h-14 items-center justify-between gap-4 py-3">
                      <span className="text-[0.9375rem] font-medium text-fg group-hover:text-accent">{c.name}</span>
                      <span className="shrink-0 text-[0.8125rem] text-fg-muted">{n === 0 ? 'No transfers' : count(n, 'programme', 'programmes')}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Container>
        </section>
      ) : null}
    </GuideShell>
  )
}
