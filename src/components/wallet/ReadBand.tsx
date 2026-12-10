'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { bankShortName, type WalletInsights, type WalletRead } from '@/lib/guide/calc'
import { daysText, formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { accentGroup, ALLIANCE_ACCENTS, bankAccent, type AccentGroup } from '@/lib/guide/accents'
import { BarList, Chip, Donut, StatTile, type ChartTone } from '@/components/ui/charts'
import { StatRow } from '@/components/ui/editorial'
import { CardObject } from '@/components/ui/CardObject'
import { LiveRegion } from '@/components/ui/live-region'
import { StatusMark } from '@/components/ui/StatusMark'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { IconBank, IconCalendar, IconCap, IconPoints, IconRoute, IconTarget } from '@/components/guide/art/icons/Icon'
import { topProgramme, REACH_GROUPS } from './model'
import type { WalletMode } from './view'

const GROUP_TONE: Record<AccentGroup, ChartTone> = { 'Star Alliance': 'slate', oneworld: 'aubergine', SkyTeam: 'sage', Unaligned: 'amber', Hotels: 'accent' }
const GROUP_LABEL: Record<AccentGroup, string> = { 'Star Alliance': 'Star Alliance', oneworld: 'oneworld', SkyTeam: 'SkyTeam', Unaligned: 'Unaligned airlines', Hotels: 'Hotels' }

/**
 * Text that changes gracefully: the new words rise in as the old ones go.
 * Nothing moves on the first render (or under reduced motion).
 */
export function SwapText({ text, className, as: Tag = 'p' }: { text: string; className?: string; as?: 'p' | 'h2' | 'span' }) {
  const [prev, setPrev] = useState<string | null>(null)
  const [shown, setShown] = useState(text)
  const [changes, setChanges] = useState(0)
  if (text !== shown) {
    setPrev(shown)
    setShown(text)
    setChanges(changes + 1)
  }
  useEffect(() => {
    if (prev === null) return
    const t = window.setTimeout(() => setPrev(null), 420)
    return () => window.clearTimeout(t)
  }, [prev])
  return (
    <Tag className={['wl-swap', className].filter(Boolean).join(' ')}>
      {prev !== null ? <span aria-hidden className="wl-swap__old">{prev}</span> : null}
      <span key={changes} className="wl-swap__new" data-anim={changes > 0 ? '' : undefined}>{shown}</span>
    </Tag>
  )
}

/** Each of the 36 programmes as a dot, by group; reached dots are filled. The text beside it carries the count. */
function ReachDots({ ins }: { ins: WalletInsights }) {
  const reached = new Set(ins.reach.filter((r) => r.best).map((r) => r.programme.slug))
  const ordered = REACH_GROUPS.flatMap((g) => data.programmes.filter((p) => accentGroup(p) === g))
  return (
    <span className="wl-dots" aria-hidden>
      {ordered.map((p) => (
        <span key={p.slug} data-on={reached.has(p.slug) ? '' : undefined} style={{ '--accent': ALLIANCE_ACCENTS[accentGroup(p)] } as CSSProperties} />
      ))}
    </span>
  )
}

/** Reached of total, as a bar; for airlines versus hotels. */
function ShareBars({ rows }: { rows: { label: string; reached: number; total: number; tone: ChartTone }[] }) {
  return (
    <ul className="wl-share">
      {rows.map((r) => (
        <li key={r.label}>
          <p className="flex items-baseline justify-between gap-3 text-[0.875rem]"><span className="text-fg">{r.label}</span><span className="pm-num text-fg-soft"><strong className="font-semibold text-fg">{formatNumber(r.reached)}</strong> of {formatNumber(r.total)}</span></p>
          <span className="wl-share__track" aria-hidden><span className="wl-share__fill" data-tone={r.tone} style={{ '--v': r.total ? r.reached / r.total : 0 } as CSSProperties} /></span>
        </li>
      ))}
    </ul>
  )
}

export function ReadBand({ mode, ins, read, hasBalances, hydrated, cardReach }: { mode: WalletMode; ins: WalletInsights; read: WalletRead; hasBalances: boolean; hydrated: boolean; cardReach: Map<string, number> }) {
  const name = (s: string) => data.card(s)?.shortName ?? s
  const prog = (s: string) => data.programme(s)
  const n = ins.cards.length
  const groups = REACH_GROUPS.map((g) => {
    const all = data.programmes.filter((p) => accentGroup(p) === g)
    const hit = ins.reach.filter((r) => r.best && accentGroup(r.programme) === g).length
    return { group: g, reached: hit, total: all.length }
  })
  const top = topProgramme(ins.reach)
  const change = ins.changes[0]
  const strong = ins.strongestRoute ? prog(ins.strongestRoute.programme) : null
  const tight = ins.tightestCap
  const tightCard = tight ? data.card(tight.card) : null
  const owner = mode === 'shared' ? 'Their' : mode === 'example' ? 'This' : 'Your'
  const exampleNote = mode === 'example' ? 'Example balances' : mode === 'shared' ? 'Their balances' : null

  return (
    <div className="wl-read">
      {mode === 'shared' ? (
        // The shared wallet's caption already carries the sentence; here it is the numbers behind it.
        <h2 className="wl-read__subhead">Their wallet, in numbers</h2>
      ) : (
        <>
          <p className="pm-label text-accent">{owner} wallet, read</p>
          <SwapText as="h2" text={read.headline} className="wl-read__headline" />
          <SwapText text={read.gap} className="wl-read__gap" />
          <LiveRegion text={`${read.headline} ${read.gap}`} />
        </>
      )}

      {n > 0 ? (
        <>
          <div className="wl-reach-chips" role="list" aria-label="Programmes in reach, by group">
            {groups.map((g) => (
              <span role="listitem" key={g.group}>
                {g.reached > 0 ? (
                  <Chip tone={GROUP_TONE[g.group]} count={g.reached}>{GROUP_LABEL[g.group]}</Chip>
                ) : (
                  <span className="pm-chip wl-chip-hollow">{GROUP_LABEL[g.group]}: none yet</span>
                )}
              </span>
            ))}
          </div>

          <StatRow className="mt-8 wl-tiles">
            <StatTile
              label="Programmes in reach"
              icon={<IconRoute size={14} />}
              value={<><span className="pm-num">{formatNumber(ins.programmes.reached + ins.programmes.unstated)}</span><span className="wl-tile-of"> of {formatNumber(ins.programmes.total)}</span></>}
              sub={ins.programmes.unstated
                ? `${formatNumber(ins.programmes.unstated)} with rates not yet stated after the announced change. ${formatNumber(ins.programmes.airlines)} airlines and ${formatNumber(ins.programmes.hotels)} hotels with a number.`
                : `${formatNumber(ins.programmes.airlines)} airlines, ${formatNumber(ins.programmes.hotels)} hotels. ${formatNumber(ins.coverage.confirmed)} of ${formatNumber(ins.coverage.routes)} routes confirmed by the bank.`}
              media={<ReachDots ins={ins} />}
            />
            {ins.signatureBank ? (
              <StatTile label="Signature bank" icon={<IconBank size={14} />} value={bankShortName(ins.signatureBank.name)} sub={`${formatNumber(ins.signatureBank.cards)} of ${formatNumber(n)} cards`} />
            ) : null}
            {ins.workhorse && n > 1 ? (
              <StatTile
                label="The workhorse"
                icon={<IconPoints size={14} />}
                value={data.card(ins.workhorse.card)?.shortName ?? name(ins.workhorse.card)}
                sub={`Reaches ${formatNumber(ins.workhorse.programmes)} programmes, the most in this wallet`}
                media={data.card(ins.workhorse.card) ? <CardObject card={data.card(ins.workhorse.card)!} size="xs" tilt={false} /> : null}
                href={`/cards/${ins.workhorse.card}`}
              />
            ) : null}
            {ins.strongestRoute && strong ? (
              <StatTile
                label="Strongest route"
                icon={<IconTarget size={14} />}
                value={<span className="pm-num">{ratioText(ins.strongestRoute.ratio)}</span>}
                sub={`${data.card(ins.strongestRoute.card)?.shortName ?? name(ins.strongestRoute.card)} to ${strong.shortName}: ${formatNumber(ins.strongestRoute.ratio[1])} ${unitWord(strong.kind, ins.strongestRoute.ratio[1])} for ${formatNumber(ins.strongestRoute.ratio[0])} ${data.card(ins.strongestRoute.card)?.pointsName ?? 'points'}`}
                media={<ProgrammeMark slug={strong.slug} kind={strong.kind} size={44} />}
                href={`/programs/${strong.slug}`}
              />
            ) : null}
            {tight && tightCard ? (
              <StatTile
                label="Tightest cap"
                icon={<IconCap size={14} />}
                value={<span className="pm-num">{formatNumber(tight.allowance.amount)}</span>}
                sub={`${tight.allowance.counts === 'programme_units' ? tight.allowance.unit : tight.allowance.unit === 'points' ? tightCard.pointsName : tight.allowance.unit} ${tight.allowance.period === 'month' ? 'a month' : 'a year'} on ${tightCard.name}, across ${formatNumber(tight.programmes.length)} ${tight.programmes.length === 1 ? 'programme' : 'programmes'}. ${formatNumber(ins.coverage.cardsWithCap)} of ${formatNumber(n)} cards publish a cap.`.replace(` on ${tightCard.name},`, ` on ${tightCard.shortName},`)}
              />
            ) : null}
            {change ? (
              <StatTile
                label="Changing soon"
                icon={<IconCalendar size={14} />}
                value={formatDate(change.notice.effective)}
                sub={<>{name(change.card)}: {change.notice.kind === 'transfer' ? 'transfer rates' : change.notice.kind === 'fee' ? 'annual fee' : 'combining points'}<span className="wl-after-hydrate">{hydrated ? `, ${daysText(change.daysUntil)}` : ''}</span>{ins.changes.length > 1 ? `. ${formatNumber(ins.changes.length - 1)} more after it.` : ''}</>}
                href="#changing-soon"
              />
            ) : null}
            {hasBalances && ins.totalPoints !== null ? (
              <StatTile
                label="Points entered"
                icon={<IconPoints size={14} />}
                value={<span className="pm-num">{formatNumber(ins.totalPoints)}</span>}
                sub={`On ${formatNumber(ins.balances.length)} of ${formatNumber(n)} cards${new Set(ins.balances.map((b) => data.card(b.card)?.pointsName)).size > 1 ? ', in different currencies: a count, not a value' : ''}.${exampleNote ? ` ${exampleNote}.` : ''}`}
              />
            ) : null}
            {hasBalances && top && top.miles ? (
              <StatTile
                label="What they become"
                icon={<IconRoute size={14} />}
                value={<><span className="pm-num">{formatNumber(top.miles)}</span><span className="wl-tile-of"> {unitWord(top.programme.kind, top.miles)}</span></>}
                sub={<>In {top.programme.shortName}, {top.programme.kind === 'hotel' ? 'the most any hotel programme gets' : ['Star Alliance', 'oneworld', 'SkyTeam'].includes(top.programme.alliance ?? '') ? 'the most any alliance airline gets' : 'the most any airline gets'}, within every cap. <StatusMark tier={top.tier} compact /></>}
                media={<ProgrammeMark slug={top.programme.slug} kind={top.programme.kind} size={44} />}
                href="#become"
              />
            ) : null}
          </StatRow>

          <div className="wl-charts">
            <div className="wl-chart">
              <p className="pm-label">Airlines by alliance</p>
              <Donut
                title="Airline programmes in reach, by alliance"
                showPercent={false}
                size={112}
                centre={<span className="wl-donut-centre"><span className="pm-num">{formatNumber(ins.programmes.airlines)}</span><span>airlines</span></span>}
                data={ins.alliances.map((a) => ({ label: a.alliance === 'Unaligned' ? 'Unaligned' : a.alliance, value: a.reached, note: `of ${formatNumber(a.total)}`, tone: GROUP_TONE[a.alliance] }))}
              />
            </div>
            <div className="wl-chart">
              <p className="pm-label">Airlines and hotels</p>
              <ShareBars rows={[
                { label: 'Airline programmes', reached: ins.programmes.airlines, total: ins.programmes.totalAirlines, tone: 'slate' },
                { label: 'Hotel programmes', reached: ins.programmes.hotels, total: ins.programmes.totalHotels, tone: 'accent' },
              ]} />
              <p className="mt-4 text-[0.8125rem] text-fg-muted">Counted only where a confirmed or reported rate gives a number.</p>
            </div>
            {n > 1 ? (
              <div className="wl-chart">
                <BarList
                  title="Programmes per card"
                  max={ins.programmes.total}
                  data={ins.cards.map((c) => ({ label: c.shortName, value: cardReach.get(c.slug) ?? 0, href: `/cards/${c.slug}`, tone: 'accent' as ChartTone }))}
                  format={(v) => `${formatNumber(v)} of ${formatNumber(ins.programmes.total)}`}
                />
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}

export { GROUP_LABEL, GROUP_TONE, bankAccent }
