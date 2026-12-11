import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/shell/SiteShell'
import { CardRoutes } from '@/components/cards/CardRoutes'
import { CardBenefitsSection, CardEarns, CardFees, CardRating, CardVerdict, CardWho, SECTION_IDS } from '@/components/cards/CardReview'
import { AddToWallet } from '@/components/ui/AddToWallet'
import { CardPic } from '@/components/ui/CardPic'
import { vtStyle } from '@/components/ui/vt-names'
import { data } from '@/lib/guide/client-data'
import { reachedProgrammes } from '@/lib/seo/og-content'
import { pageMetadata } from '@/lib/seo/meta'
import { bankShortName } from '@/lib/guide/calc'
import { verdictOf } from '@/lib/guide/card-facts-data'
import '@/components/cards/cards.css'
import '@/components/cards/card-page.css'
import '@/components/banks/onward.css'

export const dynamicParams = false

const CONTENTS = [
  { id: SECTION_IDS.rating, label: 'Rating' },
  { id: SECTION_IDS.take, label: 'Our take' },
  { id: SECTION_IDS.use, label: 'Getting the most' },
  { id: SECTION_IDS.earns, label: 'Earning' },
  { id: SECTION_IDS.benefits, label: 'Benefits' },
  { id: SECTION_IDS.fees, label: 'Fees' },
  { id: SECTION_IDS.who, label: 'Who can get it' },
  { id: SECTION_IDS.where, label: 'Transfers' },
]

export function generateStaticParams() {
  return data.cards.map((c) => ({ slug: c.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const card = data.card(slug)
  if (!card) return {}
  const n = reachedProgrammes(data, slug).length
  return pageMetadata({
    title: `${card.name} review: rating, benefits and where its points go | PointsMax`,
    description: `Our rating of the ${card.name} with its four parts, who it suits, its benefits, fees and eligibility, how to get the most from it${n > 0 ? `, and the ${n === 1 ? 'programme' : `${n} airline and hotel programmes`} its ${card.pointsName} move to` : ''}.`,
    path: `/cards/${slug}`,
  })
}

export default async function CardPage({ params }: Props) {
  const { slug } = await params
  const card = data.card(slug)
  if (!card) notFound()
  const bank = data.bank(card.bank)
  const hasRoutes = data.routesForCard(slug).length > 0
  const hasTips = verdictOf(slug).tips.length > 0

  return (
    <SiteShell current="/cards">
      <div className="pm-page">
        <div className="cp-head">
          <div className="cp-head__pic pm-well">
            <CardPic card={card} priority style={vtStyle('card', slug)} />
          </div>
          <div>
            <p className="pm-muted cp-crumb"><Link href="/cards" className="pm-link">Cards</Link> · <Link href={`/cards?bank=${card.bank}`} className="pm-link">{bank?.name}</Link></p>
            <h1 className="pm-display cp-title">{card.name}</h1>
            <p className="cp-earns">Earns <strong>{card.pointsName}</strong></p>
            {card.availability !== 'open' ? (
              <p className="cp-status">
                {card.availability === 'closed' ? 'Closed to new applicants. Its points still move for people who hold it.' : 'By invitation only.'}
              </p>
            ) : null}
            <AddToWallet card={slug} name={card.name} className="cp-add" />
          </div>
        </div>

        <nav className="cpn" aria-label="On this page">
          {CONTENTS.filter((x) => (x.id !== SECTION_IDS.where || hasRoutes) && (x.id !== SECTION_IDS.use || hasTips)).map((x) => <a key={x.id} href={`#${x.id}`}>{x.label}</a>)}
        </nav>

        <CardRating card={slug} />
        <CardVerdict card={slug} />
        <CardEarns card={slug} />
        <CardBenefitsSection card={slug} />
        <CardFees card={slug} />
        <CardWho card={slug} />

        <section id={SECTION_IDS.where} aria-labelledby="cp-where" className="cr-section cp-where">
          <h2 id="cp-where" className="pm-h2">Where {card.pointsName} go</h2>
          {hasRoutes ? <CardRoutes card={slug} /> : <p className="pm-lead">We found no airline or hotel programme that {card.pointsName} move to.</p>}
        </section>

        <p className="ow-line cp-links">
          {hasRoutes ? <Link href={`/compare?cards=${slug}`} className="pm-link">Compare with another card</Link> : null}
          <Link href={`/banks/${card.bank}`} className="pm-link">How {bankShortName(bank?.name ?? card.bank)} transfers work</Link>
          <Link href="/cards?sort=rating" className="pm-link">Every card by rating</Link>
        </p>
      </div>
    </SiteShell>
  )
}
