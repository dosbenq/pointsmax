import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { CSSProperties } from 'react'
import { BalanceDeck } from '@/components/cards/BalanceDeck'
import { CardPageState } from '@/components/cards/CardPageState'
import { BankAlternatives, CardAnatomy, CardFaq, CardOnward, SimilarReach } from '@/components/cards/CardSections'
import { CardStickyBar, HeroCard, HeroWalletButton } from '@/components/cards/HeroBits'
import { ChangeWhen } from '@/components/ui/ChangeDate'
import { RouteList } from '@/components/cards/RouteList'
import { changeLine, heroFigure, numberedRoutes, rateHeadline, unconfirmedRoutes } from '@/components/cards/facts'
import '@/components/cards/cards.css'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { StatusMark, StatusLegend } from '@/components/ui/StatusMark'
import { Container, Surface } from '@/components/ui/Surface'
import { bankShortName, formatDate, formatNumber, numberWord } from '@/lib/guide/calc'
import { bankAccent } from '@/lib/guide/accents'
import { data, EXAMPLE_POINTS, RATES_CHECKED } from '@/lib/guide/client-data'
import { getGuideModel } from '@/lib/guide/load'
import { guidesForCard } from '@/lib/guide/model'
import { SectionHead } from '@/components/ui/editorial'

export const dynamicParams = false

