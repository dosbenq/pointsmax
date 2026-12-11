import Link from 'next/link'
import { SiteShell } from '@/components/shell/SiteShell'
import { PlaceFinder, type PlaceOption } from '@/components/programs/PlaceFinder'
import { Emblem } from '@/components/ui/Emblem'
import { siteOrigin } from '@/config/site'
import { cheapestTo, placesWithPrices, pricesTo, type ClientProgramme, type ProgrammeProfile } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { profilesFile, programmeProfile } from '@/lib/guide/programme-profiles-data'
import { cardsReaching } from '@/lib/seo/og-content'
import { pageMetadata } from '@/lib/seo/meta'
import { itemList, JsonLd, lists } from '@/lib/seo/structured-data'
import '@/components/programs/programs.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Airline and hotel programmes: what they are and where they fly from India | PointsMax',
    description: 'Every airline and hotel programme Indian card points move to: what each one is, where it flies from India, and the award prices it publishes. Pick a destination to compare.',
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

function pricesWord(prof: ProgrammeProfile | null): string {
  if (!prof) return ''
  if (prof.awards.chart === 'prices') return prof.kind === 'hotel' ? 'Prices published' : 'Award prices here'
  if (prof.awards.chart === 'unread') return 'Chart not read yet'
  return prof.kind === 'hotel' ? 'No price chart' : 'No chart: prices move'
}

/** Every place with a published price, with the prices the finder shows (pricesTo(), cheapestTo()). */
function placeOptions(): PlaceOption[] {
  return placesWithPrices(profilesFile).map(({ place }) => {
    const cheap = cheapestTo(profilesFile, place.id, 'economy')
    return {
      id: place.id,
      name: place.name,
      region: place.region,
      prices: pricesTo(profilesFile, place.id).map((r) => ({
        programme: r.programme,
        name: data.programme(r.programme)!.shortName,
        to: r.row.from === 'India' ? r.row.to : `${r.row.from} to ${r.row.to}`,
        zone: r.row.zone,
        on: r.row.on,
        table: r.table.title,
        trip: r.trip,
        prices: r.row.prices,
      })),
      cheapest: cheap ? { programme: cheap.programme, name: data.programme(cheap.programme)!.shortName, miles: cheap.miles } : null,
    }
  })
}

// Before paint: the place in ?to= (read again by PlaceFinder after hydration).
const PF_PREPAINT = `try{var t=new URLSearchParams(location.search).get('to');if(t&&/^[a-z-]+$/.test(t))document.documentElement.dataset.pf=t}catch(e){}`

export default function ProgrammesIndexPage() {
  const byName = (a: ClientProgramme, b: ClientProgramme) => a.name.replace(/^the\s+/i, '').localeCompare(b.name.replace(/^the\s+/i, ''))
  return (
    <SiteShell current="/programs">
      <JsonLd data={itemList(siteOrigin(), 'Programmes', lists.programmes(data))} />
      <div className="pm-page">
        <div className="pm-pagehead">
          <h1 className="pm-display">Programmes</h1>
          <p className="pm-lead">
            {formatNumber(data.programmes.length)} airline and hotel programmes that Indian card points move to. Each page says what the programme is, where it flies from India, what a ticket or a night costs, and which cards reach it.
          </p>
        </div>
        <script dangerouslySetInnerHTML={{ __html: PF_PREPAINT }} />
        <PlaceFinder places={placeOptions()} />
        <div className="pi-groups">
          {GROUPS.map((g) => {
            const list = data.programmes.filter(g.test).sort(byName)
            if (!list.length) return null
            return (
              <section key={g.id} aria-labelledby={`pi-${g.id}`} className="pi-group">
                <h2 id={`pi-${g.id}`} className="pi-group__title">{g.title}</h2>
                <ul className="pi-list">
                  {list.map((p) => {
                    const prof = programmeProfile(p.slug)
                    const n = cardsReaching(data, p.slug).cards.length
                    const base = prof?.base.hubs[0] ? `${prof.base.hubs[0]}${prof.base.country && prof.base.country !== prof.base.hubs[0] ? `, ${prof.base.country}` : ''}` : prof?.base.country
                    const meta = [base, pricesWord(prof), n ? `${formatNumber(n)} ${n === 1 ? 'card' : 'cards'}` : 'No card confirmed'].filter(Boolean)
                    return (
                      <li key={p.slug}>
                        <Link href={`/programs/${p.slug}`} className="pi-link">
                          <Emblem slug={p.slug} size={36} />
                          <span className="pi-link__body">
                            <span className="pi-link__name">{p.name}</span>
                            {prof ? <span className="pi-link__line">{prof.line}</span> : null}
                            <span className="pi-link__meta">
                              {meta.map((m, i) => (
                                <span key={m} {...(i === 1 && prof?.awards.chart === 'prices' ? { 'data-prices': '' } : {})}>{m}</span>
                              ))}
                            </span>
                          </span>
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
