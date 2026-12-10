import Link from 'next/link'
import { notFound } from 'next/navigation'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { PickBlock, RankBadge, type PickView } from '@/components/guide/PickBlock'
import { ArrowLink, Eyebrow, Wrap } from '@/components/guide/ui'
import { CardObject } from '@/components/ui/CardObject'
import { StatusMark } from '@/components/ui/StatusMark'
import { transfer, type ClientCard, type Route } from '@/lib/guide/calc'
import { formatDate, formatNumber, perPoint, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS, RATES_CHECKED } from '@/lib/guide/client-data'
import { guideImage } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'

export const dynamicParams = false

export function generateStaticParams() {
  return getGuideModel().guides.map((g) => ({ slug: g.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const guide = getGuideModel().guides.find((g) => g.slug === slug)
  if (!guide) return {}
  return guideMetadata({ title: `${guide.title} | PointsMax`, description: guide.dek, path: `/guides/${slug}`, sample: guide.sample })
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params
  const model = getGuideModel()
  const guide = model.guides.find((g) => g.slug === slug)
  if (!guide) notFound()

  // Prose and order come from the guide file; every figure comes from the client data through the engine.
  const resolved = guide.picks.flatMap((p) => {
    const card = data.card(p.card.slug)
    const route = card ? data.route(card.slug, p.transfer.programSlug) : undefined
    return card && route ? [{ rank: p.rank, label: p.label, body: p.body, card, route }] : []
  })
  const oneProgramme = new Set(resolved.map((p) => p.route.programme)).size === 1
  const tierRank = (r: Route) => (r.tier === 'confirmed' ? 0 : 1)
  const top = [...resolved].filter((p) => p.route.ratio).sort((a, b) => perPoint(b.route.ratio!) - perPoint(a.route.ratio!) || tierRank(a.route) - tierRank(b.route))[0]
  const picks: PickView[] = resolved.map((p) => ({
    ...p,
    best: oneProgramme && Boolean(top) && p.route.tier === top.route.tier && p.route.ratio !== null && top.route.ratio !== null && perPoint(p.route.ratio) === perPoint(top.route.ratio),
  }))
  const showCards = new Set(picks.map((p) => p.card.slug)).size > 1
  const others = model.guides.filter((g) => g.slug !== guide.slug).slice(0, 3)

  const quickLine = (card: ClientCard, route: Route) => {
    const r = transfer(data, card.slug, route.programme, EXAMPLE_POINTS)
    if (r.status !== 'ok') return 'No figure: unconfirmed'
    const capped = r.limits.some((l) => l.kind === 'allowance')
    return `${capped ? `Up to ${formatNumber(r.pointsUsed)}` : formatNumber(r.pointsUsed)} ${card.pointsName} → ${formatNumber(r.miles)} ${unitWord(route.kind, r.miles)}`
  }

  return (
    <GuideShell sample={guide.sample} current="/guides">
      <article>
        <header>
          <Wrap narrow className="pt-10 md:pt-16">
            <nav aria-label="Breadcrumb" className="text-[0.8125rem] text-fg-muted">
              <Link href="/guides" className="inline-flex min-h-11 items-center hover:text-fg">← All guides</Link>
            </nav>
            <Eyebrow className="mt-6 text-accent">{guide.category}</Eyebrow>
            <h1 className="mt-4 font-display text-g-h1 font-normal text-fg [font-variation-settings:'opsz'_144]">{guide.title}</h1>
            <p className="mt-5 text-g-lead text-fg-soft">{guide.dek}</p>
            <p className="mt-6 flex flex-wrap gap-x-2 gap-y-1 border-t border-rule pt-4 text-[0.8125rem] text-fg-muted">
              <span>By PointsMax</span><span aria-hidden>·</span>
              <span>Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time></span><span aria-hidden>·</span>
              <span>{picks.length} picks</span><span aria-hidden>·</span>
              <Link href="/how-we-check" className="underline decoration-rule-strong underline-offset-4 hover:text-fg">How we check</Link>
            </p>
          </Wrap>
          <Wrap className="mt-10 max-w-[1100px] md:mt-12">
            <Photo image={guideImage(guide.image)} priority sizes="(min-width: 1100px) 1100px, 100vw" className="aspect-[16/10] rounded-[var(--pm-r-md)] md:aspect-[2/1]" />
          </Wrap>
        </header>

        <Wrap narrow className="mt-12 md:mt-16">
          <div className="space-y-5 text-g-body text-fg-soft">
            {guide.intro.map((p, i) => <p key={p} className={i === 0 ? 'text-g-lead text-fg' : undefined}>{p}</p>)}
          </div>

          <section aria-labelledby="quick-picks" className="mt-14 rounded-[var(--pm-r-md)] bg-raised px-5 py-7 shadow-[inset_0_0_0_1px_rgb(var(--pm-rule))] sm:px-8">
            <h2 id="quick-picks" className="pm-label">The picks at a glance, for an example {formatNumber(EXAMPLE_POINTS)} points</h2>
            <ol className="mt-5 divide-y divide-rule">
              {picks.map((p) => (
                <li key={p.rank}>
                  <a href={`#pick-${p.rank}`} className="group grid grid-cols-[2.25rem_1fr_auto] items-center gap-4 py-4">
                    <RankBadge rank={p.rank} />
                    <span className="min-w-0">
                      <span className="pm-label block text-accent">{p.label}</span>
                      <span className="mt-1 block font-display text-[1.1875rem] leading-snug text-fg group-hover:text-accent">{guide.pickHeading === 'program' ? data.programme(p.route.programme)?.name : p.card.name}</span>
                      <span className="mt-0.5 block text-[0.8125rem] text-fg-muted">
                        {quickLine(p.card, p.route)}
                        {p.route.change ? <span className="text-accent"> · changes {formatDate(p.route.change.effective)}</span> : null}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      {p.route.ratio ? <span className="pm-num hidden text-[1.5rem] sm:block">{ratioText(p.route.ratio)}</span> : null}
                      <StatusMark tier={p.route.tier} compact />
                      {showCards ? <CardObject card={p.card} size="xs" tilt={false} /> : null}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </section>

          <div className="mt-16 space-y-12 md:mt-20 md:space-y-14">
            {picks.map((pick) => <PickBlock key={pick.rank} pick={pick} heading={guide.pickHeading} />)}
          </div>

          {guide.outro.length > 0 ? (
            <div className="mt-16 space-y-5 border-t border-fg pt-8 text-g-body text-fg-soft">
              <h2 className="font-display text-g-h3 text-fg">Before you transfer</h2>
              {guide.outro.map((p) => <p key={p}>{p}</p>)}
            </div>
          ) : null}
        </Wrap>
      </article>

      {others.length > 0 ? (
        <section aria-labelledby="more-guides" className="mt-24">
          <Wrap>
            <div className="flex items-end justify-between border-t border-fg pt-6">
              <h2 id="more-guides" className="font-display text-g-h2 text-fg">More guides</h2>
              <ArrowLink href="/guides">All guides</ArrowLink>
            </div>
            <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((g) => <GuideCard key={g.slug} guide={g} />)}
            </div>
          </Wrap>
        </section>
      ) : null}
    </GuideShell>
  )
}
