'use client'

import { programmesText } from './model'
import { useId, useState, type CSSProperties } from 'react'
import type { ClientCard } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { bankAccent } from '@/lib/guide/accents'
import { data } from '@/lib/guide/client-data'
import { MAX_POINTS } from '@/lib/guide/store/wallet-state'
import { CardObject } from '@/components/ui/CardObject'
import { IconAdd, IconClose } from '@/components/guide/art/icons/Icon'

/** Digits only, as a number; empty gives null. */
export function parseBalance(text: string): number | null {
  const digits = text.replace(/[^\d]/g, '')
  if (!digits) return null
  return Math.min(MAX_POINTS, Number(digits))
}

/**
 * A balance typed in lakh grouping as you go ("1,50,000"), kept as a number.
 * Optional: empty means "not entered". Saved as you type; the figure under
 * the wallet rolls with it.
 */
export function BalanceField({ value, onChange, unit, label, id: idProp }: { value: number | null; onChange: (v: number | null) => void; unit: string; label: string; id?: string }) {
  const auto = useId()
  const id = idProp ?? auto
  const [text, setText] = useState(value === null ? '' : formatNumber(value))
  const [seen, setSeen] = useState(value)
  // Follow changes made elsewhere (another tab, Undo).
  if (value !== seen) {
    setSeen(value)
    if (parseBalance(text) !== value) setText(value === null ? '' : formatNumber(value))
  }
  return (
    <div className="wl-balance pm-field">
      <label htmlFor={id} className="pm-sr">{label}</label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="Balance"
        value={text}
        onChange={(e) => {
          const v = parseBalance(e.target.value)
          setText(v === null ? '' : formatNumber(v))
          onChange(v)
        }}
        className="pm-num"
      />
      <span className="wl-balance__unit" aria-hidden>{unit}</span>
    </div>
  )
}

/**
 * What is in the wallet, as tickets: each card with its reach and its
 * balance (optional). The quickest way to enter every balance; tapping a
 * card here picks it up in the wallet above.
 */
export function Contents({ cards, balances, reach, editable, exampleBalance, held, onHold, onBalance, onRemove, onAdd, addId }: {
  cards: ClientCard[]
  balances: Record<string, number | null>
  reach: Map<string, number>
  editable: boolean
  /** Example and shared wallets show balances as text, labelled. */
  exampleBalance: 'example' | 'shared' | null
  held: string | null
  onHold: (slug: string | null) => void
  onBalance: (slug: string, v: number | null) => void
  onRemove: (slug: string) => void
  onAdd?: () => void
  addId?: string
}) {
  return (
    <ul className="wl-contents" aria-label="Cards in this wallet">
      {cards.map((c, i) => {
        const b = balances[c.slug] ?? null
        return (
          <li key={c.slug} className="wl-ticket pm-accent" style={{ '--accent': bankAccent(c.bank) } as CSSProperties} data-held={held === c.slug ? 'true' : undefined}>
            <button type="button" className="wl-ticket__card pm-co-host" onClick={() => onHold(held === c.slug ? null : c.slug)} aria-label={`Pick up ${c.name}`} aria-pressed={held === c.slug}>
              <CardObject card={c} size="xs" tilt={false} shadow={false} />
            </button>
            <div className="min-w-0">
              <p className="wl-ticket__name">{c.name}</p>
              <p className="wl-ticket__meta">{programmesText(reach.get(c.slug) ?? 0)} · pocket {formatNumber(i + 1)}</p>
            </div>
            {editable ? (
              <button type="button" className="wl-ticket__remove" onClick={() => onRemove(c.slug)} aria-label={`Remove ${c.name}`}><IconClose size={16} /></button>
            ) : <span />}
            <div className="wl-ticket__balance">
              {editable ? (
                <BalanceField value={b} onChange={(v) => onBalance(c.slug, v)} unit={c.pointsName} label={`${c.name} balance, in ${c.pointsName}`} />
              ) : (
                <p className="wl-ticket__static">
                  {b !== null ? <><span className="pm-num font-semibold text-fg">{formatNumber(b)}</span> {c.pointsName}</> : <span className="text-fg-muted">No balance</span>}
                  {b !== null && exampleBalance ? <span className="wl-ticket__tag">{exampleBalance === 'example' ? 'Example balance' : 'Their balance'}</span> : null}
                </p>
              )}
            </div>
          </li>
        )
      })}
      {onAdd ? (
        <li className="wl-ticket wl-ticket--add">
          <button type="button" id={addId} className="wl-addbtn" onClick={onAdd}>
            <span className="wl-addbtn__icon" aria-hidden><IconAdd size={20} /></span>
            <span>
              <span className="block font-semibold">Add a card</span>
              <span className="block text-[0.8125rem] text-fg-muted">Any of the {formatNumber(data.cards.length)} we track</span>
            </span>
          </button>
        </li>
      ) : null}
    </ul>
  )
}
