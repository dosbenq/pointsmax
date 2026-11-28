// ============================================================
// Layout for the "where your points can go" diagram.
//
// Each ribbon is one option (a balance goes to ONE airline at a time; the
// page says so). A source's ribbons fan out from its node as a stack of
// slices ordered by airline, so they barely cross; each ribbon arrives with
// a width proportional to the miles that transfer would deliver. An airline's
// node is the stack of its incoming ribbons, so its height grows with
// miles_available.
// ============================================================

import type { TransferOption } from '../_kit/types'

export type FlowSource = { id: string; label: string; color: string; amount: number }
export type FlowTarget = { id: string; label: string; color: string; miles: number }
export type FlowLinkInput = { source: string; target: string; miles: number; bonusPct: number | null; held: boolean }
export type FlowGraph = { sources: FlowSource[]; targets: FlowTarget[]; links: FlowLinkInput[] }

export type NodeBox = { id: string; label: string; color: string; value: number; x: number; y: number; width: number; height: number }

export type LinkShape = FlowLinkInput & {
  id: string
  /** Band at the source (its full node band, inset) and at the target (its slice of the stack). */
  sy0: number
  sy1: number
  ty0: number
  ty1: number
  x0: number
  x1: number
  /** Filled ribbon outline. */
  path: string
  /** Centre line, for particles travelling along the ribbon. */
  centerline: string
}

export type FlowLayout = { width: number; height: number; sources: NodeBox[]; targets: NodeBox[]; links: LinkShape[] }

export type WalletSource = { program_id: string; amount: number; name: string; color: string; unit?: 'pts' | 'mi' }

/**
 * Sources = wallet programs that reach at least one airline (wallet order);
 * targets = airlines in the API's order; one link per transfer path, plus one
 * for miles already held in that airline.
 */
export function buildFlowGraph(options: TransferOption[], wallet: WalletSource[]): FlowGraph {
  const walletById = new Map(wallet.map((w) => [w.program_id, w]))
  const sourceIds: string[] = []
  const links: FlowLinkInput[] = []

  for (const option of options) {
    if (option.miles_held > 0) {
      if (!sourceIds.includes(option.program_id)) sourceIds.push(option.program_id)
      links.push({ source: option.program_id, target: option.program_id, miles: option.miles_held, bonusPct: null, held: true })
    }
    for (const path of option.paths) {
      if (!sourceIds.includes(path.from_program_id)) sourceIds.push(path.from_program_id)
      links.push({ source: path.from_program_id, target: option.program_id, miles: path.miles, bonusPct: path.bonus_pct, held: false })
    }
  }

  const fallbackName = new Map<string, string>()
  for (const option of options) for (const p of option.paths) fallbackName.set(p.from_program_id, p.from_program_name)
  for (const option of options) fallbackName.set(option.program_id, option.program_name)

  const order = new Map(wallet.map((w, i) => [w.program_id, i]))
  const sources: FlowSource[] = sourceIds
    .map((id) => {
      const w = walletById.get(id)
      return { id, label: w?.name ?? fallbackName.get(id) ?? id, color: w?.color ?? '#6b7280', amount: w?.amount ?? 0 }
    })
    .sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99))

  const targets: FlowTarget[] = options.map((o) => ({
    id: o.program_id,
    label: o.program_name,
    color: o.color_hex && /^#[0-9a-f]{6}$/i.test(o.color_hex) ? o.color_hex : '#6b7280',
    miles: o.miles_available,
  }))
  return { sources, targets, links }
}

export type LayoutOptions = {
  width: number
  /** Minimum height for each airline row (keeps labels readable). */
  rowMin?: number
  /** Extra height shared between airlines in proportion to miles. */
  spread?: number
  gap?: number
  nodeWidth?: number
  /** Horizontal room reserved for labels on each side. */
  labelLeft?: number
  labelRight?: number
  sourceMinHeight?: number
}

