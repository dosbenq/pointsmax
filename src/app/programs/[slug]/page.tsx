import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/shell/SiteShell'
import { ProgrammeCards } from '@/components/programs/ProgrammeCards'
import { Emblem } from '@/components/ui/Emblem'
import { data } from '@/lib/guide/client-data'
import { cardsReaching } from '@/lib/seo/og-content'
import { pageMetadata } from '@/lib/seo/meta'
import { allianceLabel } from '@/lib/guide/words'
import { STORAGE_KEY } from '@/lib/guide/store/wallet-keys'
import { GUIDE_SOURCES, guideBySlug } from '@/components/guides/content'
import '@/components/programs/programs.css'
import '@/components/banks/onward.css'

export const dynamicParams = false

export function generateStaticParams() {
  return data.programmes.map((p) => ({ slug: p.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const p = data.programme(slug)
  if (!p) return {}
  const { cards } = cardsReaching(data, slug)
  return pageMetadata({
    title: `Indian cards that transfer to ${p.name} | PointsMax`,
    description: cards.length
      ? `The ${cards.length === 1 ? 'Indian card' : `${cards.length} Indian cards`} whose points move to ${p.name}, with the rate, the limit, the transfer time and the points a target takes.`
      : `${p.name}: no Indian card transfer that we could confirm.`,
    path: `/programs/${slug}`,
  })
}

export default async function ProgrammePage({ params }: Props) {
  const { slug } = await params
  const p = data.programme(slug)
  if (!p) notFound()
  // Before paint: when the reader's saved wallet holds a card that reaches this
  // programme, the table (which moves those cards to the top after hydration)
  // stays hidden until then, so its rows never jump.
  const guide = GUIDE_SOURCES.find((g) => g.reach?.some((r) => r.programme === slug))
  const here = [...new Set(data.routesForProgramme(slug).flatMap((r) => r.cards))]
  const prepaint = `try{var w=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null'),h=${JSON.stringify(here)};if(w&&w.cards&&w.cards.some(function(c){return h.indexOf(c.card)>-1}))document.documentElement.dataset.heldHere=''}catch(e){}`
  return (
    <SiteShell current="/programs">
      <div className="pm-page">
        <div className="pp-head">
          <Emblem slug={slug} size={72} eager />
          <div>
            <p className="pm-muted pp-crumb"><Link href="/programs" className="pm-link">Programmes</Link> · {allianceLabel(p)}</p>
            <h1 className="pm-display pp-title">{p.name}</h1>
          </div>
        </div>
        <section aria-labelledby="pp-cards" className="pp-cards">
          <h2 id="pp-cards" className="pm-h2">Cards that transfer here</h2>
          <script dangerouslySetInnerHTML={{ __html: prepaint }} />
          <ProgrammeCards programme={slug} />
          {guide ? <p className="ow-line">Guide: <Link href={`/guides/${guide.slug}`} className="pm-link">{guideBySlug(data, guide.slug)?.title}</Link></p> : null}
        </section>
      </div>
    </SiteShell>
  )
}
