import { notFound } from 'next/navigation'
import { guideMetadata } from '@/components/guide/meta'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { ProgrammeHero } from '@/components/programs/ProgrammeHero'
import { ReachTarget } from '@/components/programs/ReachTarget'
import { RoutesIn } from '@/components/programs/RoutesIn'
import { TargetHeader } from '@/components/programs/TargetHeader'
import { groupTitle, indexEntry, programmeFacts, programmeFaq, possessive } from '@/components/programs/facts'
import { SiteShell } from '@/components/shell/SiteShell'
import { CardObject } from '@/components/ui/CardObject'
import { ExplainedLinkRow } from '@/components/ui/editorial'
import { StatusLegend } from '@/components/ui/StatusMark'
import { Container, Surface } from '@/components/ui/Surface'
import { faqJsonLd } from '@/lib/guide/calc'
import { formatNumber, numberWord, unitWord } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import { getGuideModel } from '@/lib/guide/load'
import { guidesForProgram } from '@/lib/guide/model'

export const dynamicParams = false

export function generateStaticParams() {
  return data.programmes.map((p) => ({ slug: p.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const program = data.programme(slug)
  if (!program) return {}
  const f = programmeFacts(data, slug)
  return guideMetadata({
    title: `Indian cards that transfer to ${program.name} | PointsMax`,
    description: `${formatNumber(f?.numberedCards.length ?? 0)} Indian credit cards reach ${program.name}. Enter the ${unitWord(program.kind)} you need and see which card gets there in the fewest points, within its caps.`,
    path: `/programs/${slug}`,
    sample: false,
  })
}

export default async function ProgrammePage({ params }: Props) {
  const { slug } = await params
  const facts = programmeFacts(data, slug)
  if (!facts) notFound()
  const p = facts.programme
  const faq = programmeFaq(data, facts)
  const siblings = data.programmes.filter((x) => x.slug !== slug).map((x) => indexEntry(data, x)).filter((e) => e.group === facts.group).sort((a, b) => b.cards.length - a.cards.length)
  const bestCards = facts.ranking.filter((n) => n.status === 'ok' && n.reachable).slice(0, 4)
  const guides = guidesForProgram(getGuideModel(), slug)
  const unit = unitWord(p.kind)

  return (
    <SiteShell current="/programs" surface="paper">
      <ProgrammeHero index={data} facts={facts} checked={RATES_CHECKED} />

      <Surface tone="night" pad="tight" id="target" aria-labelledby="pt-title" className="pt-band">
        <Container>
          <TargetHeader programme={p} title={`Reach a target in ${p.shortName}`} />
          <ReachTarget programme={slug} />
        </Container>
      </Surface>

      <Surface tone="paper" aria-labelledby="pr-title" id="routes">
        <Container>
          <header className="pp-section-head">
            <p className="pm-label">All routes in</p>
            <h2 id="pr-title" className="pp-section-head__title">Every card that reaches {p.shortName}</h2>
            <p className="pp-section-head__intro">Grouped by bank, best rate first. Rates without a mark are published by the bank.</p>
          </header>
          <RoutesIn index={data} facts={facts} />
          <StatusLegend className="mt-8" />
        </Container>
      </Surface>

      <Surface tone="paper-deep" aria-label="Where to next">
        <Container className="pp-onward">
          {bestCards.length ? (
            <ExplainedLinkRow
              title={`Cards that reach ${p.shortName} best`}
              links={bestCards.map((n) => {
                const c = data.card(n.card)!
                return {
                  href: `/cards/${c.slug}`,
                  label: c.name,
                  reason: `${formatNumber(n.pointsNeeded)} ${c.pointsName} for ${formatNumber(facts.target)} ${unit}${n.tier === 'reported' ? ', reported rate' : ''}${n.periods > 1 && n.period ? `, over ${numberWord(n.periods)} ${n.period}s` : ''}`,
                  media: <CardObject card={c} size="xs" tilt={false} shadow={false} />,
                }
              })}
            />
          ) : null}
          {siblings.length ? (
            <ExplainedLinkRow
              title={p.kind === 'hotel' ? 'Other hotel programmes' : `Also in ${groupTitle(facts.group)}`}
              links={siblings.slice(0, 6).map((s) => ({
                href: `/programs/${s.slug}`,
                label: s.name,
                reason: `${s.cards.length ? `${formatNumber(s.cards.length)} ${s.cards.length === 1 ? 'card reaches' : 'cards reach'} it` : 'No confirmed route'}${s.best ? `; ${s.bestLabel.toLowerCase()} ${s.best.text}` : ''}`,
                media: <ProgrammeMark slug={s.slug} kind={s.kind} size={36} />,
              }))}
            />
          ) : null}
          {guides.length ? (
            <ExplainedLinkRow
              title={`Guides that feature ${p.shortName}`}
              links={guides.map((g) => {
                const picks = g.picks.filter((x) => x.transfer.programSlug === slug).length
                return { href: `/guides/${g.slug}`, label: g.title, reason: `${capital(numberWord(picks))} of its ${numberWord(g.picks.length)} picks ${picks === 1 ? 'goes' : 'go'} to ${p.shortName}` }
              })}
            />
          ) : null}
        </Container>
      </Surface>

      {faq.length ? (
        <Surface tone="paper" aria-labelledby="pp-faq">
          <Container narrow>
            <p className="pm-label">Questions</p>
            <h2 id="pp-faq" className="pp-section-head__title">{possessive(p.shortName)} transfers, answered</h2>
            <div className="pp-faq">
              {faq.map((q, i) => (
                <details key={q.question} open={i < 2}>
                  <summary>{q.question}</summary>
                  <p>{q.answer}</p>
                </details>
              ))}
            </div>
          </Container>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)) }} />
        </Surface>
      ) : null}
    </SiteShell>
  )
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
