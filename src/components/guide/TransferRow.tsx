import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Transfer } from '@/lib/guide/types'
import { ConfidenceTags, RatioFigure, SourceLine, TransferDetails } from './TransferFacts'

/**
 * One transfer as a row of facts: who it goes to, the rate, the conditions and
 * the source. Used on card pages (title = programme) and programme pages (title = card).
 */
export function TransferRow({
  transfer,
  pointsName,
  title,
  href,
  subtitle,
  lead,
}: {
  transfer: Transfer
  pointsName: string
  title: string
  href: string
  subtitle?: ReactNode
  lead?: ReactNode
}) {
  return (
    <li className="grid gap-6 [&>*]:min-w-0 border-t border-g-rule py-9 first:border-t-0 first:pt-4 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.8fr)_minmax(0,1.5fr)] md:gap-10">
      <div className="flex gap-4">
        {lead}
        <div className="min-w-0">
          <h3 className="font-display text-g-h3 font-normal text-g-ink">
            <Link href={href} className="hover:text-g-accent-deep">{title}</Link>
          </h3>
          {subtitle ? <p className="mt-1.5 font-text text-[0.8125rem] text-g-ink-muted">{subtitle}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
            <ConfidenceTags transfer={transfer} />
          </div>
        </div>
      </div>
      <RatioFigure transfer={transfer} pointsName={pointsName} compact />
      <div className="space-y-6">
        <TransferDetails transfer={transfer} />
        <SourceLine transfer={transfer} />
      </div>
    </li>
  )
}
