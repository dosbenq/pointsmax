import Link from 'next/link'
import { SiteShell } from '@/components/shell/SiteShell'
import { Emblem } from '@/components/ui/Emblem'
import { siteOrigin } from '@/config/site'
import type { ClientProgramme } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { cardsReaching } from '@/lib/seo/og-content'
import { pageMetadata } from '@/lib/seo/meta'
import { itemList, JsonLd, lists } from '@/lib/seo/structured-data'
import '@/components/programs/programs.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Airline and hotel programmes Indian card points reach | PointsMax',
    description: 'Every airline and hotel programme Indian credit card points transfer to, grouped by alliance, with how many cards reach each.',
    path: '/programs',
  })
}

const GROUPS: { id: string; title: string; test: (p: ClientProgramme) => boolean }[] = [
  { id: 'star-alliance', title: 'Star Alliance', test: (p) => p.kind === 'airline' && p.alliance === 'Star Alliance' },
  { id: 'oneworld', title: 'oneworld', test: (p) => p.kind === 'airline' && p.alliance === 'oneworld' },
  { id: 'skyteam', title: 'SkyTeam', test: (p) => p.kind === 'airline' && p.alliance === 'SkyTeam' },
  { id: 'other-airlines', title: 'Other airlines', test: (p) => p.kind === 'airline' && !['Star Alliance', 'oneworld', 'SkyTeam'].includes(p.alliance ?? '') },
  { id: 'hotels', title: 'Hotels', test: (p) => p.kind === 'hotel' },
]

export default function ProgrammesIndexPage() {
  const byName = (a: ClientProgramme, b: ClientProgramme) => a.name.replace(/^the\s+/i, '').localeCompare(b.name.replace(/^the\s+/i, ''))
  return (
    <SiteShell current="/programs">
      <JsonLd data={itemList(siteOrigin(), 'Programmes', lists.programmes(data))} />
      <div className="pm-page">
        <div className="pm-pagehead">
          <h1 className="pm-display">Programmes</h1>
          <p className="pm-lead">
            {formatNumber(data.programmes.length)} airline and hotel programmes that Indian card points move to. Open one to see which cards reach it and how many points it takes.
          </p>
        </div>
        <div className="pi-groups">
          {GROUPS.map((g) => {
            const list = data.programmes.filter(g.test).sort(byName)
            if (!list.length) return null
            return (
              <section key={g.id} aria-labelledby={`pi-${g.id}`} className="pi-group">
                <h2 id={`pi-${g.id}`} className="pi-group__title">{g.title}</h2>
                <ul className="pi-list">
                  {list.map((p) => {
                    const n = cardsReaching(data, p.slug).cards.length
                    return (
                      <li key={p.slug}>
                        <Link href={`/programs/${p.slug}`} className="pi-link">
                          <Emblem slug={p.slug} size={32} />
                          <span className="pi-link__name">{p.name}</span>
                          <span className="pi-link__n">{n ? `${formatNumber(n)} ${n === 1 ? 'card' : 'cards'}` : 'Not confirmed'}</span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      </div>
    </SiteShell>
  )
}
