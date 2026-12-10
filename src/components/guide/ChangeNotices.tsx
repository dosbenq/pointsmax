import Link from 'next/link'
import { formatDate, isAhead } from '@/lib/guide/model'
import type { CardNotice } from '@/lib/guide/types'
import { cn } from './cn'
import { Eyebrow } from './ui'

/**
 * Dated changes the bank has announced for a card, soonest first. Worded with
 * the date ("from 1 Jan 2027"), never "next month", so a build stays true;
 * the heading flips from "Changing" to "Changed" once the build date passes.
 */
export function ChangeNotices({ notices, className }: { notices: CardNotice[]; className?: string }) {
  if (notices.length === 0) return null
  const first = notices[0].effective
  const ahead = isAhead(first)
  return (
    <aside aria-labelledby="changes-h" className={cn('border border-g-accent/40 bg-g-accent-soft/50 px-5 py-6 sm:px-7', className)}>
      <Eyebrow className="text-g-accent-deep">Announced by the bank</Eyebrow>
      <h2 id="changes-h" className="mt-2 font-display text-g-h3 text-g-ink">
        {ahead ? 'Changing' : 'Changed'} on {formatDate(first)}
      </h2>
      <ul className="mt-4 space-y-3">
        {notices.map((n) => (
          <li key={`${n.effective}-${n.kind}-${n.text}`} className="grid gap-1 font-text text-g-small text-g-ink sm:grid-cols-[7.5rem_1fr] sm:gap-4">
            <span className="font-semibold tabular-nums text-g-accent-deep">{isAhead(n.effective) ? 'From' : 'Since'} {formatDate(n.effective)}</span>
            <span>
              {n.text}{' '}
              <a href={n.sourceUrl} rel="noopener" className="whitespace-nowrap font-semibold underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">Source ↗</a>
            </span>
          </li>
        ))}
      </ul>
      {notices.some((n) => n.kind === 'transfer') ? (
        <p className="mt-4 font-text text-[0.8125rem] text-g-ink-soft">
          The rates on this page are today&apos;s. Rows the notice covers show the new rate beside them; where the notice does not clearly cover a partner, the row quotes it instead.
        </p>
      ) : null}
    </aside>
  )
}

/** A one-line pointer to an announced change, for the home page. */
export function ChangeBanner({ notice, cardName, summary, href, guideHref }: { notice: CardNotice; cardName: string; summary: string; href: string; guideHref?: string }) {
  const ahead = isAhead(notice.effective)
  return (
    <div className="border-b border-g-accent/40 bg-g-accent-soft/60">
    <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-5 py-4 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
      <p className="font-text text-g-small text-g-ink">
        <span className="mr-2 inline-flex rounded-full bg-g-ink px-2.5 py-1 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-g-paper">{ahead ? 'Coming up' : 'Changed'}</span>
        <span className="font-semibold">{cardName} transfer rates {ahead ? 'change' : 'changed'} on {formatDate(notice.effective)}.</span>{' '}
        {summary}
      </p>
      <span className="flex shrink-0 gap-5">
        {guideHref ? <Link href={guideHref} className="inline-flex min-h-11 items-center font-text text-[0.875rem] font-semibold text-g-ink underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">What changes →</Link> : null}
        <Link href={href} className="inline-flex min-h-11 items-center font-text text-[0.875rem] font-semibold text-g-ink-soft underline decoration-g-rule-strong underline-offset-4 hover:text-g-accent">Card page</Link>
      </span>
    </div>
    </div>
  )
}
