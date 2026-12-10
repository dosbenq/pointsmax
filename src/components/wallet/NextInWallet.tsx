'use client'

import { programmesText } from './model'
import type { CSSProperties } from 'react'
import { SUGGESTION_LABEL, suggestionReason, type Suggestion } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { bankAccent } from '@/lib/guide/accents'
import { CardObject } from '@/components/ui/CardObject'
import { IconAdd, IconArrowRight } from '@/components/guide/art/icons/Icon'
import { TransitionLink } from '@/components/ui/view-transitions'

/**
 * Three reasoned suggestions, one per kind where the wallet allows: fills
 * an alliance, reaches a programme, lifts a cap. Each card stands on a small
 * stage tinted by its bank, links to our own card page, and can go straight
 * into the wallet. About reach, never advice to apply.
 */
export function NextInWallet({ suggestions, onAdd, reach }: { suggestions: Suggestion[]; onAdd: (slug: string) => void; reach: Map<string, number> }) {
  return (
    <ul className="wl-next">
      {suggestions.map((s) => {
        const c = data.card(s.card)
        if (!c) return null
        return (
          <li key={s.card} className="wl-pick pm-accent" style={{ '--accent': bankAccent(c.bank) } as CSSProperties}>
            <p className="pm-label wl-pick__why">{SUGGESTION_LABEL[s.kind]}</p>
            <TransitionLink href={`/cards/${c.slug}`} className="wl-pick__stage pm-co-host" aria-label={`${c.name}: see the card`}>
              <CardObject card={c} size="md" transitionName />
            </TransitionLink>
            <h3 className="wl-pick__name"><TransitionLink href={`/cards/${c.slug}`}>{c.name}</TransitionLink></h3>
            <p className="wl-pick__meta">{data.bank(c.bank)?.name} · {programmesText(reach.get(c.slug) ?? 0)}{c.availability === 'invitation' ? ' · by invitation' : ''}</p>
            <p className="wl-pick__reason">{suggestionReason(data, s)}</p>
            <div className="wl-pick__actions">
              <button type="button" className="pm-btn pm-btn--sm" onClick={() => onAdd(c.slug)}><IconAdd size={16} />Add to wallet</button>
              <TransitionLink href={`/cards/${c.slug}`} className="wl-link">See the card<IconArrowRight size={16} /></TransitionLink>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
