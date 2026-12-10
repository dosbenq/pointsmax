'use client'

import Link from 'next/link'
import type { ChangeSoon, When } from '@/lib/guide/calc'
import { daysText, formatDate, formatDateLong, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import type { WalletCard } from '@/lib/guide/store/wallet-state'
import { CardObject } from '@/components/ui/CardObject'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { changeImpact } from './model'

const KIND: Record<ChangeSoon['notice']['kind'], string> = { transfer: 'Transfer rates', fee: 'Annual fee', pooling: 'Combining points' }
const SHOWN = 4

/**
 * Cards in the wallet with an announced change: the date, the days left, the
 * bank's notice, and what it does for this wallet (each partner's rate today
 * and after; with a balance, the miles that balance would get).
 */
export function ChangingSoon({ changes, cards, hydrated, onSee }: {
  changes: ChangeSoon[]
  cards: WalletCard[]
  hydrated: boolean
  /** Switch "what your points become" to this date. */
  onSee: (when: When) => void
}) {
  return (
    <ol className="wl-changes">
      {changes.map((ch) => {
        const card = data.card(ch.card)
        if (!card) return null
        const holding = cards.find((c) => c.card === ch.card) ?? { card: ch.card, balance: null }
        const rows = ch.notice.kind === 'transfer' ? changeImpact(data, holding, ch.notice.effective) : []
        const withMiles = rows.some((r) => r.before.miles !== null)
        return (
          <li key={`${ch.card}-${ch.notice.effective}-${ch.notice.kind}`} className="wl-change">
            <div className="wl-change__date">
              <p className="pm-label">{KIND[ch.notice.kind]}</p>
              <p className="wl-change__day"><time dateTime={ch.notice.effective}>{formatDate(ch.notice.effective)}</time></p>
              <p className="wl-change__count" aria-live="off">{hydrated ? daysText(ch.daysUntil) : ' '}</p>
            </div>
            <div className="wl-change__body">
              <div className="flex items-center gap-4">
                <Link href={`/cards/${card.slug}`} className="pm-co-host shrink-0" aria-label={card.name}><CardObject card={card} size="sm" tilt={false} /></Link>
                <div className="min-w-0">
                  <p className="font-display text-[1.25rem] leading-tight text-fg">{card.name}</p>
                  <p className="mt-1 text-[0.9375rem] text-fg-soft">{ch.notice.text}</p>
                </div>
              </div>
              {rows.length ? (
                <div className="wl-impact">
                  <p className="pm-label">For this wallet{withMiles ? `, with ${formatNumber(holding.balance ?? 0)} ${card.pointsName}` : ''}</p>
                  <ul>
                    {rows.slice(0, SHOWN).map((r) => (
                      <li key={r.programme.slug}>
                        <ProgrammeMark slug={r.programme.slug} kind={r.programme.kind} size={28} />
                        <span className="wl-impact__name">{r.programme.name}</span>
                        <span className="wl-impact__vals pm-num">
                          {withMiles && r.before.miles !== null ? (
                            <>{formatNumber(r.before.miles)} <span aria-hidden>→</span><span className="pm-sr"> becomes </span> {r.after.miles !== null ? formatNumber(r.after.miles) : 'no number'} <span className="text-fg-muted">{unitWord(r.programme.kind)}</span></>
                          ) : (
                            <>{ratioText(r.before.ratio!)} <span aria-hidden>→</span><span className="pm-sr"> becomes </span> {r.after.ratio ? ratioText(r.after.ratio) : 'unclear'}</>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {rows.length > SHOWN ? (
                    <details className="wl-impact__more">
                      <summary>{formatNumber(rows.length - SHOWN)} more partners change</summary>
                      <ul>
                        {rows.slice(SHOWN).map((r) => (
                          <li key={r.programme.slug}>
                            <ProgrammeMark slug={r.programme.slug} kind={r.programme.kind} size={28} />
                            <span className="wl-impact__name">{r.programme.name}</span>
                            <span className="wl-impact__vals pm-num">{withMiles && r.before.miles !== null ? `${formatNumber(r.before.miles)} → ${r.after.miles !== null ? formatNumber(r.after.miles) : 'no number'}` : `${ratioText(r.before.ratio!)} → ${r.after.ratio ? ratioText(r.after.ratio) : 'unclear'}`}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                  <button type="button" className="pm-btn pm-btn--ghost mt-5" onClick={() => onSee(ch.notice.effective)}>See the whole wallet from {formatDateLong(ch.notice.effective)}</button>
                </div>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
