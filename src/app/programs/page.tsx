import type { CSSProperties } from 'react'
import { guideMetadata } from '@/components/guide/meta'
import { ProgrammeWall } from '@/components/programs/ProgrammeWall'
import { GROUP_ORDER, groupId, groupTitle, indexEntry, programmeFacts } from '@/components/programs/facts'
import { SiteShell } from '@/components/shell/SiteShell'
import { Container, Surface } from '@/components/ui/Surface'
import { ALLIANCE_ACCENTS } from '@/lib/guide/accents'
import { formatDate, formatNumber, numberWord, ratioText } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import Link from 'next/link'

export const dynamic = 'force-static'

export function generateMetadata() {
  return guideMetadata({
    title: 'Airline and hotel programmes Indian card points reach | PointsMax',
    description: 'Every airline and hotel programme Indian credit card points transfer to, grouped by alliance, with how many cards reach each and the best confirmed rate.',
    path: '/programs',
    sample: false,
  })
}

/** One line per group, from the facts: how many programmes, and the best confirmed rate into the group. */
function groupLine(group: (typeof GROUP_ORDER)[number]): string {
  const progs = data.programmes.filter((p) => programmeFacts(data, p.slug)?.group === group).map((p) => programmeFacts(data, p.slug)!)
  const best = progs
    .filter((f) => f.bestConfirmed)
    .sort((a, b) => b.bestConfirmed!.ratio[1] / b.bestConfirmed!.ratio[0] - a.bestConfirmed!.ratio[1] / a.bestConfirmed!.ratio[0] || b.numberedCards.length - a.numberedCards.length)[0]
  const reportedOnly = progs.filter((f) => f.numberedCards.length > 0 && f.stats.confirmedCards === 0).length
  const head = `${capital(numberWord(progs.length))} ${progs.length === 1 ? 'programme' : 'programmes'}`
  const rate = best?.bestConfirmed ? `; the best confirmed rate is ${ratioText(best.bestConfirmed.ratio)}, into ${best.programme.shortName}` : '; no bank confirms a rate here yet'
  const rep = reportedOnly ? `. ${capital(numberWord(reportedOnly))} ${reportedOnly === 1 ? 'is' : 'are'} reached only by reported routes` : ''
  return `${head}${rate}${rep}.`
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export default function ProgrammesIndexPage() {
  const entries = data.programmes.map((p) => indexEntry(data, p)).sort((a, b) => b.cards.length - a.cards.length || a.name.localeCompare(b.name))
  const groupLines = Object.fromEntries(GROUP_ORDER.map((g) => [g, groupLine(g)]))
  const airlines = entries.filter((e) => e.kind === 'airline').length
  return (
    <SiteShell current="/programs" surface="night">
      <Surface tone="night" pad="none" className="pw-hero" aria-labelledby="pw-title">
        <Container>
          <p className="pm-eyebrow">Programmes</p>
          <h1 id="pw-title" className="pw-hero__title">Pick where you want to go</h1>
          <p className="pw-hero__intro">
            The {formatNumber(airlines)} airline and {formatNumber(entries.length - airlines)} hotel programmes Indian card points move to. Open one and tell it how many miles you need: it ranks every card that gets there, within its caps.
          </p>
          <nav aria-label="Jump to a group" className="pw-jump">
            {GROUP_ORDER.map((g) => (
              <Link key={g} href={`#${groupId(g)}`} className="pw-jump__link pm-accent" style={{ '--accent': ALLIANCE_ACCENTS[g] } as CSSProperties}>
                <span className="pw-jump__dot" aria-hidden />{groupTitle(g)} <span className="pw-jump__n">{formatNumber(entries.filter((e) => e.group === g).length)}</span>
              </Link>
            ))}
          </nav>
        </Container>
      </Surface>
      <Surface tone="paper" pad="tight" aria-label="All programmes">
        <Container>
          <ProgrammeWall entries={entries} groupLines={groupLines} />
          <p className="pw-checked">Rates checked {formatDate(RATES_CHECKED)} · <Link href="/how-we-check">How we check</Link></p>
        </Container>
      </Surface>
    </SiteShell>
  )
}
