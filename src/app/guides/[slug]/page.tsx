import { notFound } from 'next/navigation'
import { ChangeExplorer } from '@/components/changes/ChangeExplorer'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { CapKindPicks } from '@/components/guides/CapKindPicks'
import { CapsIsland } from '@/components/guides/CapsIsland'
import { ChangeBandPicks } from '@/components/guides/ChangeBandPicks'
import { GUIDE_SOURCES, guideBySlug, type Guide } from '@/components/guides/content'
import { FamilyIsland } from '@/components/guides/FamilyIsland'
import { GuideHero, Prose, RelatedGuides, Sections, ShortAnswer } from '@/components/guides/GuideParts'
import { PreflightIsland } from '@/components/guides/PreflightIsland'
import { ReachIsland } from '@/components/guides/ReachIsland'
import { Container, Surface } from '@/components/ui/Surface'
import { BRAND_ACCENT, accentStyle, bankAccent } from '@/lib/guide/accents'
import { todayISO } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamicParams = false

export function generateStaticParams() {
  return GUIDE_SOURCES.map((g) => ({ slug: g.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const guide = guideBySlug(data, slug)
  if (!guide) return {}
  return guideMetadata({ title: `${guide.title} | PointsMax`, description: guide.dek, path: `/guides/${slug}`, sample: false })
}

function SectionTitle({ id, title, line }: { id: string; title: string; line?: string }) {
  return (
    <header className="mb-8 max-w-[44rem]">
      <h2 id={id} className="pm-g-h2">{title}</h2>
      {line ? <p className="-mt-2 text-g-body text-fg-soft">{line}</p> : null}
    </header>
  )
}

function LiveBody({ guide, buildDate }: { guide: Guide; buildDate: string }) {
  if (guide.kind === 'change' && guide.change) {
    const card = data.card(guide.change.card)!
    return (
      <>
        <SectionTitle id="picks-h" title="Partner by partner" line={`${card.name}’s partners grouped by what the change does to them, the deepest cut first.`} />
        <ChangeBandPicks card={card.slug} effective={guide.change.effective} />
        <div className="mt-16">
          <SectionTitle id="try-h" title="Try your own balance" line="One balance, both dates, within the caps on each." />
          <ChangeExplorer card={card.slug} effective={guide.change.effective} buildDate={buildDate} accent={bankAccent(card.bank)} />
        </div>
      </>
    )
  }
  if (guide.kind === 'reach' && guide.reach) return <ReachIsland reach={guide.reach.map((r) => ({ programme: r.programme, target: r.target }))} buildDate={buildDate} />
  if (guide.kind === 'family' && guide.cards) return <FamilyIsland cards={guide.cards} buildDate={buildDate} />
  if (guide.kind === 'caps' && guide.cards) {
    return (
      <>
        <SectionTitle id="try-h" title="Watch an allowance drain" line="Two transfers from one card, drawing on one shared allowance." />
        <CapsIsland cards={guide.cards} initial={guide.demo?.card ?? guide.cards[0]} />
        <div className="mt-16">
          <SectionTitle id="picks-h" title="Every kind of limit, on the card that shows it best" />
          <CapKindPicks cards={guide.cards} />
        </div>
      </>
    )
  }
  if (guide.kind === 'how-to' && guide.demo?.programme) {
    return (
      <>
        <SectionTitle id="try-h" title="Check your own transfer" line="Pick the card, the partner and the amount. Every check runs on the bank’s stated terms." />
        <PreflightIsland initialCard={guide.demo.card} initialProgramme={guide.demo.programme} buildDate={buildDate} />
        <div className="mt-16">
          <SectionTitle id="checks-h" title="The checks, one by one" />
          <ol className="pm-g-picks">
            {guide.checks.map((c, i) => (
              <li key={c.id} className="pm-pick pm-accent" style={accentStyle(BRAND_ACCENT)}>
                <header className="pm-pick__band"><span className="pm-pick__rank">{i + 1}</span><p className="pm-pick__job">{c.title}</p></header>
                <div className="px-[1.1rem] pb-5 pt-3"><Prose paragraphs={c.body} /></div>
              </li>
            ))}
          </ol>
        </div>
        {guide.rules.length ? (
          <div className="mt-16">
            <SectionTitle id="rules-h" title="What each bank states" line="The account rules banks publish for their own transfers, in plain words." />
            <div className="pm-g-rules">
              {guide.rules.map((r) => (
                <section key={r.bank} className="pm-g-rule pm-accent" style={accentStyle(bankAccent(r.bank))} aria-label={data.bank(r.bank)?.name}>
                  <h3>{data.bank(r.bank)?.name ?? r.bank}</h3>
                  <ul>{r.items.map((t) => <li key={t}>{t}</li>)}</ul>
                </section>
              ))}
            </div>
          </div>
        ) : null}
      </>
    )
  }
  return null
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params
  const guide = guideBySlug(data, slug)
  if (!guide) notFound()
  const buildDate = todayISO()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.dek,
    dateModified: RATES_CHECKED,
    author: { '@type': 'Organization', name: 'PointsMax' },
  }

  return (
    <GuideShell sample={false} current="/guides" surface="night">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article>
        <GuideHero guide={guide} buildDate={buildDate} />
        <Surface tone="paper" pad="tight">
          <Container narrow>
            <ShortAnswer paragraphs={guide.short} />
            <Prose paragraphs={guide.intro} className="mt-10" />
          </Container>
        </Surface>
        <Surface tone="paper" pad="tight" className="!pt-4">
          <Container>
            <LiveBody guide={guide} buildDate={buildDate} />
          </Container>
        </Surface>
        {guide.sections.length ? (
          <Surface tone="paper" pad="section">
            <Container narrow>
              <Sections sections={guide.sections} />
            </Container>
          </Surface>
        ) : null}
      </article>
      <RelatedGuides guide={guide} />
    </GuideShell>
  )
}
