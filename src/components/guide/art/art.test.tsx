import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import programs from '@/data/guide/programs.json'
import { Gallery } from './Gallery'
import { MARKS } from './emblems/marks.generated'
import { MARK_SLUGS, ProgrammeMark, markSpec } from './emblems/ProgrammeMark'
import { ProgrammeMarkSheet } from './emblems/ProgrammeMarkSheet'
import { DuskSky } from './sky/DuskSky'
import { Marker, PathArc, PathFan, arcPath } from './flight/FlightArt'
import { Barcode, MicroFrame, Microtext, PerfLine, barcodeBars } from './pass/PassOrnaments'
import { FlipBoard, FlipTile } from './board/FlipTile'
import { Icon, IconTransfer, ICON_NAMES } from './icons/Icon'
import { RingCap, RingTicks, SparkDivider, TickRule, TileCorners, polar } from './ornaments/ChartOrnaments'
import { CardBack, CardDeck, CardSheen, cardBackSrc } from './cards/CardExtras'
import { DuskPhoto, duskPhotos } from './photos/DuskPhoto'
import { Skeleton, Spot, SPOT_NAMES } from './spots/Spots'
import { WalletMaterialSwitch, WalletSurface, WalletSwatch } from './wallet/WalletSurface'
import { walletLayout, WALLET_MAX_CARDS } from './wallet/geometry'
import { sceneParts, walletMaterials, WALLET_MATERIAL_IDS } from './wallet/materials'

beforeAll(() => {
  // jsdom lacks these browser APIs; the art falls back gracefully without them.
  globalThis.IntersectionObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
    takeRecords() {
      return []
    }
  } as unknown as typeof IntersectionObserver
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext
})

