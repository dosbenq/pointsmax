import Link from 'next/link'
import { SiteShell } from '@/components/shell/SiteShell'
import { allGuides, GROUPS } from '@/components/guides/content'
import { data } from '@/lib/guide/client-data'
import { siteOrigin } from '@/config/site'
import { pageMetadata } from '@/lib/seo/meta'
import { itemList, JsonLd } from '@/lib/seo/structured-data'
import '@/components/guides/guides.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Guides to Indian card points transfers | PointsMax',
    description: 'Short guides to moving Indian credit card points to airlines and hotels: announced rate changes, which cards reach a programme, limits, and the checks before a transfer. Every figure from the bank data.',
    path: '/guides',
  })
}

/** The guides, grouped, each with its one-line summary. */
export default function GuidesIndexPage() {
  const guides = allGuides(data)
  return (
    <SiteShell current="/guides">
      <JsonLd data={itemList(siteOrigin(), 'Guides', guides.map((g) => ({ name: g.title, path: `/guides/${g.slug}` })))} />
      <div className="pm-page">
        <div className="pm-pagehead">
          <h1 className="pm-display">Guides</h1>
          <p className="pm-lead">
            Short answers to the questions that come up before a transfer. Every figure in them is worked out from the banks’ terms, so it changes when they do.
          </p>
        </div>
        <div className="gd-index">
          {GROUPS.map((group) => {
            const list = guides.filter((g) => g.group === group.id)
            if (!list.length) return null
            return (
              <section key={group.id} aria-labelledby={`gd-${group.id}`} className="gd-index__group">
                <h2 id={`gd-${group.id}`} className="gd-index__title">{group.title}</h2>
                <ul>
                  {list.map((g) => (
                    <li key={g.slug}>
                      <Link href={`/guides/${g.slug}`} className="gd-link">
                        <span className="gd-link__title">{g.title}</span>
                        <span className="gd-link__dek">{g.dek}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
    </SiteShell>
  )
}
