import Link from 'next/link'
import { StatusChip } from '@/components/changes/DateAware'
import { GuideShell } from '@/components/guide/GuideShell'
import { guideMetadata } from '@/components/guide/meta'
import { allGuides, GROUPS, type Guide } from '@/components/guides/content'
import { GuideScene } from '@/components/guides/GuideParts'
import { Container, Surface } from '@/components/ui/Surface'
import { BRAND_ACCENT, accentStyle, bankAccent, programmeAccent } from '@/lib/guide/accents'
import { daysBetween, formatDate, numberWord, todayISO } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'

export const dynamic = 'force-static'

/** A change guide leads the index while its date is this close (or has just passed). */
const FEATURE_WINDOW_DAYS = 60

export function generateMetadata() {
  return guideMetadata({
    title: 'Guides | PointsMax',
    description: 'Guides that each answer one question about Indian card points, with live numbers from the same engine as the rest of the site.',
    path: '/guides',
    sample: false,
  })
}

function accentOf(g: Guide): string {
  if (g.kind === 'reach' && g.reach?.[0]) {
    const p = data.programme(g.reach[0].programme)
    if (p) return programmeAccent(p)
  }
  const card = data.card(g.change?.card ?? g.stage[0])
  return card ? bankAccent(card.bank) : BRAND_ACCENT
}

function Tile({ guide, buildDate }: { guide: Guide; buildDate: string }) {
  return (
    <Link href={`/guides/${guide.slug}`} className="pm-g-tile pm-accent" style={accentStyle(accentOf(guide))}>
      <div className="pm-g-tile__stage"><GuideScene guide={guide} size="tile" /></div>
      <div className="pm-g-tile__body">
        <p className="pm-g-tile__eyebrow">
          {guide.category}
          {guide.change ? <StatusChip effective={guide.change.effective} buildDate={buildDate} className="pm-chip-status" /> : null}
        </p>
        <h3 className="pm-g-tile__title">{guide.title}</h3>
        <p className="pm-g-tile__dek">{guide.dek}</p>
        <p className="pm-g-tile__go">Read the guide <span aria-hidden>→</span></p>
      </div>
    </Link>
  )
}

/**
 * The guides, grouped by job (changing soon, reach a programme, understand
 * your card), each a little scene with its cards and emblems. While an
 * announced change is near, its guide leads the page.
 */
export default function GuidesIndexPage() {
  const buildDate = todayISO()
  const guides = allGuides(data)
  const near = guides
    .filter((g) => g.change && Math.abs(daysBetween(buildDate, g.change.effective)) <= FEATURE_WINDOW_DAYS)
    .sort((a, b) => a.change!.effective.localeCompare(b.change!.effective))
  const lead = near[0] ?? null

  return (
    <GuideShell sample={false} current="/guides" surface="night">
      <Surface tone="night" pad="tight" className="overflow-hidden">
        <Container className="pb-4 pt-6 md:pt-10">
          <p className="pm-label text-accent">Guides</p>
          <h1 className="mt-5 max-w-[44rem] font-display text-g-h1 font-light text-fg [font-variation-settings:'opsz'_144]">One question each, answered with live numbers.</h1>
          <p className="mt-6 max-w-[38rem] text-g-lead text-fg-soft">
            {numberWord(guides.length).replace(/^./, (c) => c.toUpperCase())} guides, each worked out by the same engine as the rest of the site, within every cap and with every announced change. Rates checked {formatDate(RATES_CHECKED)}.
          </p>
          {lead ? (
            <div className={near.length > 1 ? 'mt-10 grid gap-5 lg:grid-cols-[2fr_1fr]' : 'mt-10'}>
            <Link href={`/guides/${lead.slug}`} className="pm-g-tile pm-g-feature pm-accent" style={accentStyle(accentOf(lead))} data-surface="paper">
              <div className="pm-g-tile__stage rounded-[var(--pm-r-md)]"><GuideScene guide={lead} size="hero" /></div>
              <div className="pm-g-tile__body">
                <p className="pm-g-tile__eyebrow">Changing soon <StatusChip effective={lead.change!.effective} buildDate={buildDate} className="pm-chip-status" /></p>
                <h2 className="pm-g-tile__title !text-[clamp(1.5rem,1.2rem+1.2vw,2.25rem)]">{lead.title}</h2>
                <p className="pm-g-tile__dek !text-[1rem]">{lead.dek}</p>
                <p className="pm-g-tile__go">Read the guide <span aria-hidden>→</span></p>
              </div>
            </Link>
            {near.slice(1).map((g) => <div key={g.slug} data-surface="paper" className="grid"><Tile guide={g} buildDate={buildDate} /></div>)}
            </div>
          ) : null}
        </Container>
      </Surface>

      <Surface tone="paper" pad="section">
        <Container>
          {GROUPS.map((group) => {
            const list = guides.filter((g) => g.group === group.id && !near.includes(g))
            if (!list.length) return null
            return (
              <section key={group.id} className="pm-g-group" aria-labelledby={`group-${group.id}`}>
                <header className="pm-g-group__head">
                  <h2 id={`group-${group.id}`} className="pm-g-group__title">{group.title}</h2>
                  <p className="pm-g-group__line">{group.line}</p>
                </header>
                <div className="pm-g-tiles">
                  {list.map((g) => <Tile key={g.slug} guide={g} buildDate={buildDate} />)}
                </div>
              </section>
            )
          })}
        </Container>
      </Surface>
    </GuideShell>
  )
}
