import Link from 'next/link'
import type { CSSProperties } from 'react'
import { CardsIndex, type IndexBank, type IndexProgramme } from '@/components/cards/CardsIndex'
import { fitGroupOf, indexEntries } from '@/components/cards/facts'
import '@/components/cards/cards.css'
import '@/components/cards/index.css'
import { CardDeck } from '@/components/guide/art/cards/CardExtras'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { Container, Surface } from '@/components/ui/Surface'
import { bankShortName, formatDate, formatNumber, type ClientCard } from '@/lib/guide/calc'
import { bankAccent } from '@/lib/guide/accents'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Cards | PointsMax',
    description: 'Every Indian credit card we track whose points can move to airline and hotel programmes, grouped by bank, filtered by programme, alliance and announced change.',
    path: '/cards',
    sample: false,
  })
}

export default function CardsIndexPage() {
  const entries = indexEntries(data)
  const cards: Record<string, ClientCard> = Object.fromEntries(data.cards.map((c) => [c.slug, c]))
  const banks: IndexBank[] = data.banks.map((b) => ({ slug: b.slug, name: b.name, short: bankShortName(b.name), accent: bankAccent(b.slug) }))
  const programmes: IndexProgramme[] = data.programmes
    .map((p) => ({ slug: p.slug, name: p.name, group: fitGroupOf(data, p.slug) }))
    .sort((a, b) => a.name.replace(/^the\s+/i, '').localeCompare(b.name.replace(/^the\s+/i, '')))
  const transferring = entries.filter((e) => e.programmes.length > 0).length
  const changing = entries.filter((e) => e.change).length
  const deck = entries.filter((e) => e.featured && cards[e.slug].art).slice(0, 16).filter((_, i) => i % 3 === 0).map((e) => e.slug).slice(0, 5)

  return (
    <GuideShell sample={false} current="/cards" surface="night">
      <Surface tone="night" pad="none" className="pmc-ihero">
        <Container className="pmc-ihero__grid">
          <div>
            <p className="pm-label">Cards</p>
            <h1 className="pmc-ihero__title">Every card, on the table</h1>
            <p className="pmc-lead">
              {formatNumber(entries.length)} Indian cards from {formatNumber(banks.length)} banks. {formatNumber(transferring)} of them move points to airline or hotel programmes
              {changing ? <>, and {formatNumber(changing)} {changing === 1 ? 'has' : 'have'} an announced change</> : null}. Pick one to see where its points go, within every cap.
            </p>
            <nav aria-label="Banks" className="pmc-ihero__banks">
              {banks.map((b) => (
                <Link key={b.slug} href={`/banks/${b.slug}`} className="pmc-bankpill pm-accent" style={{ '--accent': b.accent } as CSSProperties}>
                  <span aria-hidden className="pmc-chip__dot" />{b.short}
                  <span className="pmc-chip__n">{formatNumber(entries.filter((e) => e.bank === b.slug).length)}</span>
                </Link>
              ))}
            </nav>
            <p className="pmc-hero__checked">Rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time> · <Link href="/how-we-check">How we check</Link></p>
          </div>
          <div className="pmc-ihero__deck" aria-hidden>
            <CardDeck slugs={deck} width={250} spread={8} />
          </div>
        </Container>
      </Surface>
      <Surface tone="paper" pad="none" className="pmc-indexband">
        <Container>
          <CardsIndex entries={entries} cards={cards} banks={banks} programmes={programmes} />
        </Container>
      </Surface>
    </GuideShell>
  )
}
