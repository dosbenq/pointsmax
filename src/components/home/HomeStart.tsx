'use client'

import Link from 'next/link'
import { formatNumber, unitWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { CardPic } from '@/components/ui/CardPic'
import { walletSummary } from '@/components/wallet/facts'

function OwnSummary() {
  const { state } = useWallet()
  const cards = state.cards.filter((c) => data.card(c.card))
  const holdings = cards.filter((c) => (c.balance ?? 0) > 0)
  const s = walletSummary(data, holdings.length ? holdings : cards.map((c) => ({ card: c.card })))
  const shown = cards.slice(0, 3)
  const named = cards.length > 2 ? cards.slice(0, 2) : cards
  const first = named.map((c) => data.card(c.card)!.shortName)
  const rest = cards.length - named.length
  const list = rest > 0 ? `${first.join(', ')} and ${formatNumber(rest)} more` : first.length > 1 ? `${first.slice(0, -1).join(', ')} and ${first.at(-1)}` : first.join('')
  return (
    <>
      <p className="pm-eyebrow hm-start__eyebrow">Your wallet</p>
      <div className="hm-own__row">
        <span className="hm-fan" data-n={shown.length} aria-hidden>
          {shown.map((c) => <CardPic key={c.card} card={data.card(c.card)!} />)}
        </span>
        <div className="hm-own__text">
          <p className="hm-own__cards">{list}</p>
          <p className="hm-own__best">
            {holdings.length && s.best ? (
              <>The most: <strong className="pm-num">{formatNumber(s.best.miles ?? 0)}</strong> {unitWord(s.best.programme.kind, s.best.miles ?? 0)} in {s.best.programme.shortName}</>
            ) : (
              <>Reaches {formatNumber(s.programmes)} programmes. Add your points to see what they become.</>
            )}
          </p>
        </div>
      </div>
      <Link href="/wallet" className="pm-btn hm-start__go">Open your wallet</Link>
    </>
  )
}

/**
 * The first thing under the headline. A new visitor gets the way in ("Start
 * your wallet"); a returning visitor with a saved wallet gets a summary of
 * their own wallet instead. Both are the same height and the server renders
 * both, so the before-paint mark (html[data-wallet], prepaint.tsx) picks one
 * with no flash and no shift; after hydration only the right one remains.
 */
export function HomeStart() {
  const { state, hydrated } = useWallet()
  const own = hydrated && state.cards.length > 0
  return (
    <div className="hm-start" data-state={hydrated ? (own ? 'own' : 'new') : undefined}>
      {!hydrated || !own ? (
        <div className="hm-start__panel hm-new">
          <div className="hm-new__actions">
            <Link href="/wallet" className="pm-btn hm-start__go">Start your wallet</Link>
            <a href="#example" className="pm-btn pm-btn--quiet">See an example</a>
          </div>
          <p className="hm-new__note">Free, no account. Your wallet stays in this browser.</p>
        </div>
      ) : null}
      {!hydrated || own ? (
        <div className="hm-start__panel hm-own" aria-hidden={hydrated ? undefined : true}>
          {own ? <OwnSummary /> : <span className="hm-own__wait" />}
        </div>
      ) : null}
    </div>
  )
}
