'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { useId, useMemo, useRef, useState } from 'react'
import type { TransferOption } from '../_kit/types'
import { buildFlowGraph, layoutFlow, type FlowLayout, type WalletSource } from './flow-layout'
import { compactNumber, type Region } from './format'
import { useElementWidth } from './hooks'

type Hover = { kind: 'source' | 'target'; id: string } | null

const PHONE_LIMIT = 8

function truncate(text: string, maxChars: number): string {
  return text.length <= maxChars ? text : `${text.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`
}

export function FlowDiagram({
  options,
  wallet,
  region,
  exampleTargetId,
  onSelectTarget,
}: {
  options: TransferOption[]
  wallet: WalletSource[]
  region: Region
  /** Airline whose bonus is an example value (labelled in the diagram). */
  exampleTargetId: string | null
  onSelectTarget: (programId: string) => void
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(wrapRef)
  const reduce = useReducedMotion()
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [hover, setHover] = useState<Hover>(null)
  const [showAll, setShowAll] = useState(false)
  const [revealed, setRevealed] = useState(false)

  const compact = width > 0 && width < 600
  const visible = compact && !showAll ? options.slice(0, PHONE_LIMIT) : options
  const hidden = options.length - visible.length

  const layout: FlowLayout | null = useMemo(() => {
    if (!width) return null
    const graph = buildFlowGraph(visible, wallet)
    return layoutFlow(
      graph,
      compact
        ? { width, labelLeft: 92, labelRight: 124, rowMin: 30, gap: 5, nodeWidth: 7, sourceMinHeight: 44 }
        : { width, labelLeft: 190, labelRight: 250, rowMin: 34, gap: 7, nodeWidth: 10, sourceMinHeight: 56 },
    )
  }, [visible, wallet, width, compact])

  const related = (linkSource: string, linkTarget: string) =>
    !hover || (hover.kind === 'source' ? hover.id === linkSource : hover.id === linkTarget)

  const leftChars = compact ? 12 : 22
  const rightChars = compact ? 17 : 30
  const pad = 8
  const bonusTargets = new Set(layout?.links.filter((l) => l.bonusPct).map((l) => l.target) ?? [])
  const unitById = new Map(wallet.map((w) => [w.program_id, w.unit ?? 'pts']))

  return (
    <div ref={wrapRef}>
      {layout && (
        <svg
          viewBox={`0 ${-pad} ${layout.width} ${layout.height + pad * 2}`}
          width={layout.width}
          height={layout.height + pad * 2}
          role="img"
          aria-labelledby={`${uid}-title`}
          onMouseLeave={() => setHover(null)}
        >
          <title id={`${uid}-title`}>
            {`Where your points can go: ${options.length} airline program${options.length === 1 ? '' : 's'}. The list below has every number.`}
          </title>
          <defs>
            {layout.links.map((link, i) => {
              const s = layout.sources.find((n) => n.id === link.source)
              const t = layout.targets.find((n) => n.id === link.target)
              return (
                <linearGradient key={link.id} id={`${uid}-g${i}`} gradientUnits="userSpaceOnUse" x1={link.x0} x2={link.x1} y1={0} y2={0}>
                  <stop offset="0" className="f-stop-src" style={{ ['--c' as string]: s?.color ?? '#888' }} />
                  <stop offset="0.45" className="f-stop-src" style={{ ['--c' as string]: s?.color ?? '#888' }} stopOpacity={0.85} />
                  <stop offset="1" stopColor={t?.color ?? '#888'} />
                </linearGradient>
              )
            })}
            <filter id={`${uid}-glow`} x="-20%" y="-50%" width="140%" height="200%">
              <feGaussianBlur stdDeviation="5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <clipPath id={`${uid}-reveal`}>
              <motion.rect
                x={0}
                y={-pad}
                height={layout.height + pad * 2}
                initial={{ width: reduce ? layout.width : 0 }}
                animate={{ width: layout.width }}
                transition={{ duration: reduce ? 0 : 1.5, ease: [0.22, 1, 0.36, 1], delay: reduce ? 0 : 0.15 }}
                onAnimationComplete={() => setRevealed(true)}
              />
            </clipPath>
          </defs>

          <g clipPath={`url(#${uid}-reveal)`}>
            {layout.links.map((link, i) => {
              const on = related(link.source, link.target)
              return (
                <g key={link.id}>
                  {link.bonusPct ? (
                    <path d={link.path} fill="#fb923c" opacity={on ? 0.55 : 0.08} filter={`url(#${uid}-glow)`} style={{ transition: 'opacity .35s' }} />
                  ) : null}
                  <path
                    className="f-ribbon"
                    d={link.path}
                    fill={`url(#${uid}-g${i})`}
                    style={{ opacity: hover ? (on ? 0.9 : 0.06) : 'var(--f-ribbon-opacity)' }}
                  />
                </g>
              )
            })}

            {revealed && !reduce &&
              layout.links.slice(0, 48).map((link, i) => {
                const r = Math.max(1.3, Math.min(3, (link.ty1 - link.ty0) / 7))
                const dur = 2.6 + ((i * 7) % 11) / 6
                return (
                  <g key={`p-${link.id}`} opacity={related(link.source, link.target) ? 0.95 : 0.1}>
                    {[0, 1].map((k) => (
                      <circle key={k} r={r} fill={link.bonusPct ? '#fff7ed' : '#ffffff'} style={{ filter: 'drop-shadow(0 0 3px rgba(255,255,255,.9))' }}>
                        <animateMotion dur={`${dur}s`} repeatCount="indefinite" begin={`-${(((i * 0.37) % dur) + k * (dur / 2)).toFixed(2)}s`} path={link.centerline} />
                      </circle>
                    ))}
                  </g>
                )
              })}
          </g>

          {/* Sources */}
          {layout.sources.map((node) => {
            const dim = hover && !(hover.kind === 'source' && hover.id === node.id) && !layout.links.some((l) => l.source === node.id && related(l.source, l.target))
            return (
              <g
                key={node.id}
                onMouseEnter={() => setHover({ kind: 'source', id: node.id })}
                style={{ opacity: dim ? 0.35 : 1, transition: 'opacity .3s' }}
              >
                <rect x={node.x} y={node.y} width={node.width} height={node.height} rx={node.width / 2} fill={node.color} />
                <rect x={0} y={node.y} width={node.x} height={node.height} fill="transparent" />
                <text className="f-node-label" x={node.x - 10} y={node.y + node.height / 2 - 2} textAnchor="end">
                  {truncate(node.label, leftChars)}
                </text>
                <text className="f-node-sub" x={node.x - 10} y={node.y + node.height / 2 + 13} textAnchor="end">
                  {`${compactNumber(node.value, region)} ${unitById.get(node.id) ?? 'pts'}`}
                </text>
              </g>
            )
          })}

          {/* Airlines */}
          {layout.targets.map((node) => {
            const on = !hover || (hover.kind === 'target' ? hover.id === node.id : layout.links.some((l) => l.target === node.id && l.source === hover.id))
            const bonus = bonusTargets.has(node.id) ? Math.max(...layout.links.filter((l) => l.target === node.id).map((l) => l.bonusPct ?? 0)) : 0
            const cy = node.y + node.height / 2
            const tx = node.x + node.width + 10
            const label = truncate(node.label, rightChars - (bonus ? 6 : 0))
            const tagX = Math.min(tx + label.length * 6.5 + 6, layout.width - 40)
            return (
              <g
                key={node.id}
                className="f-node-target"
                onMouseEnter={() => setHover({ kind: 'target', id: node.id })}
                onClick={() => onSelectTarget(node.id)}
                style={{ opacity: on ? 1 : 0.35, transition: 'opacity .3s' }}
              >
                <rect x={node.x} y={node.y} width={layout.width - node.x} height={node.height} fill="transparent" />
                <rect x={node.x} y={node.y} width={node.width} height={node.height} rx={node.width / 2} fill={node.color} />
                <text className="f-node-label" x={tx} y={cy - 2}>
                  {label}
                </text>
                <text className="f-node-sub" x={tx} y={cy + 13}>
                  {`${compactNumber(node.value, region)} mi`}
                  {bonus && exampleTargetId === node.id ? ' · example' : ''}
                </text>
                {bonus ? (
                  <g transform={`translate(${tagX}, ${cy - 15})`}>
                    <rect width={38} height={17} rx={8.5} fill="#fdba74" />
                    <text x={19} y={12.2} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#7c2d12">{`+${bonus}%`}</text>
                  </g>
                ) : null}
              </g>
            )
          })}
        </svg>
      )}
      {hidden > 0 && (
        <button type="button" className="f-link-btn" onClick={() => setShowAll(true)}>
          Show all {options.length} airlines in the diagram
        </button>
      )}
    </div>
  )
}

/** Placeholder ribbons while results load (no numbers, no names). */
export function FlowSkeleton() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const w = 1000
  const h = 300
  const sources = [70, 160, 230]
  const targets = [20, 60, 100, 140, 180, 220, 260]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" aria-hidden style={{ display: 'block' }}>
      <defs>
        <linearGradient id={`${uid}-sk`} x1="0" x2="1">
          <stop offset="0" stopColor="var(--f-accent-1)" />
          <stop offset="1" stopColor="var(--f-accent-3)" />
        </linearGradient>
      </defs>
      {sources.flatMap((sy, si) =>
        targets.map((ty, ti) => {
          const x0 = 160
          const x1 = 820
          const mx = (x0 + x1) / 2
          const d = `M${x0},${sy - 18} C${mx},${sy - 18} ${mx},${ty} ${x1},${ty} L${x1},${ty + 14} C${mx},${ty + 14} ${mx},${sy + 18} ${x0},${sy + 18} Z`
          return (
            <path key={`${si}-${ti}`} d={d} fill={`url(#${uid}-sk)`} className="f-skeleton-ribbon" style={{ animationDelay: `${(si * 7 + ti) * 0.08}s` }} />
          )
        }),
      )}
      {sources.map((sy) => <rect key={sy} x={150} y={sy - 22} width={10} height={44} rx={5} fill="var(--f-line-strong)" />)}
      {targets.map((ty) => <rect key={ty} x={820} y={ty - 2} width={10} height={20} rx={5} fill="var(--f-line-strong)" />)}
    </svg>
  )
}

