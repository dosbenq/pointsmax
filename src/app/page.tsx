import Link from 'next/link'
import { CardsByBank, ProgramsByKind } from '@/components/guide/Browse'
import { GuideCard } from '@/components/guide/GuideCard'
import { GuideShell } from '@/components/guide/GuideShell'
import { HowWeCheck } from '@/components/guide/HowWeCheck'
import { guideMetadata } from '@/components/guide/meta'
import { Photo } from '@/components/guide/Photo'
import { ArrowLink, Eyebrow, SectionHeading, Wrap } from '@/components/guide/ui'
import { GUIDE_IMAGES } from '@/lib/guide/images'
import { getGuideModel } from '@/lib/guide/load'
import { formatDate, isBankConfirmed, latestDate } from '@/lib/guide/model'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'PointsMax: what Indian credit card points can book',
    description: 'An independent guide to transferring Indian credit card points to airlines and hotels. Every transfer checked on the bank’s own page, quoted and dated.',
    path: '/',
    sample: getGuideModel().hasSample,
  })
}

export default function HomePage() {
  const model = getGuideModel()
  const lastChecked = latestDate(model.transfers.map((t) => t.checkedOn))
  const [lead, ...rest] = model.guides

  // Only rows confirmed on a bank's own page count as checked.
  const confirmed = model.transfers.filter(isBankConfirmed).length
  const facts = [
    { value: String(confirmed), label: confirmed === 1 ? 'transfer checked on bank pages' : 'transfers checked on bank pages' },
    { value: String(model.cards.length), label: `${model.cards.length === 1 ? 'card' : 'cards'} from ${model.banks.length} ${model.banks.length === 1 ? 'bank' : 'banks'}` },
    { value: '0', label: 'sponsored' },
  ]

  return (
    <GuideShell sample={model.hasSample} current="/" endsWithBand>
      {/* Hero */}
      <Wrap className="grid gap-10 pb-20 pt-10 md:grid-cols-12 md:gap-8 md:pb-28 md:pt-16 lg:gap-12">
        <div className="flex flex-col justify-center md:col-span-7 lg:col-span-6 lg:pr-4">
          <Eyebrow>The India points guide</Eyebrow>
          <h1 className="mt-5 font-display text-g-display font-light text-g-ink [font-variation-settings:'opsz'_144]">
            What your card points can <span className="italic text-g-accent">really</span> book.
          </h1>
          <p className="mt-7 max-w-[32rem] font-text text-g-lead text-g-ink-soft">
            Where Indian credit card points go, at what rate, and under which caps. Each transfer is read on the
            bank&apos;s own page, quoted, linked and dated.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-3">
            <Link href="/guides" className="inline-flex min-h-12 items-center rounded-full bg-g-ink px-6 font-text text-[0.9375rem] font-semibold text-g-paper transition-colors hover:bg-g-accent-deep">
              Read the guides
            </Link>
            <ArrowLink href="/cards">Find your card</ArrowLink>
          </div>
          <dl className="mt-12 grid max-w-[32rem] grid-cols-3 border-t border-g-rule-strong pt-5">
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
          {lastChecked ? (
            <p className="mt-5 font-text text-[0.8125rem] text-g-ink-muted">Last checked {formatDate(lastChecked)}</p>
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
            action={<ArrowLink href="/cards">All cards</ArrowLink>}
          />
          <div className="mt-10">
            <CardsByBank model={model} />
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
            action={<ArrowLink href="/programs">All programmes</ArrowLink>}
          />
          <div className="mt-10">
            <ProgramsByKind model={model} />
          </div>
        </Wrap>
      </section>

      <div className="mt-24 md:mt-32">
        <HowWeCheck lastChecked={lastChecked ? formatDate(lastChecked) : null} />
      </div>
    </GuideShell>
  )
}
