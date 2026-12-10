'use client'

import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { bankShortName, type WalletInsights, type WalletRead } from '@/lib/guide/calc'
import { formatDate, formatNumber } from '@/lib/guide/calc/format'
import { data, RATES_CHECKED } from '@/lib/guide/client-data'
import { shareHref, type WalletState } from '@/lib/guide/store/wallet-state'
import { WalletSurface } from '@/components/guide/art/wallet/WalletSurface'
import { WALLET_MAX_CARDS } from '@/components/guide/art/wallet/geometry'
import { walletMaterials } from '@/components/guide/art/wallet/materials'
import { CardObject } from '@/components/ui/CardObject'
import { showToast } from '@/components/ui/Toast'
import { IconLink, IconShare } from '@/components/guide/art/icons/Icon'

/**
 * The wallet as one compact block that reads well in a screenshot: the
 * wallet in its material, the sentence, and three facts. Shown at the top of
 * a shared wallet, and as the preview of what a share link opens.
 */
export function Postcard({ state, ins, read, caption, wallet, className }: { state: WalletState; ins: WalletInsights; read: WalletRead; caption: string; /** The wallet to show (default: a still one). */ wallet?: ReactNode; className?: string }) {
  const m = walletMaterials[state.material]
  const cards = state.cards.map((c) => data.card(c.card)).filter((c) => c !== undefined).slice(0, WALLET_MAX_CARDS)
  const strongest = ins.alliances.filter((a) => a.reached > 0).sort((a, b) => b.reached / b.total - a.reached / a.total)[0]
  return (
    <figure className={['wl-postcard', className].filter(Boolean).join(' ')} data-surface={m.surface} style={{ '--wl-ground': m.palette.ground, backgroundImage: `url(${m.backdrop})` } as CSSProperties}>
      <div className="wl-postcard__wallet">
        {wallet ?? <WalletSurface material={state.material} count={cards.length} label="The wallet" instant>
          {(slot) => (cards[slot.index] ? <CardObject card={cards[slot.index]!} size="fill" tilt={false} shadow={false} /> : null)}
        </WalletSurface>}
      </div>
      <figcaption className="wl-postcard__text">
        <p className="pm-label">{caption}</p>
        <p className="wl-postcard__headline">{read.headline}</p>
        <p className="wl-postcard__gap">{read.gap}</p>
        <dl className="wl-postcard__facts">
          <div><dt>Programmes</dt><dd><span className="pm-num">{formatNumber(ins.programmes.reached + ins.programmes.unstated)}</span> of {formatNumber(ins.programmes.total)}</dd></div>
          <div><dt>Cards</dt><dd><span className="pm-num">{formatNumber(ins.cards.length)}</span> from {formatNumber(ins.banks.length)} {ins.banks.length === 1 ? 'bank' : 'banks'}</dd></div>
          {ins.signatureBank ? <div><dt>Signature bank</dt><dd>{bankShortName(ins.signatureBank.name)}</dd></div> : strongest ? <div><dt>Strongest alliance</dt><dd>{strongest.alliance}, {formatNumber(strongest.reached)} of {formatNumber(strongest.total)}</dd></div> : null}
        </dl>
        <p className="wl-postcard__foot"><span className="wl-postcard__mark">PointsMax</span> · rates checked {formatDate(RATES_CHECKED)}</p>
      </figcaption>
    </figure>
  )
}

/**
 * Under a shared wallet, joined to its frame so the two read as one card
 * (the block people screenshot): the sentence, three facts, and the ways to
 * make your own.
 */
export function SharedCaption({ state, ins, read, children }: { state: WalletState; ins: WalletInsights; read: WalletRead; children: ReactNode }) {
  const m = walletMaterials[state.material]
  return (
    <div className="wl-caption" data-surface={m.surface === 'night' ? 'night' : 'paper'}>
      <div className="min-w-0">
        <p className="pm-label">A shared wallet · read-only{state.cards.some((c) => c.balance !== null) ? ', with their balances' : ''}</p>
        <p className="wl-postcard__headline">{read.headline}</p>
        <p className="wl-postcard__gap">{read.gap}</p>
      </div>
      <dl className="wl-postcard__facts">
        <div><dt>Programmes</dt><dd><span className="pm-num">{formatNumber(ins.programmes.reached + ins.programmes.unstated)}</span> of {formatNumber(ins.programmes.total)}</dd></div>
        <div><dt>Cards</dt><dd><span className="pm-num">{formatNumber(ins.cards.length)}</span> from {formatNumber(ins.banks.length)} {ins.banks.length === 1 ? 'bank' : 'banks'}</dd></div>
        <div><dt>Rates checked</dt><dd>{formatDate(RATES_CHECKED)}</dd></div>
      </dl>
      <div className="wl-caption__cta">{children}</div>
    </div>
  )
}

/** Copy (or, on a phone, share) a link that opens this wallet read-only, in its material. Balances only if the reader says so. */
export function ShareControls({ state, id }: { state: WalletState; id?: string }) {
  const [balances, setBalances] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const cb = useId()
  const anyBalance = state.cards.some((c) => c.balance !== null)
  const href = shareHref(state, '/wallet', { balances: balances && anyBalance })
  const full = typeof window !== 'undefined' ? `${window.location.origin}${href}` : href
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(full)
      showToast({ text: 'Link copied. Anyone with it sees this wallet, read-only.' })
    } catch {
      field.current?.select()
      showToast({ text: 'Select the link and copy it.' })
    }
  }

  return (
    <div className="wl-sharectl">
      <div className="wl-sharectl__url pm-field">
        <IconLink size={18} />
        <label htmlFor={`${cb}-url`} className="pm-sr">Share link</label>
        <input id={`${cb}-url`} ref={field} readOnly value={full} onFocus={(e) => e.currentTarget.select()} />
      </div>
      {anyBalance ? (
        <label htmlFor={cb} className="wl-check">
          <input id={cb} type="checkbox" checked={balances} onChange={(e) => setBalances(e.target.checked)} />
          <span>Include my balances</span>
        </label>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="button" id={id} className="pm-btn" onClick={copy}><IconLink size={18} />Copy link</button>
        {canShare ? <button type="button" className="pm-btn pm-btn--ghost" onClick={() => navigator.share({ title: 'My card wallet on PointsMax', url: full }).catch(() => undefined)}><IconShare size={18} />Share</button> : null}
      </div>
      <p className="text-[0.8125rem] text-fg-muted">The link holds the cards, goals and material{anyBalance ? (balances ? ', and balances' : ', not the balances') : ''}. Nothing is stored on a server.</p>
    </div>
  )
}