export function generateStaticParams() {
  return data.cards.map((c) => ({ slug: c.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const card = data.card(slug)
  if (!card) return {}
  const n = new Set(numberedRoutes(data, slug).map((r) => r.programme)).size
  return guideMetadata({
    title: `Where ${card.name} points can go | PointsMax`,
    description: n > 0
      ? `The ${n === 1 ? 'airline programme' : `${n} airline and hotel programmes`} ${card.name} ${card.pointsName} transfer to, with the rate, the caps and what ${formatNumber(EXAMPLE_POINTS)} points become.`
      : `${card.name}: no airline or hotel transfer that we could find, and the cards from the same bank that do transfer.`,
    path: `/cards/${slug}`,
    sample: false,
  })
}

function HeroNumber({ slug }: { slug: string }) {
  const f = heroFigure(data, slug)
  if (f.kind === 'none') {
    return (
      <div className="pmc-heronum">
        <p className="pm-label">Airline and hotel programmes</p>
        <p className="pmc-heronum__value pmc-heronum__value--word">None</p>
        <p className="pmc-heronum__sub">We found no transfer from this card.</p>
      </div>
    )
  }
  if (f.kind === 'rate') {
    return (
      <div className="pmc-heronum">
        <p className="pm-label">Best rate, published by the bank</p>
        <p className="pmc-heronum__value pm-num">{formatNumber(f.ratio[0])}<span className="pmc-heronum__sep">:</span>{formatNumber(f.ratio[1])}</p>
        <p className="pmc-heronum__sub">{rateHeadline(f.ratio, f.unit)}, to {data.programme(f.programme)?.name}</p>
      </div>
    )
  }
  const parts = [f.airlines ? `${numberWord(f.airlines)} ${f.airlines === 1 ? 'airline' : 'airlines'}` : null, f.hotels ? `${numberWord(f.hotels)} hotel ${f.hotels === 1 ? 'group' : 'groups'}` : null].filter(Boolean)
  return (
    <div className="pmc-heronum">
      <p className="pm-label">Programmes reached</p>
      <p className="pmc-heronum__value pm-num">{formatNumber(f.value)}<span className="pmc-heronum__of">/{formatNumber(f.of)}</span></p>
      <p className="pmc-heronum__sub">{parts.join(' and ')}, of the {formatNumber(f.of)} programmes we track</p>
    </div>
  )
}

export default async function CardPage({ params }: Props) {
  const { slug } = await params
  const card = data.card(slug)
  if (!card) notFound()
  const bank = data.bank(card.bank)
  const accent = bankAccent(card.bank)
  const numbered = numberedRoutes(data, slug)
  const none = numbered.length === 0 && unconfirmedRoutes(data, slug).length === 0
  const notice = changeLine(data, slug)
  const guides = guidesForCard(getGuideModel(), slug)
  const short = bank ? bankShortName(bank.name) : card.bank
  const hasReported = numbered.some((r) => r.tier === 'reported') || unconfirmedRoutes(data, slug).length > 0

  return (
    <GuideShell sample={false} current="/cards" surface="night">
      <CardPageState card={slug}>
        <Surface tone="night" pad="none" className="pmc-hero pm-accent" style={{ '--accent': accent } as CSSProperties}>
          <Container className="pmc-hero__grid">
            <div className="pmc-hero__text">
              <nav aria-label="Breadcrumb" className="pmc-crumbs">
                <Link href="/cards">Cards</Link>
                <span aria-hidden>/</span>
                <Link href={`/banks/${card.bank}`}>{bank?.name}</Link>
              </nav>
              <h1 className="pmc-hero__name">{card.name}</h1>
              <p className="pmc-hero__currency">Earns <strong>{card.pointsName}</strong></p>
              <HeroNumber slug={slug} />
              {card.availability !== 'open' ? (
                <p className="pmc-hero__status">
                  {card.availability === 'closed' ? 'Reported closed to new applicants.' : 'By invitation only.'} <StatusMark tier={card.availabilityTier === 'confirmed' ? null : card.availabilityTier} compact />
                  {' '}{numbered.length ? 'Its points still move for people who hold it.' : null}
                  {numbered.length && card.availability === 'closed' ? <> <a href="#similar" className="pmc-inline-link">Cards with similar reach</a></> : null}
                </p>
              ) : null}
              {notice ? (
                <div className="pmc-notice" role="note">
                  <ChangeWhen effective={notice.effective} className="pmc-notice__when" />
                  <p className="pmc-notice__text">{notice.text}</p>
                  {notice.kind === 'transfer' ? <a href="#where" className="pmc-inline-link">See the numbers from {notice.date}</a> : null}
                </div>
              ) : null}
              <div className="pmc-hero__actions">
                <HeroWalletButton card={slug} />
                {!none ? <a href="#where" className="pm-btn pm-btn--ghost">Where the points go <span aria-hidden>↓</span></a> : null}
                {!none ? <Link href={`/compare?cards=${slug}`} className="pm-btn pm-btn--ghost">Compare</Link> : null}
              </div>
              <p className="pmc-hero__checked">Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time> · <Link href="/how-we-check">How we check</Link></p>
            </div>
            <HeroCard card={slug} />
          </Container>
        </Surface>

        {!none ? (
          <>
            <Surface tone="night" pad="none" id="where" className="pmc-deckband pm-accent scroll-mt-4" style={{ '--accent': accent } as CSSProperties} aria-labelledby="where-h">
              <Container>
                <SectionHead id="where-h" eyebrow="The instrument" title="Where the points go" lead={<>Type a balance and every figure below follows it, limited by the caps, minimums and steps {short} sets.</>} />
                <BalanceDeck />
              </Container>
            </Surface>
            <Surface tone="paper" pad="none" className="pmc-routesband">
              <Container>
                <RouteList />
                {hasReported ? <StatusLegend className="pmc-legend" /> : null}
              </Container>
            </Surface>
            {numbered.length ? (
              <Surface tone="paper-deep" pad="tight" aria-label="Anatomy">
                <Container><CardAnatomy card={slug} /></Container>
              </Surface>
            ) : null}
            <Surface tone="paper" pad="tight" id="similar" aria-labelledby="similar-h" className="scroll-mt-4">
              <Container>
                <SectionHead id="similar-h" eyebrow="Same DNA" title="Reaches the same programmes" lead={<>Other cards ranked by how many of this card&apos;s programmes they also reach. If you hold one, you may not need the other.</>} />
                <div className="mt-8"><SimilarReach card={slug} /></div>
              </Container>
            </Surface>
          </>
        ) : (
          <Surface tone="paper" pad="tight" aria-labelledby="instead-h">
            <Container>
              <SectionHead id="instead-h" eyebrow={<>{short}</>} title={<>{short} cards that do transfer</>} lead={<>{card.pointsName} from {card.name} do not move to airline or hotel programmes we track. These {short} cards do, most programmes first.</>} />
              <div className="mt-8"><BankAlternatives card={slug} /></div>
            </Container>
          </Surface>
        )}

        <Surface tone="paper" pad="tight" aria-label="Onward and questions">
          <Container className="pmc-tail">
            <CardOnward card={slug} guides={guides} />
            <div>
              <p className="pm-label">Questions</p>
              <CardFaq card={slug} />
              {!none ? <p className="pmc-faq__note">Figures in these answers use an example balance of {formatNumber(EXAMPLE_POINTS)} {card.pointsName}.</p> : null}
            </div>
          </Container>
        </Surface>
        <CardStickyBar card={slug} balance={!none} />
      </CardPageState>
    </GuideShell>
  )
}
