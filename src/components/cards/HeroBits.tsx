'use client'

import { useState } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { stepFor } from '../ui/PointsInput'
import { data } from '@/lib/guide/client-data'
import { CardObject } from '../ui/CardObject'
import { StickyActionBar } from '../ui/StickyActionBar'
import { useCardPage } from './CardPageState'
import { WalletButton } from '../ui/WalletButton'

/** The hero card: tilts under the pointer, turns over to show the balance it holds on its back. */
export function HeroCard({ card }: { card: string }) {
  const c = data.card(card)
  const { points, source } = useCardPage()
  const [flipped, setFlipped] = useState(false)
  if (!c) return null
  return (
    <div className="pmc-hero__object">
      <CardObject
        card={c}
        size="hero"
        priority
        transitionName
        flipped={flipped}
        label={c.name}
        maxTilt={9}
        back={(
          <div className="pmc-back">
            <span className="pmc-back__label">{source === 'example' ? 'Example balance' : 'Balance'}</span>
            <span className="pmc-back__num pm-num">{formatNumber(points)}</span>
            <span className="pmc-back__unit">{c.pointsName}</span>
          </div>
        )}
      />
      <button type="button" className="pmc-flip" aria-pressed={flipped} onClick={() => setFlipped((f) => !f)}>
        <span aria-hidden>↻</span> {flipped ? 'Front' : 'Turn over'}
      </button>
    </div>
  )
}

/** "Add to wallet" for the hero; saves the reader's own balance with the card when they typed one. */
export function HeroWalletButton({ card }: { card: string }) {
  const c = data.card(card)
  const { points, source } = useCardPage()
  if (!c) return null
  return <WalletButton id="hero-add" card={card} name={c.name} balance={source === 'reader' ? points : null} />
}

/** The sticky twin: the card, its balance with a stepper, and "Add to wallet", shown once the hero's button scrolls away. */
export function CardStickyBar({ card, balance = true }: { card: string; balance?: boolean }) {
  const c = data.card(card)
  const { points, setPoints, source } = useCardPage()
  if (!c) return null
  return (
    <StickyActionBar twinId="hero-add">
      <div className="pmc-sticky">
        <CardObject card={c} size="xs" shadow={false} tilt={false} />
        <div className="pmc-sticky__text">
          <span className="pmc-sticky__name">{c.name}</span>
          {balance ? <span className="pmc-sticky__bal">
            <button type="button" aria-label={`${formatNumber(stepFor(points))} fewer ${c.pointsName}`} onClick={() => setPoints(Math.max(0, points - stepFor(points - 1)))}>−</button>
            <span className="pm-num">{formatNumber(points)}</span>
            <button type="button" aria-label={`${formatNumber(stepFor(points))} more ${c.pointsName}`} onClick={() => setPoints(points + stepFor(points))}>+</button>
            <span className="pmc-sticky__unit">{c.pointsName}</span>
          </span> : <span className="pmc-sticky__unit">{c.pointsName}</span>}
        </div>
        <WalletButton card={card} name={c.name} balance={source === 'reader' ? points : null} />
      </div>
    </StickyActionBar>
  )
}
