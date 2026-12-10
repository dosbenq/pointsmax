import Link from 'next/link'
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import { cn } from '../guide/cn'
import { TileCorners } from '../guide/art/ornaments/ChartOrnaments'
import './charts.css'

/** Chart hues, in order. Every chart also names each part in text, so colour is never the only cue. */
export type ChartTone = 'accent' | 'amber' | 'sage' | 'slate' | 'aubergine' | 'muted'
const TONES: ChartTone[] = ['accent', 'amber', 'slate', 'sage', 'aubergine', 'muted']

export interface ChartDatum {
  label: string
  value: number
  tone?: ChartTone
  /** Extra text after the value in the legend ("3 of 10"). */
  note?: string
}

/**
 * A ring chart with its legend. The ring is decorative; the legend (and the
 * figure's accessible name) carries every label and value. Draws in on
 * first view when wrapped in <Reveal>.
 */
export function Donut({ data, title, centre, size = 120, showPercent = true, className }: {
  data: ChartDatum[]
  /** Read as the chart's name: "Alliance coverage". */
  title: string
  /** In the hole: a number or a word. */
  centre?: ReactNode
  size?: number
  showPercent?: boolean
  className?: string
}) {
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0)
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0)
  // A 2px gap between segments, in the ring's own units (its circumference is 100 units across `size` pixels).
  const gap = data.filter((d) => d.value > 0).length > 1 ? (2 * 42) / (size * Math.PI * 0.758) : 0
  const shares = data.map((d) => (total > 0 ? (Math.max(0, d.value) / total) * 100 : 0))
  const segs = data.map((d, i) => ({
    ...d,
    tone: d.tone ?? TONES[i % TONES.length],
    start: shares.slice(0, i).reduce((a, b) => a + b, 0),
    len: Math.max(0, shares[i] - gap),
  }))
  return (
    <figure className={cn('pm-donut', className)}>
      <div className="pm-donut__ring" style={{ width: size, height: size }}>
        <svg viewBox="0 0 42 42" role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${showPercent ? `${pct(d.value)}%` : formatNumber(d.value)}`).join(', ')}`}>
          <circle className="pm-donut__track" cx="21" cy="21" r="15.9155" />
          {segs.map((s) => s.len > 0 ? (
            <circle
              key={s.label}
              className="pm-donut__seg"
              data-tone={s.tone}
              cx="21"
              cy="21"
              r="15.9155"
              pathLength={100}
              style={{ '--len': s.len, '--start': s.start } as CSSProperties}
            >
              <title>{`${s.label}: ${showPercent ? `${pct(s.value)}%` : formatNumber(s.value)}${s.note ? ` (${s.note})` : ''}`}</title>
            </circle>
          ) : null)}
        </svg>
        {centre !== undefined ? <div className="pm-donut__centre">{centre}</div> : null}
      </div>
      <ul className="pm-donut__legend" aria-hidden>
        {segs.map((s) => (
          <li key={s.label}>
            <span className="pm-chart-swatch" data-tone={s.tone} />
            <span className="pm-donut__label">{s.label}</span>
            <span className="pm-donut__value">{showPercent ? `${pct(s.value)}%` : formatNumber(s.value)}{s.note ? <span className="pm-donut__note"> {s.note}</span> : null}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

/**
 * Labelled horizontal bars, longest first if you sort them. Each row reads
 * as text ("Star Alliance, 9 of 12"); the bar is a picture of the same number.
 */
export function BarList({ data, max, title, format = formatNumber, className }: {
  data: (ChartDatum & { href?: string })[]
  /** The value a full bar stands for. Default: the largest value. */
  max?: number
  title?: string
  format?: (n: number) => string
  className?: string
}) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value))
  return (
    <figure className={cn('pm-bars', className)}>
      {title ? <figcaption className="pm-label">{title}</figcaption> : null}
      <ul>
        {data.map((d, i) => {
          const row = (
            <>
              <span className="pm-bars__label">{d.label}</span>
              <span className="pm-bars__bar" aria-hidden>
                <span className="pm-bars__fill" data-tone={d.tone ?? 'accent'} style={{ '--v': Math.min(1, d.value / top), '--i': i } as CSSProperties} />
              </span>
              <span className="pm-bars__value">{format(d.value)}{d.note ? <span className="pm-bars__note"> {d.note}</span> : null}</span>
            </>
          )
          return <li key={d.label}>{d.href ? <Link href={d.href} className="pm-bars__row">{row}</Link> : <div className="pm-bars__row">{row}</div>}</li>
        })}
      </ul>
    </figure>
  )
}

/** A stat: tracked label (with an optional icon), a big value, a line under it, and room for a picture. */
export function StatTile({ label, icon, value, sub, media, href, corners = false, className }: {
  label: string
  icon?: ReactNode
  value: ReactNode
  sub?: ReactNode
  /** A card thumbnail, an emblem: sits at the tile's right. */
  media?: ReactNode
  href?: string
  /** Viewfinder corners (art library), for a tile that should read as an instrument. */
  corners?: boolean
  className?: string
}) {
  const body = (
    <>
      {corners ? <TileCorners /> : null}
      <div className="min-w-0">
        <p className="pm-label flex items-center gap-1.5">{icon ? <span aria-hidden className="pm-tile__icon">{icon}</span> : null}{label}</p>
        <div className="pm-tile__value" title={typeof value === 'string' ? value : undefined}>{value}</div>
        {sub ? <div className="pm-tile__sub">{sub}</div> : null}
      </div>
      {media ? <div className="pm-tile__media">{media}</div> : null}
    </>
  )
  return href ? <Link href={href} className={cn('pm-tile pm-tile--link pm-co-host', className)}>{body}</Link> : <div className={cn('pm-tile', className)}>{body}</div>
}

type ChipProps = {
  children: ReactNode
  icon?: ReactNode
  count?: number
  tone?: ChartTone | 'plain'
  className?: string
} & (
  | { as?: 'span'; href?: never; pressed?: never; onClick?: never }
  | { as: 'link'; href: string; pressed?: never; onClick?: never }
  | ({ as: 'button'; pressed?: boolean; href?: never } & Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'disabled' | 'aria-label'>)
)

/**
 * A small pill: a filter (button, aria-pressed), a link, or a static tag with
 * a count ("Star Alliance 9"). A pressed chip is filled and carries a tick,
 * not just a different colour.
 */
export function Chip(props: ChipProps) {
  const { children, icon, count, tone = 'plain', className } = props
  const inner = (
    <>
      {props.as === 'button' && props.pressed ? <span aria-hidden className="pm-chip__tick">✓</span> : icon ? <span aria-hidden className="pm-chip__icon">{icon}</span> : null}
      <span>{children}</span>
      {count !== undefined ? <span className="pm-chip__count">{formatNumber(count)}</span> : null}
    </>
  )
  const cls = cn('pm-chip', className)
  if (props.as === 'link') return <Link href={props.href} className={cls} data-tone={tone}>{inner}</Link>
  if (props.as === 'button') {
    return (
      <button type="button" className={cls} data-tone={tone} aria-pressed={props.pressed} onClick={props.onClick} disabled={props.disabled} aria-label={props['aria-label']}>
        {inner}
      </button>
    )
  }
  return <span className={cls} data-tone={tone}>{inner}</span>
}
