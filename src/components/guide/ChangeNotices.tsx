import Link from 'next/link'
import type { ClientNotice } from '@/lib/guide/calc'
import { formatDate } from '@/lib/guide/calc/format'
import { cn } from './cn'

/**
 * Dated changes the bank has announced for a card, soonest first. Worded with
 * the date ("from 1 Jan 2027"), never "next month", so a static build stays
 * true. Whether a date has passed is the build's view (`today`).
 */
export function ChangeNotices({ notices, today, className }: { notices: ClientNotice[]; today: string; className?: string }) {
  if (notices.length === 0) return null
  const first = notices[0].effective
  const ahead = first > today
  return (
    <aside aria-labelledby="changes-h" className={cn('rounded-[var(--pm-r-md)] bg-accent/[0.07] px-5 py-6 shadow-[inset_0_0_0_1px_rgb(var(--pm-accent)/0.3)] sm:px-7', className)}>
      <p className="pm-label text-accent">Announced by the bank</p>
      <h2 id="changes-h" className="mt-2 font-display text-g-h3 text-fg">{ahead ? 'Changing' : 'Changed'} on {formatDate(first)}</h2>
      <ul className="mt-4 space-y-3">
        {notices.map((n) => (
          <li key={`${n.effective}-${n.kind}-${n.text}`} className="grid gap-1 text-[0.9375rem] text-fg sm:grid-cols-[8rem_1fr] sm:gap-4">
            <span className="font-semibold tabular-nums text-accent">{n.effective > today ? 'From' : 'Since'} {formatDate(n.effective)}</span>
            <span>{n.text}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}

/** A one-line pointer to an announced change, for the home page. */
export function ChangeBanner({ effective, cardName, summary, href, today }: { effective: string; cardName: string; summary: string; href: string; today: string }) {
  const ahead = effective > today
  return (
    <div data-surface="night" className="border-b border-rule">
      <div className="mx-auto flex max-w-page flex-col gap-3 px-gutter py-3.5 md:flex-row md:items-center md:justify-between">
        <p className="text-[0.875rem] text-fg">
          <span className="mr-2 inline-flex rounded-full bg-accent px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-pm-night">{ahead ? 'Coming up' : 'Changed'}</span>
          <span className="font-semibold">{cardName} transfer rates {ahead ? 'change' : 'changed'} on {formatDate(effective)}.</span>{' '}
          <span className="text-fg-soft">{summary}</span>
        </p>
        <Link href={href} className="inline-flex min-h-11 shrink-0 items-center text-[0.875rem] font-semibold text-fg underline decoration-fg/30 underline-offset-4 hover:text-accent">See what changes →</Link>
      </div>
    </div>
  )
}
