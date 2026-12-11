'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { daysBetween, daysText, formatDate, todayISO } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { useHydrated } from '@/lib/hooks/use-hydrated'
import { CardPic } from '@/components/ui/CardPic'
import { Emblem } from '@/components/ui/Emblem'
import { PointsField } from '@/components/wallet/PointsField'
import { ChangeTable } from './ChangeTable'
import { buildFeed, feedSections, type FeedItem, type NewsItem } from './model'

/** A rate change's before and after, opened in place, with a points field (the reader's balance on that card, when they hold it). */
function BeforeAfter({ item, balance }: { item: FeedItem; balance: number | null }) {
  const [open, setOpen] = useState(false)
  const [points, setPoints] = useState<number | null>(null)
  const [touched, setTouched] = useState(false)
  const id = useId()
  const change = item.transfer!
  const card = data.card(change.card)
  const shown = touched ? points : points ?? balance
  return (
    <div className="nw-ba">
      <button type="button" className="pm-btn pm-btn--sm pm-btn--quiet nw-ba__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {open ? 'Hide the before and after' : 'See the before and after'}
      </button>
      {open ? (
        <div id={id} className="nw-ba__body">
          <div className="nw-ba__field">
            <label htmlFor={`${id}-pts`} className="pm-fieldlabel">{card?.pointsName ?? 'Points'} on the card</label>
            <PointsField id={`${id}-pts`} value={shown} onChange={(n) => { setTouched(true); setPoints(n) }} placeholder="Type a balance" aria-describedby={`${id}-hint`} />
            <p id={`${id}-hint`} className="nw-ba__hint">Fills the table with what that balance becomes before and after {formatDate(change.effective)}, within each limit.</p>
          </div>
          <ChangeTable index={data} change={change} points={shown} id={`${item.id}-t`} />
        </div>
      ) : null}
    </div>
  )
}

function Item({ item, today, mine, balance }: { item: FeedItem; today: string; mine: boolean; balance: number | null }) {
  const ahead = item.date > today
  return (
    <article id={item.id} className="nw-item" aria-labelledby={`${item.id}-h`} {...(mine ? { 'data-mine': '' } : {})}>
      <p className="nw-when">
        <time dateTime={item.date}>{formatDate(item.date)}</time>
        {ahead ? <span className="nw-when__away"> · {daysText(daysBetween(today, item.date))}</span> : null}
        {item.kind === 'change' ? <span className="pm-tag nw-tag">Announced change</span> : null}
        {mine ? <span className="pm-tag pm-tag--brand nw-tag">In your wallet</span> : null}
      </p>
      <h3 id={`${item.id}-h`} className="nw-title">{item.headline}</h3>
      {item.text ? <p className="nw-text">{item.text}</p> : null}
      <ul className="nw-links" aria-label="Concerns">
        {item.cards.map((slug) => {
          const c = data.card(slug)
          return c ? (
            <li key={slug}>
              <Link href={`/cards/${slug}`} className="nw-card pm-grow">
                <span className="nw-card__pic"><CardPic card={c} /></span>
                <span className="nw-card__name">{c.shortName}</span>
              </Link>
            </li>
          ) : null
        })}
        {item.kind === 'news'
          ? item.programmes.map((slug) => {
              const p = data.programme(slug)
              return p ? (
                <li key={slug}>
                  <Link href={`/programs/${slug}`} className="nw-card">
                    <Emblem slug={slug} size={28} />
                    <span className="nw-card__name">{p.shortName}</span>
                  </Link>
                </li>
              ) : null
            })
          : null}
      </ul>
      {item.transfer ? <BeforeAfter item={item} balance={balance} /> : null}
    </article>
  )
}

function Section({ title, items, today, held, balances, id }: { title: string; items: FeedItem[]; today: string; held: string[]; balances: Map<string, number | null>; id: string }) {
  if (!items.length) return null
  return (
    <section className="nw-section" aria-labelledby={id}>
      <h2 id={id} className="pm-h2">{title}</h2>
      <div className="nw-items">
        {items.map((f) => (
          <Item key={f.id} item={f} today={today} mine={f.cards.some((c) => held.includes(c))} balance={f.transfer ? balances.get(f.transfer.card) ?? null : null} />
        ))}
      </div>
    </section>
  )
}

/**
 * The news: what is coming (announced changes, soonest first) and what has
 * happened (newest first). Once the saved wallet is read, items about the
 * reader's own cards come first (the page hides the list before paint for
 * those readers, so it never jumps; see app/news/page.tsx).
 */
export function NewsFeed({ news, builtOn }: { news: NewsItem[]; builtOn: string }) {
  const { state, hydrated } = useWallet()
  const ready = useHydrated()
  const today = ready ? todayISO() : builtOn
  const held = hydrated ? state.cards.map((c) => c.card) : []
  const balances = new Map(state.cards.map((c) => [c.card, c.balance]))
  const { yours, ahead, recent } = feedSections(buildFeed(data, news), today, held)
  return (
    <div className="nw-list" {...(hydrated ? { 'data-hydrated': '' } : {})}>
      <Section id="nw-yours" title="For the cards in your wallet" items={yours} today={today} held={held} balances={balances} />
      <Section id="nw-ahead" title="Coming up" items={ahead} today={today} held={held} balances={balances} />
      <Section id="nw-recent" title="Recently" items={recent} today={today} held={held} balances={balances} />
    </div>
  )
}
