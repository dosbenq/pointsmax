'use client'

import Link from 'next/link'
import { readWallet, walletInsights } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data, EXAMPLE_WALLET, RATES_CHECKED } from '@/lib/guide/client-data'
import { EMPTY_WALLET, type WalletState } from '@/lib/guide/store/wallet-state'
import { useWalletOrExample } from '@/lib/guide/store/wallet-store'
import { CardObject } from '@/components/ui/CardObject'
import { WalletSurface } from '@/components/guide/art/wallet/WalletSurface'

const EXAMPLE: WalletState = { ...EMPTY_WALLET, cards: EXAMPLE_WALLET.map((card) => ({ card, balance: null })), material: 'tan-leather' }

/**
 * The Wallet invitation: an example wallet in leather with the sentence that
 * reads it, leading to /wallet. A reader with a saved wallet sees their own
 * cards, material and sentence instead (swapped at hydration, in the same frame).
 */
export function WalletInvite() {
  const { state, isExample, hydrated } = useWalletOrExample(EXAMPLE)
  const holdings = state.cards.map((c) => ({ card: c.card, balance: c.balance }))
  const ins = walletInsights(data, holdings, { today: RATES_CHECKED, when: 'today' })
  const read = readWallet(data, ins)
  const shown = state.cards.slice(0, 8).map((c) => data.card(c.card)).filter((c) => c !== undefined)
  const own = { 'data-hydrated': hydrated ? '' : undefined }
  const work = ins.workhorse ? data.card(ins.workhorse.card) : undefined

  return (
    <div className="pm-hw">
      <div className="pm-hw__text pm-example-only" {...own}>
        <p className="pm-label text-accent">{isExample ? 'An example wallet' : 'Your wallet'}</p>
        <h2 className="pm-hw__title">
          {isExample ? 'Keep every card in one wallet, and see what they reach together.' : 'Your wallet, read.'}
        </h2>
        <blockquote className="pm-hw__read">
          <p>{read.headline}</p>
          <p className="pm-hw__gap">{read.gap}</p>
        </blockquote>
        <dl className="pm-hw__facts">
          <div>
            <dt className="pm-label">In reach</dt>
            <dd><strong className="pm-num">{formatNumber(ins.programmes.reached)}</strong> of {formatNumber(ins.programmes.total)} programmes</dd>
          </div>
          <div>
            <dt className="pm-label">Airlines, hotels</dt>
            <dd><strong className="pm-num">{formatNumber(ins.programmes.airlines)}</strong>, <strong className="pm-num">{formatNumber(ins.programmes.hotels)}</strong></dd>
          </div>
          {work && ins.workhorse ? (
            <div>
              <dt className="pm-label">The workhorse</dt>
              <dd>{work.name}, {formatNumber(ins.workhorse.programmes)} programmes</dd>
            </div>
          ) : null}
        </dl>
        <div className="pm-hw__cta">
          <Link href="/wallet" className="pm-hbtn pm-hbtn--solid">{isExample ? 'Build your wallet' : 'Open your wallet'} <span aria-hidden>→</span></Link>
          <p className="pm-hw__fine">{isExample ? 'No account. Your cards stay in this browser, and you can share the wallet as a link.' : `${formatNumber(state.cards.length)} ${state.cards.length === 1 ? 'card' : 'cards'}, kept in this browser.`}</p>
        </div>
      </div>
      <Link href="/wallet" className="pm-hw__object pm-example-only" {...own} aria-label={isExample ? 'Open the wallet page' : 'Open your wallet'}>
        <WalletSurface material={state.material} count={shown.length} names={shown.map((c) => c.name)} label={isExample ? 'An example wallet' : 'Your wallet'}>
          {(slot) => (shown[slot.index] ? <CardObject card={shown[slot.index]} size="fill" shadow={false} tilt={false} /> : null)}
        </WalletSurface>
      </Link>
    </div>
  )
}
