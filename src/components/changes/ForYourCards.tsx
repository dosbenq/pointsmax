'use client'

import Link from 'next/link'
import { CardObject } from '@/components/ui/CardObject'
import { formatDate } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { useToday } from './DateAware'

export interface ForYouEvent { id: string; effective: string; cards: string[]; label: string }

/**
 * Leads with the reader's own cards: once the saved wallet is read, the
 * changes that touch its cards, each linking to its section. Before that (and
 * for readers with no affected card) one quiet line. Fixed minimum height,
 * so the swap after hydration moves nothing below it.
 */
export function ForYourCards({ events, buildDate }: { events: ForYouEvent[]; buildDate: string }) {
  const { state, hydrated } = useWallet()
  const today = useToday(buildDate)
  const mine = new Set(state.cards.map((c) => c.card))
  const hits = hydrated ? events.filter((e) => e.effective >= today && e.cards.some((c) => mine.has(c))) : []
  const affected = [...new Set(hits.flatMap((e) => e.cards.filter((c) => mine.has(c))))]
  if (hits.length === 0) {
    return (
      <p className="pm-foryou" data-hydrated={hydrated ? '' : undefined}>
        {hydrated && state.cards.length > 0
          ? <>Nothing announced touches the {state.cards.length === 1 ? 'card' : 'cards'} in your wallet.</>
          : <>Hold one of these cards? <Link href="/wallet" className="pm-foryou__plain">Add it to your wallet</Link> and this page leads with what changes for it.</>}
      </p>
    )
  }
  return (
    <div className="pm-foryou" role="region" aria-label="Changing for your cards">
      <strong>Changing for your {affected.length === 1 ? 'card' : 'cards'}:</strong>
      {hits.map((e) => {
        const card = data.card(e.cards.find((c) => mine.has(c))!)
        return card ? (
          <Link key={e.id} href={`#${e.id}`}>
            <CardObject card={card} size="xs" tilt={false} shadow={false} />
            {e.label} · {formatDate(e.effective)}
          </Link>
        ) : null
      })}
    </div>
  )
}