/** Empty-state teaser: abstract ribbons from a wallet to airline programs (no data, no names). */
export function TeaserFlow() {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const reduce = useReducedMotion()
  const targets = [18, 62, 106, 150, 194]
  const x0 = 46
  const x1 = 440
  const mx = (x0 + x1) / 2
  return (
    <svg viewBox="0 0 540 226" width="100%" aria-hidden className="f-teaser">
      <defs>
        <linearGradient id={`${uid}-t`} x1="0" x2="1">
          <stop offset="0" stopColor="var(--f-accent-1)" />
          <stop offset="0.6" stopColor="var(--f-accent-2)" />
          <stop offset="1" stopColor="var(--f-accent-3)" />
        </linearGradient>
      </defs>
      {targets.map((ty, i) => {
        const sy0 = 70 + i * 17
        const d = `M${x0},${sy0} C${mx},${sy0} ${mx},${ty} ${x1},${ty} L${x1},${ty + 16} C${mx},${ty + 16} ${mx},${sy0 + 17} ${x0},${sy0 + 17} Z`
        const center = `M${x0},${sy0 + 8} C${mx},${sy0 + 8} ${mx},${ty + 8} ${x1},${ty + 8}`
        return (
          <g key={ty}>
            <motion.path
              d={d}
              fill={`url(#${uid}-t)`}
              initial={reduce ? false : { opacity: 0, x: -20 }}
              animate={{ opacity: 0.3, x: 0 }}
              transition={{ delay: reduce ? 0 : 0.5 + i * 0.12, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            />
            {!reduce && (
              <circle r={2.4} fill="#fff" style={{ filter: 'drop-shadow(0 0 3px rgba(255,255,255,.9))' }}>
                <animateMotion dur={`${3 + i * 0.35}s`} repeatCount="indefinite" begin={`-${(i * 0.7).toFixed(1)}s`} path={center} />
              </circle>
            )}
            <rect x={x1 + 8} y={ty} width={20} height={16} rx={6} fill="var(--f-line-strong)" />
            <rect x={x1 + 34} y={ty + 4} width={58 - i * 6} height={8} rx={4} fill="var(--f-line)" />
          </g>
        )
      })}
      <rect x={x0 - 12} y={66} width={10} height={93} rx={5} fill="var(--f-accent-1)" />
    </svg>
  )
}
