'use client'

import Link from 'next/link'
import { useId, useMemo, useState } from 'react'
import { CardArt } from './CardArt'
import { cn } from './cn'
import { TierTag } from './TierTag'
import { Eyebrow } from './ui'
import type { RateTier } from '@/lib/guide/model'

export interface CardEntry {
  slug: string
  name: string
  bank: string
  bankSlug: string
  /** Card illustration under /public, if we have one. */
  art: string | null
  featured: boolean
  programmes: number
  /** "best confirmed rate 1 : 2", "best partly confirmed rate 1 : 1", "best reported rate 5 : 2" or null. */
  best: string | null
  /** The tier of that best rate, shown as a tag beside it. */
  bestTier: RateTier | null
  /** Short reason for cards with no programmes. */
  none: string | null
  /** "rates change 1 Jan 2027" when the bank has announced a change. */
  change: string | null
  /** Availability reported by sources, not the bank: "reported closed to new applicants". */
  status: string | null
}

export interface BankEntry {
  slug: string
  name: string
  summary: string
  checked: string
  cards: CardEntry[]
}

function matches(card: CardEntry, q: string) {
  const hay = `${card.name} ${card.bank}`.toLowerCase()
  return q.split(/\s+/).every((word) => hay.includes(word))
}

function CardLine({ card, big }: { card: CardEntry; big: boolean }) {
  return (
    <Link href={`/cards/${card.slug}`} className={cn('group flex items-center gap-4', big ? 'min-h-[5rem] py-3.5' : 'min-h-12 py-2.5')}>
      {big ? <CardArt card={card} size="sm" /> : null}
      <span className="min-w-0 flex-1">
        <span className={cn('block text-g-ink group-hover:text-g-accent-deep', big ? 'font-display text-[1.1875rem] leading-snug' : 'font-text text-[0.9375rem] font-medium')}>{card.name}</span>
        <span className="mt-0.5 block font-text text-[0.8125rem] text-g-ink-muted">
          {card.programmes > 0 ? `${card.programmes} ${card.programmes === 1 ? 'programme' : 'programmes'}` : 'No transfers found'}
          {card.best ? <> · {card.best}</> : null}
          {card.bestTier ? <TierTag tier={card.bestTier} /> : null}
          {card.change ? <span className="text-g-accent-deep"> · {card.change}</span> : null}
          {card.status ? <span> · {card.status}</span> : null}
        </span>
      </span>
      <span aria-hidden className="font-text text-g-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-g-accent">→</span>
    </Link>
  )
}

/**
 * Every card, grouped by bank, the cards people actually hold first. A search
 * box narrows the list as you type; without JavaScript the full list still shows.
 */
export function CardFinder({ banks }: { banks: BankEntry[] }) {
  const [query, setQuery] = useState('')
  const inputId = useId()
  const q = query.trim().toLowerCase()
  const total = banks.reduce((n, b) => n + b.cards.length, 0)
  const filtered = useMemo(
    () => banks.map((b) => ({ ...b, cards: q ? b.cards.filter((c) => matches(c, q)) : b.cards })).filter((b) => b.cards.length > 0),
    [banks, q],
  )
  const shown = filtered.reduce((n, b) => n + b.cards.length, 0)

  return (
    <div>
      <div className="-mx-5 border-b border-g-rule bg-g-paper/95 px-5 py-4 backdrop-blur sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-sm">
            <label htmlFor={inputId} className="sr-only">Find a card by name</label>
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a card, e.g. Infinia, Atlas, Platinum"
              autoComplete="off"
              className="h-12 w-full rounded-full border border-g-rule-strong bg-white/70 px-5 font-text text-[0.9375rem] text-g-ink placeholder:text-g-ink-muted focus:border-g-ink focus:outline-none"
            />
          </div>
          <nav aria-label="Banks" className="flex flex-wrap gap-x-1 gap-y-1">
            {banks.map((b) => (
              <a key={b.slug} href={`#${b.slug}`} className="inline-flex min-h-10 items-center rounded-full px-3 font-text text-[0.8125rem] font-semibold text-g-ink-soft hover:bg-g-paper-deep hover:text-g-ink">
                {b.name.replace(/ (Bank|Mahindra Bank)$/, '')}
              </a>
            ))}
          </nav>
        </div>
        <p aria-live="polite" className="mt-2 font-text text-[0.8125rem] text-g-ink-muted">
          {q ? (shown === 0 ? `No card matches “${query.trim()}”.` : `${shown} of ${total} cards match.`) : `${total} cards from ${banks.length} banks.`}
        </p>
      </div>

      <div className="mt-10 space-y-16 md:mt-12 md:space-y-20">
        {filtered.map((bank) => {
          const lead = q ? bank.cards : bank.cards.filter((c) => c.featured)
          const rest = q ? [] : bank.cards.filter((c) => !c.featured)
          // A bank with few cards shows them all at full size.
          const allBig = !q && bank.cards.length <= 4
          return (
            <section key={bank.slug} id={bank.slug} aria-labelledby={`${bank.slug}-h`} className="scroll-mt-40">
              <div className="grid gap-4 border-t border-g-ink pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-12">
                <div>
                  <h2 id={`${bank.slug}-h`} className="font-display text-g-h2 text-g-ink">{bank.name}</h2>
                  <p className="mt-2 font-text text-[0.8125rem] text-g-ink-muted">
                    {bank.cards.length} {bank.cards.length === 1 ? 'card' : 'cards'} · checked {bank.checked}
                  </p>
                </div>
                {!q ? <p className="font-text text-g-small text-g-ink-soft">{bank.summary}</p> : null}
              </div>
              <ul className="mt-6 grid gap-x-10 md:grid-cols-2">
                {(allBig ? bank.cards : lead).map((c) => (
                  <li key={c.slug} className="border-b border-g-rule"><CardLine card={c} big /></li>
                ))}
              </ul>
              {!allBig && rest.length > 0 ? (
                <div className="mt-6">
                  <Eyebrow>More {bank.name.replace(/ (Bank|Mahindra Bank)$/, '')} cards</Eyebrow>
                  <ul className="mt-2 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
                    {rest.map((c) => (
                      <li key={c.slug} className="border-b border-g-rule"><CardLine card={c} big={false} /></li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>
          )
        })}
      </div>
    </div>
  )
}
