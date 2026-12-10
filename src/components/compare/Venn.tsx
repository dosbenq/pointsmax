import type { CSSProperties } from 'react'
import { formatNumber } from '@/lib/guide/calc/format'
import type { Side } from './facts'

/**
 * Reach overlap as a small diagram: one circle per side in its colour, and
 * the count of programmes in each region (only that card; shared). The
 * counts are in the text, so nothing depends on colour; the whole figure has
 * a label that reads every region.
 */
export function Venn({ sides, names, regions }: { sides: Side[]; names: string[]; regions: Record<string, string[]> }) {
  const n = (key: string) => regions[key]?.length ?? 0
  const label = Object.entries(regions)
    .map(([k, v]) => `${k.length === 1 ? `only ${names[sides.indexOf(k as Side)]}` : k.length === sides.length ? (sides.length === 2 ? 'both' : 'all three') : k.split('').map((s) => names[sides.indexOf(s as Side)]).join(' and ')}: ${v.length}`)
    .join('; ')
  const fill = (s: Side) => ({ fill: `rgb(var(--pm-side-${s}) / 0.14)`, stroke: `rgb(var(--pm-side-${s}))` }) as CSSProperties
  if (sides.length === 2) {
    return (
      <svg viewBox="0 0 280 170" className="cx-venn" role="img" aria-label={`Programmes reached: ${label}`}>
        <circle cx="108" cy="85" r="72" style={fill('a')} strokeWidth="1.5" />
        <circle cx="172" cy="85" r="72" style={fill('b')} strokeWidth="1.5" />
        <text x="72" y="92" className="cx-venn__n">{formatNumber(n('a'))}</text>
        <text x="140" y="92" className="cx-venn__n cx-venn__n--shared">{formatNumber(n('ab'))}</text>
        <text x="208" y="92" className="cx-venn__n">{formatNumber(n('b'))}</text>
        <text x="140" y="112" className="cx-venn__k">shared</text>
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 280 240" className="cx-venn" role="img" aria-label={`Programmes reached: ${label}`}>
      <circle cx="110" cy="92" r="70" style={fill('a')} strokeWidth="1.5" />
      <circle cx="170" cy="92" r="70" style={fill('b')} strokeWidth="1.5" />
      <circle cx="140" cy="145" r="70" style={fill('c')} strokeWidth="1.5" />
      <text x="82" y="78" className="cx-venn__n">{formatNumber(n('a'))}</text>
      <text x="198" y="78" className="cx-venn__n">{formatNumber(n('b'))}</text>
      <text x="140" y="196" className="cx-venn__n">{formatNumber(n('c'))}</text>
      <text x="140" y="70" className="cx-venn__n cx-venn__n--sm">{formatNumber(n('ab'))}</text>
      <text x="104" y="140" className="cx-venn__n cx-venn__n--sm">{formatNumber(n('ac'))}</text>
      <text x="176" y="140" className="cx-venn__n cx-venn__n--sm">{formatNumber(n('bc'))}</text>
      <text x="140" y="120" className="cx-venn__n cx-venn__n--shared">{formatNumber(n('abc'))}</text>
    </svg>
  )
}
