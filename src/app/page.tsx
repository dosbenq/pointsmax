import Link from 'next/link'
import { FeaturedCards, TopPrograms } from '@/components/guide/Browse'
import { ChangeBanner } from '@/components/guide/ChangeNotices'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { HowWeCheck } from '@/components/guide/HowWeCheck'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { ArrowLink, Eyebrow, SectionHeading, Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import { evidenceCounts, formatDate, formatNumberIN, isAhead, latestDate } from '@/lib/guide/model'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'PointsMax: what Indian credit card points can book',
    description: 'An independent guide to transferring Indian credit card points to airlines and hotels. Every rate shows its source: the bank’s own site where it publishes one, named trackers where it does not.',
    path: '/',
    sample: getGuideModel().hasSample,
  })
}

export default function HomePage() {
  const model = getGuideModel()
  const lastChecked = latestDate(model.transfers.map((t) => t.checkedOn))
  const [lead, ...rest] = model.guides

  // Counted per card and programme, and split by tier: tracker reports are never called checked on bank pages.
  const counts = evidenceCounts(model)
  const facts = [
    { value: formatNumberIN(counts.bankConfirmed), label: 'card-to-programme rates read on the banks’ own sites' },
    { value: formatNumberIN(counts.reported), label: 'more reported by named trackers, and labelled so' },
    { value: String(counts.cards), label: `cards from ${counts.banks} banks` },
    { value: String(counts.programs), label: 'airline and hotel programmes' },
  ]
  // The soonest announced change to transfer rates, while it is still ahead.
  const nextChange = model.notices.find((n) => n.kind === 'transfer' && isAhead(n.effective))
  const changing = nextChange
    ? model.notices.filter((n) => n.kind === 'transfer' && n.effective === nextChange.effective).flatMap((n) => n.cardSlugs)
      .map((s) => model.cards.find((c) => c.slug === s)).filter((c) => c !== undefined)
    : []
  const changeGuide = model.guides.find((g) => g.slug === 'axis-atlas-rate-change')
  const bankDates = [...new Set(model.banks.map((b) => b.checkedOn))].sort()
  const checkedLine = bankDates.length === 1
    ? `All ${counts.banks} banks checked on ${formatDate(bankDates[0])}`
    : bankDates.length > 1 ? `Banks checked between ${formatDate(bankDates[0])} and ${formatDate(bankDates.at(-1) ?? bankDates[0])}` : null

  return (
    <GuideShell sample={model.hasSample} current="/" endsWithBand>
      {nextChange && changing.length > 0 ? (
        <ChangeBanner
          notice={nextChange}
          cardName={changing.map((c) => c.name).join(' and ')}
          summary="The bank has announced lower transfer ratios; today's rates and the new ones are on each card page."
          href={`/cards/${changing[0].slug}`}
          guideHref={changeGuide ? `/guides/${changeGuide.slug}` : undefined}
        />
      ) : null}

      {/* Hero */}
      <Wrap className="grid gap-10 pb-20 pt-10 md:grid-cols-12 md:gap-8 md:pb-28 md:pt-16 lg:gap-12">
        <div className="flex flex-col justify-center md:col-span-7 lg:col-span-6 lg:pr-4">
          <Eyebrow>The India points guide</Eyebrow>
          <h1 className="mt-5 font-display text-g-display font-light text-g-ink [font-variation-settings:'opsz'_144]">
            What your card points can <span className="italic text-g-accent">really</span> book.
          </h1>
          <p className="mt-7 max-w-[32rem] font-text text-g-lead text-g-ink-soft">
            Where Indian credit card points go, at what rate and under which caps. Where a bank publishes its
            table, we quote it. Where it hides it behind a login, we say so and name who reported the rate.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
            <Link href="/guides" className="inline-flex min-h-12 items-center rounded-full bg-g-ink px-6 font-text text-[0.9375rem] font-semibold text-g-paper transition-colors hover:bg-g-accent-deep">
              Read the guides
            </Link>
            <ArrowLink href="/cards">Find your card</ArrowLink>
          </div>
          <dl className="mt-12 grid max-w-[30rem] grid-cols-2 gap-x-6 gap-y-6 border-t border-g-rule-strong pt-5">
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="sr-only">{f.label}</dt>
                <dd>
                  <span className="block font-display text-[2rem] leading-none tabular-nums text-g-ink">{f.value}</span>
                  <span className="mt-2 block pr-2 font-text text-[0.8125rem] leading-snug text-g-ink-muted">{f.label}</span>
                </dd>
              </div>
            ))}
          </dl>
          {checkedLine ? (
            <p className="mt-5 font-text text-[0.8125rem] text-g-ink-muted">{checkedLine}. <Link href="#how-we-check" className="underline decoration-g-rule-strong underline-offset-4 hover:text-g-ink">How we check</Link></p>
          ) : null}
        </div>
        <div className="md:col-span-5 lg:col-span-6">
          <Photo
            image={GUIDE_IMAGES['golden-clouds']}
            priority
            sizes="(min-width: 1024px) 45vw, (min-width: 768px) 40vw, 100vw"
            className="aspect-[4/3] md:aspect-[4/5] md:h-full md:max-h-[46rem]"
          />
        </div>
      </Wrap>

      {/* Guides */}
      {lead ? (
        <section aria-labelledby="guides-heading">
          <Wrap>
            <SectionHeading
              id="guides-heading"
              eyebrow="Guides"
              title="Start with a question"
              intro="Each guide answers one question with ranked picks, the numbers behind them and where those numbers came from."
              action={<ArrowLink href="/guides">All guides</ArrowLink>}
            />
            <div className="mt-12">
              <GuideCard guide={lead} variant="feature" />
            </div>
            {rest.length > 0 ? (
              <div className="mt-16 grid gap-x-8 gap-y-14 border-t border-g-rule pt-12 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((g) => <GuideCard key={g.slug} guide={g} />)}
              </div>
            ) : null}
          </Wrap>
        </section>
      ) : null}

      {/* Browse by card */}
      <section aria-labelledby="cards-heading" className="mt-24 md:mt-32">
        <Wrap>
          <SectionHeading
            id="cards-heading"
            eyebrow="Browse by card"
            title="Start from the card in your wallet"
            intro="The cards most people ask about. Every other card is grouped by bank on the cards page."
            action={<ArrowLink href="/cards">All {counts.cards} cards</ArrowLink>}
          />
          <div className="mt-8">
            <FeaturedCards model={model} />
          </div>
        </Wrap>
      </section>

      {/* Browse by programme */}
      <section aria-labelledby="programs-heading" className="mt-24 md:mt-32">
        <Wrap>
          <SectionHeading
            id="programs-heading"
            eyebrow="Browse by programme"
            title="Or from where you want to go"
            intro="The programmes the most cards reach."
            action={<ArrowLink href="/programs">All {counts.programs} programmes</ArrowLink>}
          />
          <div className="mt-10">
            <TopPrograms model={model} />
          </div>
        </Wrap>
      </section>

      <div className="mt-24 md:mt-32">
        <HowWeCheck lastChecked={lastChecked ? formatDate(lastChecked) : null} />
      </div>
    </GuideShell>
  )
}
