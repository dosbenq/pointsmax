'use client'

import Link from 'next/link'
import { useMemo, useState, type CSSProperties } from 'react'
import { WalletButton } from '@/components/ui/WalletButton'
import { CardObject } from '@/components/ui/CardObject'
import { RankedPick } from '@/components/ui/editorial'
import { LiveRegion } from '@/components/ui/live-region'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { DEFAULT_PRESETS, PointsInput } from '@/components/ui/PointsInput'
import { StatusMark } from '@/components/ui/StatusMark'
import { WhenSwitch } from '@/components/ui/WhenSwitch'
import { changeDates, reachPhrase, unstatedNote, type When } from '@/lib/guide/calc'
import { allowanceText, formatDate, formatNumber, ratioText } from '@/lib/guide/calc/format'
import { bankAccent } from '@/lib/guide/accents'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { useToday } from '../changes/DateAware'
import { familyPicks } from './picks'
import { useFlip } from './useFlip'
import './guides.css'
import { TransitionLink } from '@/components/ui/view-transitions'

/**
 * A bank's family side by side: a compact matrix (rate, allowance, what a
 * year makes, what your balance makes, reach), then the cards as ranked
 * picks with roles. The date switch re-ranks both in place.
 */
export function FamilyIsland({ cards, buildDate }: { cards: string[]; buildDate: string }) {
  const [when, setWhen] = useState<When>('today')
  const [points, setPoints] = useState(EXAMPLE_POINTS)
  const [touched, setTouched] = useState(false)
  const asOf = useToday(buildDate)
  const picks = useMemo(() => familyPicks(data, cards, when, points, asOf), [cards, when, points, asOf])
  const dates = useMemo(() => changeDates(data, cards), [cards])
  const max = Math.max(1, ...picks.map((p) => p.fullYear ?? 0))
  const tableRef = useFlip<HTMLTableSectionElement>(picks.map((p) => p.card.slug).join('|'))
  const listRef = useFlip<HTMLOListElement>(picks.map((p) => p.card.slug).join('|'))

  return (
    <div className="grid gap-8">
      <div className="pm-g-target__controls">
        <PointsInput value={points} onChange={(n) => { setPoints(n); setTouched(true) }} unit="points" label="Your balance" hint={touched ? undefined : 'An example balance, in each card’s own points.'} size="md" presets={DEFAULT_PRESETS.slice(0, 4)} />
        {dates.length ? <WhenSwitch dates={dates} value={when} onChange={setWhen} label="Rates on" /> : null}
      </div>
      <LiveRegion text={`${picks[0]?.card.name ?? ''} makes the most miles a year${when === 'today' ? '' : ` from ${formatDate(when)}`}`} />

      <div className="pm-g-scroll pm-g-scroll--cards">
        <table className="pm-g-matrix pm-g-matrix--cards">
          <caption className="pm-sr">The family side by side, ranked by the miles a year of Group A transfers can make</caption>
          <thead>
            <tr>
              <th scope="col">Card</th>
              <th scope="col">Group A rate</th>
              <th scope="col">Allowance</th>
              <th scope="col">A year makes</th>
              <th scope="col">Your balance makes</th>
              <th scope="col">Reach</th>
            </tr>
          </thead>
          <tbody ref={tableRef}>
            {picks.map((p) => (
              <tr key={p.card.slug} data-flip={p.card.slug}>
                <th scope="row"><Link href={`/cards/${p.card.slug}`} className="hover:underline">{p.card.name}</Link></th>
                <td className="num" data-label="Group A rate">{p.best ? ratioText(p.best.ratio) : 'None'} {p.best ? <StatusMark tier={p.best.tier} compact /> : null}</td>
                <td data-label="Allowance">{p.bestAllowance ? allowanceText(p.bestAllowance, p.card.pointsName) : 'None stated'}</td>
                <td className="num" data-label="A year makes">
                  {p.fullYear !== null ? `${formatNumber(p.fullYear)} miles` : 'No number'}
                  <span aria-hidden className="pm-g-matrix__bar pm-accent" style={{ '--v': (p.fullYear ?? 0) / max, '--accent': bankAccent(p.card.bank) } as CSSProperties} />
                </td>
                <td className="num" data-label="Your balance makes">{formatNumber(p.fromPoints)} miles</td>
                <td className="num" data-label="Reach">{formatNumber(p.programmes)} programmes{p.unstated ? <span className="pm-g-matrix__sub">{unstatedNote(p)}</span> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ol ref={listRef} className="pm-g-picks">
        {picks.map((p) => (
          <li key={p.card.slug} data-flip={p.card.slug}>
            <RankedPick
              id={`pick-${p.card.slug}`}
              rank={p.rank}
              job={p.job.label}
              accent={bankAccent(p.card.bank)}
              title={<TransitionLink href={`/cards/${p.card.slug}`} className="hover:underline">{p.card.name}</TransitionLink>}
              subtitle={`${p.card.pointsName}${p.card.availability === 'closed' ? ' · closed to new applicants' : p.card.availability === 'invitation' ? ' · by invitation' : ''}`}
              hero={
                <span className="pm-g-hero">
                  <NumberRoll value={p.fullYear ?? 0} srSuffix="miles a year" />
                  <span className="pm-g-hero__unit">miles a year</span>
                  <span className="pm-g-hero__sub">from a full {p.group ? `Group ${p.group} ` : ''}allowance at the best rate{when === 'today' ? '' : `, from ${formatDate(when)}`}</span>
                </span>
              }
              verdict={p.verdict}
              specs={[
                ['Best rate', p.best ? `${ratioText(p.best.ratio)} to ${data.programme(p.best.programme)?.shortName ?? p.best.programme}${p.group ? ' and the other Group A airlines at that rate' : ''}` : 'None'],
                ['Allowance', p.bestAllowance ? allowanceText(p.bestAllowance, p.card.pointsName) : 'None stated'],
                ['Your balance', `${formatNumber(points)} ${p.card.pointsName} make ${formatNumber(p.fromPoints)} miles`],
                ['Reach', p.unstated ? reachPhrase(p) : `${formatNumber(p.airlines)} airlines, ${formatNumber(p.hotels)} hotel programmes`],
              ]}
              media={<CardObject card={p.card} size="sm" transitionName />}
              action={<WalletButton card={p.card.slug} name={p.card.name} openLink />}
            />
          </li>
        ))}
      </ol>
    </div>
  )
}
