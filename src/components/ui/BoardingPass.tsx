import type { CSSProperties, ElementType, ReactNode } from 'react'
import { cn } from '../guide/cn'
import { Barcode } from '../guide/art/pass/PassOrnaments'
import './boarding-pass.css'

export interface BoardingPassProps {
  /** The main part: route, figures, who sends what. */
  children: ReactNode
  /** The tear-off stub: the one number to keep (miles that arrive, points needed). */
  stub?: ReactNode
  /** A band across the top of the main part: a tracked label, a status mark, a rank. */
  header?: ReactNode
  /** Printed stock: warm paper (default), night card, or ember for the best result. */
  tone?: 'paper' | 'night' | 'ember'
  /** Where the stub sits from this container width up; below it the stub drops under the main part. */
  as?: ElementType
  /** Dimmed, for unconfirmed or unreachable results (never colour alone: say why in the content). */
  muted?: boolean
  /** Name for a shared-element transition (vtName('pass', id)). */
  transitionName?: string
  /** A decorative barcode on the stub (art library; never scannable), seeded by this text, e.g. the route id. */
  barcode?: string
  className?: string
  style?: CSSProperties
}

/**
 * A result or target as a printed boarding pass: a main part and a stub,
 * divided by a perforation with a notch cut from each edge (real cut-outs,
 * so the surface behind shows through). Side by side when there is room
 * (container width 30rem and up), stub underneath on a phone. A layout
 * primitive: it holds whatever you put in its slots.
 */
export function BoardingPass({ children, stub, header, tone = 'paper', as: Tag = 'article', muted = false, transitionName, barcode, className, style }: BoardingPassProps) {
  return (
    <div className={cn('pm-pass-wrap', className)} style={style}>
      <Tag className="pm-pass" data-tone={tone} data-surface={tone === 'night' ? 'night' : 'paper'} data-muted={muted ? 'true' : undefined} data-stub={stub ? 'true' : 'false'} style={transitionName ? { viewTransitionName: transitionName } : undefined}>
        <div className="pm-pass__main">
          {header ? <div className="pm-pass__header">{header}</div> : null}
          <div className="pm-pass__body">{children}</div>
        </div>
        {stub ? (
          <>
            <div className="pm-pass__perf" aria-hidden />
            <div className="pm-pass__stub">
              {stub}
              {barcode ? <Barcode value={barcode} width={120} height={22} className="mt-3 opacity-70" /> : null}
            </div>
          </>
        ) : null}
      </Tag>
    </div>
  )
}

/** A labelled field on a pass: tiny tracked label, then the value. */
export function PassField({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <p className="pm-label">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}
