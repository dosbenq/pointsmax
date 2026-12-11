import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/shell/SiteShell'
import { CardRoutes } from '@/components/cards/CardRoutes'
import { CardReview } from '@/components/cards/CardReview'
import { AddToWallet } from '@/components/ui/AddToWallet'
import { CardPic } from '@/components/ui/CardPic'
import { StatusMark } from '@/components/ui/StatusMark'
import { vtStyle } from '@/components/ui/vt-names'
import { data } from '@/lib/guide/client-data'
import { reachedProgrammes } from '@/lib/seo/og-content'
import { pageMetadata } from '@/lib/seo/meta'
import { bankShortName } from '@/lib/guide/calc'
import '@/components/cards/cards.css'
import '@/components/banks/onward.css'

export const dynamicParams = false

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
    title: `Where ${card.name} points can go | PointsMax`,
    description: n > 0
      ? `The ${n === 1 ? 'programme' : `${n} airline and hotel programmes`} ${card.name} ${card.pointsName} transfer to, with the rate, the limit, the transfer time and what your points become.`
      : `${card.name}: no airline or hotel transfer that we could confirm.`,
    path: `/cards/${slug}`,
  })
}

export default async function CardPage({ params }: Props) {
  const { slug } = await params
  const card = data.card(slug)
  if (!card) notFound()
  const bank = data.bank(card.bank)
  const hasRoutes = data.routesForCard(slug).length > 0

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
                {card.availabilityTier !== 'confirmed' ? <> <StatusMark tier={card.availabilityTier} /></> : null}
              </p>
            ) : null}
            <AddToWallet card={slug} name={card.name} className="cp-add" />
            <p className="ow-line">
              {hasRoutes ? <Link href={`/compare?cards=${slug}`} className="pm-link">Compare with another card</Link> : null}
              <Link href={`/banks/${card.bank}`} className="pm-link">How {bankShortName(bank?.name ?? card.bank)} transfers work</Link>
            </p>
          </div>
        </div>

        <CardReview card={slug} />

        <section aria-labelledby="cp-where" className="cp-where">
          <h2 id="cp-where" className="pm-h2">Where {card.pointsName} go</h2>
          {hasRoutes ? <CardRoutes card={slug} /> : <p className="pm-lead">We found no airline or hotel programme that {card.pointsName} move to.</p>}
        </section>
      </div>
    </SiteShell>
  )
}
