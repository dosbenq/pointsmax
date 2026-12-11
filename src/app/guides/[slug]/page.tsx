import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/shell/SiteShell'
import { GUIDE_SOURCES, guideBySlug } from '@/components/guides/content'
import { GuideBody } from '@/components/guides/GuideBody'
import { formatDate } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import { siteOrigin } from '@/config/site'
import { pageMetadata } from '@/lib/seo/meta'
import { article, breadcrumbList, crumbs, JsonLd } from '@/lib/seo/structured-data'
import '@/components/changes/changes.css'
import '@/components/guides/guides.css'

export const dynamicParams = false

export function generateStaticParams() {
  return GUIDE_SOURCES.map((g) => ({ slug: g.slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const guide = guideBySlug(data, slug)
  if (!guide) return {}
  return pageMetadata({ title: `${guide.title} | PointsMax`, description: guide.dek, path: `/guides/${slug}` })
}

/** A guide: a headline, a dated line, the short answer, the text, the live tables it calls for, and where to read next. */
export default async function GuidePage({ params }: Props) {
  const { slug } = await params
  const guide = guideBySlug(data, slug)
  if (!guide) notFound()
  const origin = siteOrigin()
  return (
    <SiteShell current="/guides">
      <JsonLd data={[article(origin, { title: guide.title, description: guide.dek, path: `/guides/${slug}`, dateModified: RATES_CHECKED }), breadcrumbList(origin, crumbs.guide(slug, guide.title))]} />
      <article className="pm-page gd-article">
        <header className="pm-pagehead gd-head">
          <p className="pm-muted gd-dateline">
            <Link href="/guides" className="pm-link">Guides</Link> · {guide.category} · Figures from rates checked <time dateTime={RATES_CHECKED}>{formatDate(RATES_CHECKED)}</time>
          </p>
          <h1 className="pm-display gd-title">{guide.title}</h1>
          <p className="pm-lead">{guide.dek}</p>
        </header>
        <div className="gd-text">
          <section aria-labelledby="gd-short-h" className="gd-short">
            <h2 id="gd-short-h" className="gd-short__title">The short answer</h2>
            {guide.short.map((t) => <p key={t}>{t}</p>)}
          </section>
          {guide.intro.map((t) => <p key={t}>{t}</p>)}
        </div>
        <GuideBody guide={guide} />
        {guide.sections.length ? (
          <div className="gd-text">
            {guide.sections.map((s, i) => (
              <section key={s.heading} aria-labelledby={`gd-s-${i}`}>
                <h2 id={`gd-s-${i}`} className="pm-h2">{s.heading}</h2>
                {s.body.map((t) => <p key={t}>{t}</p>)}
              </section>
            ))}
          </div>
        ) : null}
        {guide.related.length ? (
          <nav aria-labelledby="gd-next-h" className="gd-next">
            <h2 id="gd-next-h" className="pm-h2">Read next</h2>
            <ul>
              {guide.related.map((r) => (
                <li key={r.slug}>
                  <Link href={`/guides/${r.slug}`} className="gd-link">
                    <span className="gd-link__title">{r.title}</span>
                    <span className="gd-link__dek">{r.reason}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </article>
    </SiteShell>
  )
}