describe('programme emblems', () => {
  it('has an original emblem for every programme in the data', () => {
    for (const p of programs as { slug: string }[]) expect(MARKS[p.slug], p.slug).toBeDefined()
    expect(MARK_SLUGS.length).toBe((programs as unknown[]).length)
  })
  it('falls back by kind for unknown slugs', () => {
    expect(markSpec('nope', 'hotel').fallback).toBe(true)
    expect(markSpec('nope', 'hotel').kind).toBe('hotel')
  })
  it('is decorative by default and labelled on request, with unique clip ids', () => {
    const { container } = render(
      <>
        <ProgrammeMark slug="flying-blue" />
        <ProgrammeMark slug="flying-blue" size={64} label />
      </>,
    )
    const svgs = container.querySelectorAll('svg')
    expect(svgs[0].getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('img', { name: 'Air France-KLM Flying Blue' })).toBeInTheDocument()
    expect(container.innerHTML).not.toContain('__ID__')
    const ids = [...container.querySelectorAll('clipPath')].map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('renders the contact sheet', () => {
    const { container } = render(<ProgrammeMarkSheet tone="night" sizes={[20, 64]} />)
    expect(container.querySelectorAll('figure').length).toBe(MARK_SLUGS.length + 3)
  })
})

describe('wallet geometry', () => {
  it('places every card inside the scene, under a lip, without overlaps in a row', () => {
    for (const bp of ['wide', 'narrow'] as const) {
      for (let n = 0; n <= WALLET_MAX_CARDS; n++) {
        const l = walletLayout(n, bp)
        expect(l.slots.length).toBe(n)
        for (const s of l.slots) {
          expect(s.x).toBeGreaterThanOrEqual(0)
          expect(s.x + s.w).toBeLessThanOrEqual(100)
          expect(s.y).toBeGreaterThan(0)
          const lip = l.rows[s.row].lip
          // The lip covers the card's bottom edge.
          expect(lip.y + lip.h).toBeGreaterThanOrEqual(s.y + s.h - 0.01)
          expect(lip.y).toBeLessThan(s.y + s.h)
        }
        for (const row of l.rows) {
          const xs = row.slots.map((i) => l.slots[i]).sort((a, b) => a.x - b.x)
          for (let i = 1; i < xs.length; i++) expect(xs[i].x).toBeGreaterThanOrEqual(xs[i - 1].x + xs[i - 1].w)
        }
      }
    }
  })
  it('keeps at most 4 per row wide and 2 narrow, and the same card size whatever the count', () => {
    for (let n = 1; n <= 8; n++) {
      expect(Math.max(...walletLayout(n, 'wide').rows.map((r) => r.slots.length))).toBeLessThanOrEqual(4)
      expect(Math.max(...walletLayout(n, 'narrow').rows.map((r) => r.slots.length))).toBeLessThanOrEqual(2)
    }
    expect(walletLayout(1, 'wide').slots[0].w).toBe(walletLayout(8, 'wide').slots[0].w)
  })
  it('draws a lip per row for every material, and ghost slots when empty', () => {
    for (const id of WALLET_MATERIAL_IDS) {
      const parts = sceneParts(id, 5)
      expect(parts.filter((p) => p.part === 'lip').length).toBeGreaterThanOrEqual(2)
      expect(sceneParts(id, 0).some((p) => p.part === 'ghost')).toBe(true)
      expect(walletMaterials[id].poster).toMatch(/^\/art\/wallet\/poster-/)
    }
  })
  it('renders slots through children, names as tabs, and a switcher', () => {
    const { container } = render(
      <>
        <WalletSurface material="marble-stand" count={3} names={['A', 'B', 'C']}>
          {(s) => <span data-testid="card">{s.index}</span>}
        </WalletSurface>
        <WalletMaterialSwitch value="tan-leather" onChange={() => {}} />
        <WalletSwatch material="walnut-tray" />
      </>,
    )
    expect(screen.getAllByTestId('card')).toHaveLength(3)
    expect(container.querySelectorAll('.pma-wtab')).toHaveLength(3)
    expect(screen.getAllByRole('radio')).toHaveLength(5)
    expect(screen.getByRole('group', { name: 'Wallet' })).toBeInTheDocument()
  })
})

describe('the other pieces', () => {
  it('bows arcs upward and draws flights', () => {
    const d = arcPath({ x: 0, y: 100 }, { x: 200, y: 100 })
    const c1y = Number(d.split('C')[1].split(' ')[1])
    expect(c1y).toBeLessThan(100)
    render(
      <>
        <PathArc width={300} height={120} from={{ x: 10, y: 100 }} to={{ x: 290, y: 100 }} />
        <PathFan width={300} height={120} from={{ x: 150, y: 110 }} to={[{ key: 'a', x: 20, y: 20 }, { key: 'b', x: 280, y: 20 }]} />
        <Marker kind="spark" />
      </>,
    )
  })
  it('makes the same decorative barcode from the same string', () => {
    expect(barcodeBars('atlas')).toEqual(barcodeBars('atlas'))
    expect(barcodeBars('atlas')).not.toEqual(barcodeBars('magnus'))
    const { container } = render(
      <div>
        <Barcode value="x" vertical />
        <Microtext />
        <MicroFrame />
        <PerfLine />
      </div>,
    )
    expect(container.querySelector('.pma-barcode')?.getAttribute('aria-hidden')).toBe('true')
  })
  it('reads a flip board as one value', () => {
    render(
      <>
        <FlipBoard text="1,00,000" label="1,00,000 points" />
        <FlipTile value="7" freeze={0.5} from="6" />
      </>,
    )
    expect(screen.getByRole('img', { name: '1,00,000 points' })).toBeInTheDocument()
  })
  it('has 30 to 40 icons that all render', () => {
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(30)
    expect(ICON_NAMES.length).toBeLessThanOrEqual(40)
    const { container } = render(
      <>
        {ICON_NAMES.map((n) => (
          <Icon key={n} name={n} />
        ))}
        <IconTransfer label="Transfer" />
      </>,
    )
    expect(container.querySelectorAll('svg')).toHaveLength(ICON_NAMES.length + 1)
    expect(screen.getByRole('img', { name: 'Transfer' })).toBeInTheDocument()
  })
  it('renders chart ornaments, cards, photos, spots and the sky', () => {
    expect(polar(0, 0, 10, 90).x).toBeCloseTo(10)
    expect(cardBackSrc('hdfc-infinia')).toBe('/art/card-backs/hdfc-infinia.svg')
    expect(cardBackSrc('unknown-card')).toBe('/art/card-backs/_generic.svg')
    expect(Object.keys(duskPhotos.photos)).toHaveLength(11)
    render(
      <>
        <svg>
          <RingCap cx={10} cy={10} r={8} angle={90} thickness={4} />
          <RingTicks cx={10} cy={10} r={9} />
        </svg>
        <TickRule width={100} />
        <SparkDivider />
        <TileCorners />
        <CardBack slug="axis-atlas" />
        <CardSheen finish="metal" />
        <CardDeck slugs={['axis-atlas', 'hdfc-infinia']} label="Two cards" />
        <DuskPhoto name="gate-at-dusk" variant="auto" alt="" />
        {SPOT_NAMES.map((n) => (
          <Spot key={n} name={n} />
        ))}
        <Skeleton />
        <DuskSky variant="panel" still />
      </>,
    )
    expect(screen.getByRole('img', { name: 'Two cards' })).toBeInTheDocument()
  })
})

describe('Gallery', () => {
  it('renders every section', () => {
    render(<Gallery />)
    for (const name of ['WalletSurface', 'ProgrammeMark', 'DuskSky', 'Icon', 'Posters']) {
      expect(screen.getByRole('heading', { name })).toBeInTheDocument()
    }
  })
})
