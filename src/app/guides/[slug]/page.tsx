import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CardArt } from '@/components/guide/CardArt'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { HOW_WE_CHECK } from '@/components/guide/HowWeCheck'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { PickBlock, RankBadge } from '@/components/guide/PickBlock'
import { CardStatusNote, changeWord } from '@/components/guide/TransferFacts'
import { ArrowLink, Eyebrow, Wrap } from '@/components/guide/ui'
import { guideImage } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import { capPeriodWord, exampleFor, formatDate, formatNumberIN, hasRatio, ratioLabel, unitWord } from '@/lib/guide/model'
import { cn } from '@/components/guide/cn'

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

  const quick = guide.picks
  // A card image helps tell picks apart; in a guide about one card it would only repeat.
  const showCards = new Set(guide.picks.map((p) => p.card.slug)).size > 1
  const others = model.guides.filter((g) => g.slug !== guide.slug).slice(0, 3)

  return (
    <GuideShell sample={model.hasSample} current="/guides">
      <article>
        <header>
          <Wrap narrow className="pt-10 md:pt-16">
            <nav aria-label="Breadcrumb" className="font-text text-[0.8125rem] text-g-ink-muted">
              <Link href="/guides" className="inline-flex min-h-11 items-center hover:text-g-ink">← All guides</Link>
            </nav>
            <Eyebrow className="mt-6 text-g-accent">{guide.category}</Eyebrow>
            <h1 className="mt-4 font-display text-g-h1 font-normal text-g-ink [font-variation-settings:'opsz'_144]">{guide.title}</h1>
            <p className="mt-5 font-text text-g-lead text-g-ink-soft">{guide.dek}</p>
            <p className="mt-6 flex flex-wrap gap-x-2 gap-y-1 border-t border-g-rule pt-4 font-text text-[0.8125rem] text-g-ink-muted">
              <span>By PointsMax</span>
              <span aria-hidden>·</span>
              {guide.checkedOn ? <span>Checked on <time dateTime={guide.checkedOn}>{formatDate(guide.checkedOn)}</time></span> : null}
              <span aria-hidden>·</span>
              <span>{guide.picks.length} picks</span>
              <span aria-hidden>·</span>
              <span>0 sponsored</span>
              <span aria-hidden>·</span>
              <Link href="/#how-we-check" className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-ink">How we check</Link>
            </p>
          </Wrap>
          <Wrap className="mt-10 max-w-[1100px] md:mt-12">
            <Photo image={guideImage(guide.image)} priority sizes="(min-width: 1100px) 1100px, 100vw" className="aspect-[16/10] md:aspect-[2/1]" />
          </Wrap>
        </header>

        <Wrap narrow className="mt-12 md:mt-16">
          <div className="space-y-5 font-text text-g-body text-g-ink-soft">
            {guide.intro.map((p, i) => <p key={p} className={i === 0 ? 'text-g-lead text-g-ink' : undefined}>{p}</p>)}
          </div>
          {/* A guide about one card states the card's reported status once, here, not on every pick. */}
          {!showCards ? <CardStatusNote card={guide.picks[0].card} className="mt-8" /> : null}

          <section aria-labelledby="quick-picks" className="mt-14 border border-g-rule bg-g-raised px-5 py-7 sm:px-8">
            <h2 id="quick-picks" className="font-text text-g-eyebrow font-semibold uppercase text-g-ink-muted">The picks at a glance</h2>
            <ol className="mt-5 divide-y divide-g-rule">
              {quick.map((p) => {
                const rated = hasRatio(p.transfer)
                // Within the row's cap: what a reader can actually move in that year or month.
                const ex = exampleFor(p.transfer)
                const reported = p.transfer.confidence === 'reported'
                return (
                  <li key={p.rank}>
                    <a href={`#pick-${p.rank}`} className="group grid grid-cols-[2.25rem_1fr_auto] items-center gap-4 py-4">
                      <RankBadge rank={p.rank} />
                      <span className="min-w-0">
                        <span className="block font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-accent">{p.label}</span>
                        <span className="mt-1 block font-display text-[1.1875rem] leading-snug text-g-ink group-hover:text-g-accent-deep">{guide.pickHeading === 'program' ? p.transfer.program : p.card.name}</span>
                        <span className="mt-0.5 block font-text text-[0.8125rem] text-g-ink-muted">
                          {rated
                            ? <>{reported ? 'Reported: ' : ''}{ex.cap ? `Up to ${formatNumberIN(ex.points)} ${p.card.pointsName} ${capPeriodWord(ex.cap.period)}` : `${formatNumberIN(ex.points)} ${p.card.pointsName}`} → {formatNumberIN(ex.out)} {unitWord(p.transfer.programKind, ex.out)}</>
                            : 'Sources disagree'}
                          {p.transfer.upcoming ? <span className="text-g-accent-deep"> · {changeWord(p.transfer.upcoming.effective, p.transfer.upcoming.ratioPoints !== null)}</span> : null}
                        </span>
                      </span>
                      <span className="flex items-center gap-4">
                        {rated ? (
                          <span className={cn('hidden font-display text-[1.5rem] tabular-nums sm:block', reported ? 'font-light text-g-ink-soft' : 'text-g-ink')}>{ratioLabel(p.transfer)}</span>
                        ) : null}
                        {showCards ? <CardArt card={p.card} size="sm" /> : null}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ol>
          </section>

          <div className="mt-16 space-y-16 md:mt-20 md:space-y-20">
            {guide.picks.map((pick) => <PickBlock key={pick.rank} pick={pick} heading={guide.pickHeading} showStatus={showCards} />)}
          </div>

          {guide.outro.length > 0 ? (
            <div className="mt-16 space-y-5 border-t border-g-ink pt-8 font-text text-g-body text-g-ink-soft">
              <h2 className="font-display text-g-h3 text-g-ink">Before you transfer</h2>
              {guide.outro.map((p) => <p key={p}>{p}</p>)}
            </div>
          ) : null}

          <aside aria-labelledby="method" className="mt-16 bg-g-paper-deep px-5 py-8 sm:px-8">
            <h2 id="method" className="font-display text-g-h3 text-g-ink">How we check</h2>
            <ul className="mt-4 space-y-3 font-text text-g-small text-g-ink-soft">
              {HOW_WE_CHECK.map((s) => (
                <li key={s.title}><span className="font-semibold text-g-ink">{s.title}.</span> {s.body}</li>
              ))}
            </ul>
          </aside>
        </Wrap>
      </article>

      {others.length > 0 ? (
        <section aria-labelledby="more-guides" className="mt-24">
          <Wrap>
            <div className="flex items-end justify-between border-t border-g-ink pt-6">
              <h2 id="more-guides" className="font-display text-g-h2 text-g-ink">More guides</h2>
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
