import { describe, expect, it } from 'vitest'
import type { TransferOption } from '../_kit/types'
import { buildFlowGraph, layoutFlow, ribbonPath } from './flow-layout'
import { compactNumber, formatNumber, inkOn, ratioLabel, transferTimeLabel } from './format'

const CHASE = 'chase'
const AMEX = 'amex'

function option(id: string, name: string, paths: Array<{ from: string; miles: number; bonus?: number }>, held = 0): TransferOption {
  return {
    program_id: id,
    program_slug: id,
    program_name: name,
    color_hex: '#123456',
    miles_held: held,
    paths: paths.map((p) => ({
      from_program_id: p.from,
      from_program_name: p.from.toUpperCase(),
      points: 0,
      ratio_from: 1,
      ratio_to: 1,
      transfer_time_max_hrs: null,
      is_instant: true,
      bonus_pct: p.bonus ?? null,
      bonus_ends: null,
      miles: p.miles,
    })),
    miles_available: held + paths.reduce((s, p) => s + p.miles, 0),
    airline_search: null,
  }
}

const wallet = [
  { program_id: CHASE, amount: 120_000, name: 'Chase', color: '#1A56C4' },
  { program_id: AMEX, amount: 80_000, name: 'Amex', color: '#007BC1' },
  { program_id: 'united', amount: 10_000, name: 'United', color: '#0033A0' },
]

const options = [
  option('ba', 'British Airways', [{ from: CHASE, miles: 120_000 }, { from: AMEX, miles: 80_000, bonus: 30 }]),
  option('united', 'United', [{ from: CHASE, miles: 120_000 }], 10_000),
  option('delta', 'Delta', [{ from: AMEX, miles: 80_000 }]),
]

describe('buildFlowGraph', () => {
  it('has one link per path plus one for miles already held, sources in wallet order', () => {
    const graph = buildFlowGraph(options, wallet)
    expect(graph.sources.map((s) => s.id)).toEqual([CHASE, AMEX, 'united'])
    expect(graph.targets.map((t) => t.id)).toEqual(['ba', 'united', 'delta'])
    expect(graph.links).toHaveLength(5)
    expect(graph.links.find((l) => l.held)).toMatchObject({ source: 'united', target: 'united', miles: 10_000 })
    expect(graph.links.find((l) => l.bonusPct === 30)).toMatchObject({ source: AMEX, target: 'ba' })
  })

  it('leaves out wallet programs that reach no airline', () => {
    const graph = buildFlowGraph([options[2]], wallet)
    expect(graph.sources.map((s) => s.id)).toEqual([AMEX])
  })
})

describe('layoutFlow', () => {
  const layout = layoutFlow(buildFlowGraph(options, wallet), { width: 800 })

  it('fills each airline node exactly with its incoming ribbons, in proportion to miles', () => {
    for (const target of layout.targets) {
      const incoming = layout.links.filter((l) => l.target === target.id)
      const covered = incoming.reduce((s, l) => s + (l.ty1 - l.ty0), 0)
      expect(covered).toBeCloseTo(target.height, 5)
      for (const link of incoming) {
        expect((link.ty1 - link.ty0) / target.height).toBeCloseTo(link.miles / target.value, 5)
      }
    }
  })

  it('makes airlines with more miles taller and keeps rows in API order without overlap', () => {
    const [ba, united, delta] = layout.targets
    expect(ba.height).toBeGreaterThan(united.height)
    expect(united.height).toBeGreaterThan(delta.height)
    expect(united.y).toBeGreaterThanOrEqual(ba.y + ba.height)
    expect(delta.y).toBeGreaterThanOrEqual(united.y + united.height)
  })

  it('fans each source out as slices that fill its node, ordered by airline', () => {
    for (const source of layout.sources) {
      const out = layout.links.filter((l) => l.source === source.id).sort((a, b) => a.sy0 - b.sy0)
      const covered = out.reduce((s, l) => s + (l.sy1 - l.sy0), 0)
      expect(covered).toBeCloseTo(source.height, 5)
      expect(out[0].sy0).toBeCloseTo(source.y, 5)
      const targetY = out.map((l) => layout.targets.find((t) => t.id === l.target)!.y)
      expect([...targetY].sort((a, b) => a - b)).toEqual(targetY)
    }
  })

  it('sizes sources by balance', () => {
    const [chase, amex, united] = layout.sources
    expect(chase.height).toBeGreaterThan(amex.height)
    expect(amex.height).toBeGreaterThan(united.height)
  })

  it('handles an empty result', () => {
    const empty = layoutFlow({ sources: [], targets: [], links: [] }, { width: 400 })
    expect(empty.links).toEqual([])
    expect(empty.targets).toEqual([])
  })
})

describe('ribbonPath', () => {
  it('draws a closed band', () => {
    const d = ribbonPath(0, 0, 10, 100, 40, 45)
    expect(d.startsWith('M0,0')).toBe(true)
    expect(d.endsWith('Z')).toBe(true)
  })
})

describe('format helpers', () => {
  it('formats numbers for the region', () => {
    expect(formatNumber(1_200_000, 'us')).toBe('1,200,000')
    expect(formatNumber(1_200_000, 'in')).toBe('12,00,000')
    expect(compactNumber(120_000, 'us')).toBe('120K')
  })

  it('reduces ratios and describes transfer times', () => {
    expect(ratioLabel({ ratio_from: 250, ratio_to: 200 })).toBe('5:4')
    expect(transferTimeLabel({ is_instant: true, transfer_time_max_hrs: null })).toBe('Instant')
    expect(transferTimeLabel({ is_instant: false, transfer_time_max_hrs: 72 })).toBe('Up to 3 days')
  })

  it('picks readable ink on light and dark program colours', () => {
    expect(inkOn('#FFD200')).toBe('#0b0b10')
    expect(inkOn('#0033A0')).toBe('#ffffff')
  })
})
