import type { CSSProperties, ReactNode } from 'react'
import type { ClientCard, Tier } from '@/lib/guide/calc'
import { cn } from '../guide/cn'
import { CardObject } from './CardObject'
import './compare.css'

export type Side = 'a' | 'b' | 'c'

/** The colour of a side, for inline styles: rgb(var(--pm-side-a)). */
export function sideColor(side: Side): string {
  return `rgb(var(--pm-side-${side}))`
}

/**
 * Decides a comparison row. A side wins only where the values differ; at an
 * equal value a confirmed rate beats a reported one; unconfirmed never wins.
 * Returns the winning side, or null for a tie (show no pill).
 */
export function winnerOf(values: { side: Side; value: number | null; tier?: Tier | null }[], higherIsBetter = true): Side | null {
  const live = values.filter((v) => v.value !== null && v.tier !== 'unconfirmed') as { side: Side; value: number; tier?: Tier | null }[]
  if (live.length < 2 && values.length > 1 && live.length === 1) return live[0].side
  if (live.length < 2) return null
  const rank = (v: { value: number; tier?: Tier | null }) => [higherIsBetter ? -v.value : v.value, v.tier === 'reported' ? 1 : 0]
  const sorted = [...live].sort((x, y) => rank(x)[0] - rank(y)[0] || rank(x)[1] - rank(y)[1])
  const [first, second] = sorted
  if (first.value === second.value && (first.tier === 'reported') === (second.tier === 'reported')) return null
  return first.side
}

/** A small pill in the side's colour, shown only on rows where the sides differ. */
export function WinPill({ side, children = 'Better', className }: { side: Side; children?: ReactNode; className?: string }) {
  return (
    <span className={cn('pm-win', className)} style={{ '--side': `var(--pm-side-${side})` } as CSSProperties}>
      <span aria-hidden>▲</span>{children}
    </span>
  )
}

/**
 * The line-up: the whole set (cards being compared, a wallet being built) as
 * a strip that stays in view (position: sticky) while the reader goes through
 * one item at a time. Each card carries its side's colour as an underline.
 */
export function LineupStrip({ cards, sides, label, className, active }: { cards: ClientCard[]; sides?: Side[]; label: string; className?: string; active?: string | null }) {
  return (
    <nav aria-label={label} className={cn('pm-lineup', className)}>
      <ol>
        {cards.map((c, i) => {
          const side = sides?.[i]
          return (
            <li key={c.slug} data-active={active === c.slug ? 'true' : undefined} style={side ? ({ '--side': `var(--pm-side-${side})` } as CSSProperties) : undefined}>
              <a href={`#${c.slug}`} className="pm-lineup__item pm-co-host">
                <CardObject card={c} size="xs" tilt={false} shadow={false} />
                <span className="pm-lineup__name">{c.name}</span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
