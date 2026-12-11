import Link from 'next/link'
import { SiteShell } from '@/components/shell/SiteShell'
import { bankCards } from '@/components/banks/model'
import { CardPic } from '@/components/ui/CardPic'
import { bankStats } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { siteOrigin } from '@/config/site'
import { pageMetadata } from '@/lib/seo/meta'
import { itemList, JsonLd, lists } from '@/lib/seo/structured-data'
import '@/components/banks/banks.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Indian banks and how their card points transfer | PointsMax',
    description: 'Each Indian bank whose card points move to airline and hotel programmes: its points, its limits, how long transfers take and what it has announced.',
    path: '/banks',
  })
}

export default function BanksIndexPage() {
  return (
    <SiteShell current="/banks">
      <JsonLd data={itemList(siteOrigin(), 'Banks', lists.banks(data))} />
      <div className="pm-page">
        <div className="pm-pagehead">
          <p className="pm-muted bk-crumb"><Link href="/cards" className="pm-link">Cards</Link></p>
          <h1 className="pm-display">Banks</h1>
          <p className="pm-lead">
            How each bank’s card points move to airlines and hotels: its points, its limits, how long transfers take and what it has announced.
          </p>
        </div>
        <ul className="bk-list">
          {data.banks.map((b) => {
            const s = bankStats(data, b.slug)
            const top = bankCards(data, b.slug)[0]
            return (
              <li key={b.slug}>
                <Link href={`/banks/${b.slug}`} className="bk-row pm-grow">
                  {top ? <CardPic card={top.card} /> : <span />}
                  <span className="bk-row__text">
                    <span className="bk-row__name">{b.name}</span>
                    <span className="bk-row__meta">{formatNumber(s.cards)} {s.cards === 1 ? 'card' : 'cards'} · reaches {formatNumber(s.programmes)} {s.programmes === 1 ? 'programme' : 'programmes'}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </SiteShell>
  )
}
