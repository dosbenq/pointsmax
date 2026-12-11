'use client'

import Link from 'next/link'
import { forwardRef, type CSSProperties } from 'react'
import cardImages from '@/data/guide/card-images.json'
import { formatNumber, unitWord, type When } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { bankShortName } from '@/lib/guide/calc/read'
import { CardFace } from '@/components/ui/CardFace'
import { faceData } from '@/components/ui/CardPic'
import { cardReach, walletSummary } from './facts'
import { PointsField } from './PointsField'

type CardImage = { w: number; h: number; portrait: boolean }
const IMAGES = cardImages as Record<string, CardImage>

const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`

/**
 * The card in hand: picked up from the shelf, shown large with its points
 * field and its facts, and what can be done with it. Every figure is the
 * engine's. The points field takes the focus when a card is picked.
 */
export const InHand = forwardRef<HTMLInputElement, {
  slug: string
  balance: number | null
  when: When
  readOnly: boolean
  onBalance: (n: number | null) => void
  onRemove: () => void
  onPutDown: () => void
}>(function InHand({ slug, balance, when, readOnly, onBalance, onRemove, onPutDown }, ref) {
  const c = data.card(slug)
  if (!c) return null
  const img = IMAGES[slug]
  const ratio = img ? img.w / img.h : 1.586
  const reach = cardReach(data, slug)
  const best = balance ? walletSummary(data, [{ card: slug, balance }], when).best : null
  const bank = bankShortName(data.bank(c.bank)?.name ?? c.bank)
  const id = `wo-hand-${slug}`
  return (
    <section className="wo-hand" aria-labelledby={`${id}-h`} key={slug}>
      <div className="wo-hand__pic" data-portrait={img?.portrait ? '' : undefined} style={{ '--wo-ar': ratio } as CSSProperties} aria-hidden>
        <span className="wo-hand__face pm-card__face"><CardFace card={faceData(c)} priority /></span>
      </div>
      <div className="wo-hand__body">
        <p className="pm-eyebrow">In hand</p>
        <h2 id={`${id}-h`} className="pm-h3 wo-hand__name">{c.name}</h2>
        {readOnly ? (
          <p className="wo-hand__pts"><span className="pm-num">{balance === null ? 'No points entered' : formatNumber(balance)}</span> {balance === null ? '' : c.pointsName}</p>
        ) : (
          <div className="wo-hand__field">
            <label htmlFor={`${id}-pts`} className="pm-fieldlabel">{c.pointsName} on this card</label>
            <PointsField id={`${id}-pts`} ref={ref} value={balance} onChange={onBalance} placeholder="Type your points" />
          </div>
        )}
        <dl className="wo-facts">
          <div><dt>Bank</dt><dd>{bank}</dd></div>
          <div><dt>Reaches</dt><dd>{plural(reach.programmes, 'programme')}{reach.programmes ? `: ${plural(reach.airlines, 'airline')}, ${plural(reach.hotels, 'hotel group')}` : ''}</dd></div>
          {reach.alliances.length ? <div><dt>Alliances</dt><dd>{reach.alliances.join(', ')}</dd></div> : null}
          {best ? (
            <div>
              <dt>Goes furthest</dt>
              <dd><span className="pm-num wo-facts__fig">{formatNumber(best.miles ?? 0)}</span> {unitWord(best.programme.kind, best.miles ?? 0)} in {best.programme.name}</dd>
            </div>
          ) : null}
          {c.availability === 'invitation' ? <div><dt>Getting it</dt><dd>By invitation</dd></div> : null}
          {c.availability === 'closed' && c.availabilityTier === 'confirmed' ? <div><dt>Getting it</dt><dd>No longer issued to new applicants</dd></div> : null}
        </dl>
        <div className="wo-hand__actions">
          <Link href={`/cards/${slug}`} className="pm-btn pm-btn--sm pm-btn--quiet">Card review</Link>
          {readOnly ? null : <button type="button" className="pm-btn pm-btn--sm pm-btn--quiet wo-hand__remove" onClick={onRemove}>Remove</button>}
          <button type="button" className="pm-textbtn" onClick={onPutDown}>Put it back</button>
        </div>
      </div>
    </section>
  )
})
