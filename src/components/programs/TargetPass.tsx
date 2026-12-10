'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import type { Need, When } from '@/lib/guide/calc'
import { formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { bankAccent } from '@/lib/guide/accents'
import { BoardingPass } from '../ui/BoardingPass'
import { CardObject } from '../ui/CardObject'
import { FlightPath } from '../ui/FlightPath'
import { NumberRoll } from '../ui/NumberRoll'
import { StatusMark } from '../ui/StatusMark'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import { capWords, minimumWords } from './facts'
import { WalletButton } from '../ui/WalletButton'
import { ArrivalText } from '../ui/terms'
import { PassFold } from '../ui/PassFold'

/**
 * One answer to "I need N miles": a card as a boarding pass. The main part
 * carries the route (card, flight path, emblem), the terms in human units with
 * the exact figures; the stub keeps the one number (points needed) and how
 * long the caps make it take.
 */
export function TargetPass({ need, rank, job, run, when, tone = 'paper' }: { need: Need; rank: number; job: string; run: number; when: When; tone?: 'paper' | 'ember' }) {
  const card = data.card(need.card)
  const programme = data.programme(need.programme)
  if (!card || !programme || need.status !== 'ok' || !need.ratio) return null
  const cap = capWords(data, need, when)
  const bank = data.bank(card.bank)?.name ?? card.bank
  const unit = unitWord(programme.kind, need.milesArriving)
  return (
    <BoardingPass
      tone={tone}
      className="pp-pass pm-accent"
      style={{ '--accent': bankAccent(card.bank) } as CSSProperties}
      barcode={`${need.card}>${need.programme}`}
      header={
        <>
          <span className="pp-pass__rank" aria-label={`Rank ${rank}`}>{rank}</span>
          <span className="pp-pass__job">{job}</span>
          {need.changed ? <span className="pp-pass__flag">New rate</span> : null}
          <StatusMark tier={need.tier} className="ml-auto" />
        </>
      }
      stub={
        <div className="pp-stub">
          <p className="pm-label">Points needed</p>
          <p className="pp-stub__num pm-num"><NumberRoll value={need.pointsNeeded} minChars={8} srSuffix={card.pointsName} /></p>
          <p className="pp-stub__unit">{card.pointsName}</p>
          <p className="pp-stub__arrive">{formatNumber(need.milesArriving)} {unit} arrive</p>
          <p className="pp-stub__cap" data-tone={cap.tone}><span aria-hidden>{cap.tone === 'good' ? '✓' : cap.tone === 'caution' ? '!' : '•'}</span>{cap.short}</p>
        </div>
      }
    >
      <div className="pp-pass__route">
        <FlightPath
          tone="paper"
          run={run}
          bend={0.22}
          from={<CardObject card={card} size="sm" tilt={false} shadow={false} />}
          to={<ProgrammeMark slug={programme.slug} kind={programme.kind} size={44} />}
          label={<span className="pp-pass__ratio pm-num">{ratioText(need.ratio)}</span>}
        />
      </div>
      <div className="pp-pass__mini" aria-hidden>
        <CardObject card={card} size="xs" tilt={false} shadow={false} />
        <span className="pp-pass__mini-path" />
        <span className="pp-pass__ratio pm-num">{ratioText(need.ratio)}</span>
        <span className="pp-pass__mini-path" />
        <ProgrammeMark slug={programme.slug} kind={programme.kind} size={30} />
      </div>
      <h3 className="pp-pass__title"><Link href={`/cards/${card.slug}`}>{card.name}</Link></h3>
      <p className="pp-pass__sub">{bank} · {card.pointsName} to {programme.shortName}</p>
      <PassFold>
      <dl className="pp-pass__terms">
        <div>
          <dt>Cap</dt>
          <dd>{cap.detail}</dd>
        </div>
        <div>
          <dt>Minimum</dt>
          <dd>{minimumWords(data, card.slug, need.route)}</dd>
        </div>
        <div>
          <dt>Arrives</dt>
          <dd><ArrivalText time={need.route?.time} /></dd>
        </div>
      </dl>
      </PassFold>
      <div className="pp-pass__actions">
        <WalletButton card={card.slug} name={card.name} size="sm" />
        <Link href={`/cards/${card.slug}`} className="pp-link">Card page <span aria-hidden>→</span></Link>
      </div>
    </BoardingPass>
  )
}
