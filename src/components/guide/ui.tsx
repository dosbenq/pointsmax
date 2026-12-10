// Small building blocks of the India guide design system.
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from './cn'
import './styles/details.css'

export function Wrap({ children, className, narrow = false }: { children: ReactNode; className?: string; narrow?: boolean }) {
  return (
    <div className={cn('mx-auto w-full px-5 sm:px-8 lg:px-12', narrow ? 'max-w-[760px] lg:px-0' : 'max-w-[1280px]', className)}>
      {children}
    </div>
  )
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('font-text text-g-eyebrow font-semibold uppercase text-g-ink-muted', className)}>{children}</p>
}

type TagTone = 'plain' | 'accent' | 'confirmed' | 'partial' | 'reported' | 'disputed' | 'sample' | 'solid'

const TAG_TONES: Record<TagTone, string> = {
  plain: 'border border-g-rule-strong text-g-ink-soft',
  confirmed: 'text-g-ink-muted ring-1 ring-inset ring-g-rule',
  reported: 'bg-g-paper-deep text-g-ink-soft ring-1 ring-inset ring-g-rule-strong',
  disputed: 'border border-g-accent/50 text-g-accent-deep',
  accent: 'bg-g-accent-soft text-g-accent-deep',
  partial: 'bg-g-partial-soft text-g-partial',
  sample: 'border border-dashed border-g-partial text-g-partial',
  solid: 'bg-g-ink text-g-paper',
}

export function Tag({ children, tone = 'plain', className }: { children: ReactNode; tone?: TagTone; className?: string }) {
  return (
    <span
      data-tone={tone}
      className={cn(
        'pm-tag inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-text text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.12em]',
        TAG_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function ArrowLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'group inline-flex min-h-11 items-center gap-2 font-text text-[0.9375rem] font-semibold text-g-ink underline decoration-g-rule-strong decoration-1 underline-offset-[6px] transition-colors duration-300 hover:text-g-accent hover:decoration-g-accent',
        className,
      )}
    >
      {children}
      <span aria-hidden className="transition-transform duration-300 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:translate-x-1 group-focus-visible:translate-x-1">→</span>
    </Link>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  action,
  id,
}: {
  eyebrow?: string
  title: string
  intro?: ReactNode
  action?: ReactNode
  id?: string
}) {
  return (
    <div className="flex flex-col gap-5 border-t border-g-ink pt-6 md:flex-row md:items-end md:justify-between md:gap-12">
      <div className="max-w-[640px]">
        {eyebrow ? <Eyebrow className="mb-3">{eyebrow}</Eyebrow> : null}
        <h2 id={id} className="font-display text-g-h2 font-normal text-g-ink [font-variation-settings:'opsz'_96]">{title}</h2>
        {intro ? <p className="mt-3 font-text text-g-body text-g-ink-soft">{intro}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

/** A short definition line: label on the left, value on the right, thin rule between rows. */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-t border-g-rule py-3 first:border-t-0 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="font-text text-g-small text-g-ink-muted">{label}</dt>
      <dd className="font-text text-g-small text-g-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/** Cuts text at a word boundary near `limit` characters. */
export function preview(text: string, limit: number): string {
  if (text.length <= limit) return text
  const cut = text.slice(0, limit)
  const space = cut.lastIndexOf(' ')
  return `${(space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:(.]+$/, '')}…`
}

/**
 * Bank terms can run to a paragraph. Show the start, and the rest behind a
 * native disclosure (works without JavaScript, readable by screen readers).
 */
export function LongText({ text, limit = 180, className }: { text: string; limit?: number; className?: string }) {
  if (text.length <= limit) return <span className={className}>{text}</span>
  return (
    <details className={cn('group', className)}>
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">{preview(text, limit)} </span>
        <span className="inline-flex min-h-8 items-center whitespace-nowrap font-text text-[0.8125rem] font-semibold not-italic text-g-accent-deep underline decoration-g-rule-strong underline-offset-4">
          <span className="group-open:hidden">Read all</span>
          <span className="hidden group-open:inline">Show less</span>
        </span>
      </summary>
      <span className="block">{text}</span>
    </details>
  )
}

/** "3 cards", "1 card". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** "A", "A and B", "A, B and C", or "A, B, C and 4 more" past `max` names. */
export function joinNames(names: string[], max = Number.POSITIVE_INFINITY): string {
  const shown = names.slice(0, max)
  const rest = names.length - shown.length
  if (rest > 0) return `${shown.join(', ')} and ${rest} more`
  if (shown.length <= 1) return shown.join('')
  return `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
}

/** "Airlines (12) · Hotels (5)": links to each list on the page, for long pages. */
export function JumpList({ items, label = 'On this page' }: { items: { href: string; text: string; count: number }[]; label?: string }) {
  if (items.length < 2) return null
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-x-1 gap-y-1 border-y border-rule py-2.5">
      <span className="mr-2 font-text text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-fg-muted">{label}</span>
      {items.map((i) => (
        <a key={i.href} href={i.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 font-text text-[0.8125rem] font-semibold text-fg-soft hover:bg-fg/5 hover:text-fg">
          {i.text}
          <span className="font-normal tabular-nums text-fg-muted">{i.count}</span>
        </a>
      ))}
    </nav>
  )
}