export function layoutFlow(graph: FlowGraph, opts: LayoutOptions): FlowLayout {
  const { width, rowMin = 26, spread, gap = 6, nodeWidth = 10, labelLeft = 120, labelRight = 150, sourceMinHeight = 40 } = opts
  const x0 = labelLeft
  const x1 = Math.max(x0 + 60, width - labelRight)

  // Airlines: stacked; each at least rowMin tall plus a share of `spread` proportional to miles.
  const nT = graph.targets.length
  const totalMiles = graph.targets.reduce((s, t) => s + Math.max(0, t.miles), 0) || 1
  const extraForTargets = spread ?? Math.max(60, nT * rowMin * 0.9)
  const targets: NodeBox[] = []
  let y = 0
  for (const t of graph.targets) {
    const h = rowMin + (extraForTargets * Math.max(0, t.miles)) / totalMiles
    targets.push({ id: t.id, label: t.label, color: t.color, value: t.miles, x: x1, y, width: nodeWidth, height: h })
    y += h + gap
  }
  const targetsHeight = Math.max(0, y - gap)

  // Sources: share the column, proportional to balance (with a minimum), centred.
  const nS = graph.sources.length
  const sourceGap = gap * 3
  const minSources = nS * sourceMinHeight + Math.max(0, nS - 1) * sourceGap
  // Room for balances to show as different heights even with few airlines.
  const sourceSpread = nS * 28
  const height = Math.max(targetsHeight, minSources + sourceSpread)
  const totalPoints = graph.sources.reduce((s, src) => s + Math.max(0, src.amount), 0) || 1
  const sourceColumn = Math.min(height, Math.max(minSources + sourceSpread, height * 0.8))
  const extra = Math.max(0, sourceColumn - minSources)
  const sources: NodeBox[] = []
  let sy = (height - sourceColumn) / 2
  for (const s of graph.sources) {
    const h = sourceMinHeight + (nS > 0 ? (extra * Math.max(0, s.amount)) / totalPoints : 0)
    sources.push({ id: s.id, label: s.label, color: s.color, value: s.amount, x: x0 - nodeWidth, y: sy, width: nodeWidth, height: h })
    sy += h + sourceGap
  }
  // If the targets column is shorter, centre it against the sources.
  if (targetsHeight < height) {
    const shift = (height - targetsHeight) / 2
    for (const t of targets) t.y += shift
  }

  const sourceById = new Map(sources.map((b) => [b.id, b]))
  const targetById = new Map(targets.map((b) => [b.id, b]))
  const valid = graph.links
    .map((link, index) => ({ link, index, s: sourceById.get(link.source), t: targetById.get(link.target) }))
    .filter((x): x is { link: FlowLinkInput; index: number; s: NodeBox; t: NodeBox } => Boolean(x.s && x.t))
  const centre = (b: NodeBox) => b.y + b.height / 2

  // Slices at the source: ordered by the airline's position, sized by miles.
  const sourceSlice = new Map<number, [number, number]>()
  for (const s of sources) {
    const out = valid.filter((x) => x.s.id === s.id).sort((a, b) => centre(a.t) - centre(b.t))
    const total = out.reduce((sum, x) => sum + Math.max(0, x.link.miles), 0) || 1
    let cursorY = s.y
    for (const x of out) {
      const h = (s.height * Math.max(0, x.link.miles)) / total
      sourceSlice.set(x.index, [cursorY, cursorY + h])
      cursorY += h
    }
  }

  // Slices at the airline: ordered by the source's position, filling the node.
  const targetSlice = new Map<number, [number, number]>()
  for (const t of targets) {
    const incoming = valid.filter((x) => x.t.id === t.id).sort((a, b) => centre(a.s) - centre(b.s))
    let cursorY = t.y
    for (const x of incoming) {
      const share = t.value > 0 ? Math.max(0, x.link.miles) / t.value : 0
      const h = t.height * share
      targetSlice.set(x.index, [cursorY, cursorY + h])
      cursorY += h
    }
  }

  const links: LinkShape[] = valid.map(({ link, index }) => {
    const [sy0, sy1] = sourceSlice.get(index) ?? [0, 0]
    const [ty0, ty1] = targetSlice.get(index) ?? [0, 0]
    return {
      ...link,
      id: `${link.source}>${link.target}#${index}`,
      sy0, sy1, ty0, ty1,
      x0, x1,
      path: ribbonPath(x0, sy0, sy1, x1, ty0, ty1),
      centerline: curve(x0, (sy0 + sy1) / 2, x1, (ty0 + ty1) / 2),
    }
  })

  return { width, height, sources, targets, links }
}

function r(n: number): number {
  return Math.round(n * 10) / 10
}

/** Smooth horizontal S-curve from (xa, ya) to (xb, yb). */
export function curve(xa: number, ya: number, xb: number, yb: number): string {
  const mx = (xa + xb) / 2
  return `M${r(xa)},${r(ya)} C${r(mx)},${r(ya)} ${r(mx)},${r(yb)} ${r(xb)},${r(yb)}`
}

/** Closed band between two S-curves. */
export function ribbonPath(xa: number, ya0: number, ya1: number, xb: number, yb0: number, yb1: number): string {
  const mx = (xa + xb) / 2
  return [
    `M${r(xa)},${r(ya0)}`,
    `C${r(mx)},${r(ya0)} ${r(mx)},${r(yb0)} ${r(xb)},${r(yb0)}`,
    `L${r(xb)},${r(yb1)}`,
    `C${r(mx)},${r(yb1)} ${r(mx)},${r(ya1)} ${r(xa)},${r(ya1)}`,
    'Z',
  ].join(' ')
}
