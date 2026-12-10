import Link from 'next/link'
import type { CSSProperties } from 'react'
import { formatDate, formatNumber, numberWord, periodWord, ratioText, unitWord } from '@/lib/guide/calc/format'
import type { DataIndex } from '@/lib/guide/calc'
import { programmeAccent } from '@/lib/guide/accents'
import { Container } from '../ui/Surface'
import { StatusMark } from '../ui/StatusMark'
import { vtStyle } from '../ui/vt-names'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import { groupId, groupTitle, listNames, programmeLine, roomText, type ProgrammeFacts } from './facts'
import './programs.css'

/**
 * The programme's head: a ground tinted by its alliance, the emblem large on
 * a lit plinth (it arrives from the index with a view transition), the name,
 * one generated line, and the computed stats.
 */
export function ProgrammeHero({ index, facts, checked }: { index: DataIndex; facts: ProgrammeFacts; checked: string }) {
  const p = facts.programme
  const names = (slugs: string[], max = 2) => listNames(slugs.map((s) => index.card(s)?.name ?? s), max)
  const best = facts.bestConfirmed ?? facts.bestReported
  const bestTier = facts.bestConfirmed ? 'confirmed' : 'reported'
  return (
    <section className="pp-hero pm-accent" data-surface="night" data-dusk="" style={{ '--accent': programmeAccent(p) } as CSSProperties} aria-labelledby="pp-title">
      <div className="pp-hero__ground" aria-hidden />
      <Container className="pp-hero__grid">
        <div className="pp-hero__text">
          <nav aria-label="Breadcrumb" className="pp-crumbs">
            <Link href="/programs">Programmes</Link>
            <span aria-hidden>/</span>
            <Link href={`/programs#${groupId(facts.group)}`}>{groupTitle(facts.group)}</Link>
          </nav>
          <p className="pp-hero__eyebrow">{p.kind === 'hotel' ? 'Hotel programme' : p.alliance ?? 'Unaligned airline'} · {p.operator}</p>
          <h1 id="pp-title" className="pp-hero__title">{p.name}</h1>
          <p className="pp-hero__line">{programmeLine(index, facts)}</p>
        </div>
        <div className="pp-hero__mark">
          <div className="pp-plinth">
            <ProgrammeMark slug={p.slug} kind={p.kind} size={176} label style={vtStyle('programme', p.slug)} />
            <span className="pp-plinth__shadow" aria-hidden />
          </div>
        </div>
      </Container>
      <Container>
        <dl className="pp-stats">
          <div>
            <dt>Cards that reach it</dt>
            <dd><span className="pp-stats__num pm-num">{formatNumber(facts.numberedCards.length)}</span><span className="pp-stats__sub">{facts.bankCount > 0 ? `from ${numberWord(facts.bankCount)} ${facts.bankCount === 1 ? 'bank' : 'banks'}` : 'none confirmed'}{facts.unconfirmedCards.length ? `, plus ${numberWord(facts.unconfirmedCards.length)} unconfirmed` : ''}</span></dd>
          </div>
          <div>
            <dt>{facts.bestConfirmed ? 'Best confirmed rate' : 'Best rate'}</dt>
            <dd>
              {best ? (
                <>
                  <span className="pp-stats__num pm-num">{ratioText(best.ratio)} <StatusMark tier={bestTier} compact /></span>
                  <span className="pp-stats__sub">{names(best.cards)}{bestTier === 'reported' ? ', reported' : ''}</span>
                </>
              ) : <span className="pp-stats__sub">No rate we can confirm</span>}
            </dd>
          </div>
          {facts.widest ? (
            <div>
              <dt>Widest allowance</dt>
              {facts.widest.room.kind === 'capped' && facts.widest.room.miles !== null && facts.widest.room.period ? (
                <dd><span className="pp-stats__num pm-num">{formatNumber(facts.widest.room.miles)}</span><span className="pp-stats__sub">{unitWord(p.kind, facts.widest.room.miles)} {periodWord(facts.widest.room.period)} · {names(facts.widest.cards)}</span></dd>
              ) : (
                <dd><span className="pp-stats__num pm-num">{roomText(facts.widest.room, p.kind)}</span><span className="pp-stats__sub">{names(facts.widest.cards)}</span></dd>
              )}
            </div>
          ) : null}
          <div>
            <dt>Rates checked</dt>
            <dd><span className="pp-stats__num pm-num">{formatDate(checked)}</span><span className="pp-stats__sub"><Link href="/how-we-check">How we check</Link></span></dd>
          </div>
        </dl>
      </Container>
    </section>
  )
}
