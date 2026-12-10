'use client'

import { useState, type CSSProperties, type ReactNode } from 'react'
import { ProgrammeMark } from './emblems/ProgrammeMark'
import { ProgrammeMarkSheet } from './emblems/ProgrammeMarkSheet'
import { DuskSky } from './sky/DuskSky'
import { Marker, PathArc, PathFan } from './flight/FlightArt'
import { Barcode, MicroFrame, Microtext, PerfLine } from './pass/PassOrnaments'
import { FlipBoard, FlipTile } from './board/FlipTile'
import { Icon, ICON_NAMES } from './icons/Icon'
import { RingCap, RingTicks, SparkDivider, TickRule, TileCorners } from './ornaments/ChartOrnaments'
import { CardBack, CardDeck, CardSheen, cardFrontSrc } from './cards/CardExtras'
import { DuskPhoto, duskPhotos, type DuskPhotoName } from './photos/DuskPhoto'
import { Skeleton, Spot, SPOT_NAMES } from './spots/Spots'
import { WalletMaterialSwitch, WalletSurface, WalletSwatch } from './wallet/WalletSurface'
import { walletMaterials, WALLET_MATERIAL_IDS, type WalletMaterialId } from './wallet/materials'
import './gallery.css'

/** Real cards from our own illustrations, used as the example set across the gallery. */
export const EXAMPLE_CARDS = ['hdfc-infinia', 'axis-atlas', 'amex-india-platinum-charge', 'icici-emeralde-private-metal', 'sbi-card-miles-elite', 'kotak-solitaire', 'axis-magnus', 'hdfc-regalia-gold']
const EXAMPLE_NAMES = ['Infinia', 'Atlas', 'Platinum Charge', 'Emeralde Private Metal', 'Miles Elite', 'Solitaire', 'Magnus', 'Regalia Gold']

function CardImage({ slug }: { slug: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={cardFrontSrc(slug)} alt="" draggable={false} style={{ display: 'block', width: '100%', height: '100%', borderRadius: '4.2% / 6.67%' }} />
}

function Section({ id, title, lead, code, tone = 'paper', children }: { id: string; title: string; lead: string; code: string; tone?: 'paper' | 'night'; children: ReactNode }) {
  return (
    <section id={`art-${id}`} className="pma-gal__section" data-tone={tone} aria-labelledby={`art-${id}-h`}>
      <header className="pma-gal__head">
        <h2 id={`art-${id}-h`}>{title}</h2>
        <p>{lead}</p>
        <pre>
          <code>{code}</code>
        </pre>
      </header>
      {children}
    </section>
  )
}

function Replay({ children }: { children: (key: number) => ReactNode }) {
  const [k, setK] = useState(0)
  return (
    <div className="pma-gal__replay">
      {children(k)}
      <button type="button" onClick={() => setK((v) => v + 1)}>
        Replay
      </button>
    </div>
  )
}

function WalletDemo() {
  const [m, setM] = useState<WalletMaterialId>('tan-leather')
  const [n, setN] = useState(4)
  return (
    <div className="pma-gal__stack">
      <div className="pma-gal__row">
        <WalletMaterialSwitch value={m} onChange={setM} />
        <label className="pma-gal__label">
          Cards{' '}
          <input type="range" min={0} max={8} value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="Number of cards" />
          <output>{n}</output>
        </label>
      </div>
      <WalletSurface material={m} count={n} names={EXAMPLE_NAMES} label="Example wallet">
        {(s) => (
          <button type="button" className="pma-gal__cardbtn" aria-label={EXAMPLE_NAMES[s.index]}>
            <CardImage slug={EXAMPLE_CARDS[s.index]} />
          </button>
        )}
      </WalletSurface>
      <p className="pma-gal__note">
        {walletMaterials[m].name}: {walletMaterials[m].description} Hover or tab to a card for its name tab.
      </p>
    </div>
  )
}

function Donut() {
  const c = 2 * Math.PI * 36
  const segs = [
    { v: 0.46, col: '#A13F1D' },
    { v: 0.3, col: '#E9B872' },
    { v: 0.24, col: '#3B2238' },
  ]
  let acc = 0
  return (
    <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden>
      <RingTicks cx={60} cy={60} r={47} />
      <circle cx="60" cy="60" r="36" fill="none" stroke="rgb(30 26 22 / .08)" strokeWidth="12" />
      {segs.map((s, i) => {
        const dash = s.v * c - 3
        const el = <circle key={i} cx="60" cy="60" r="36" fill="none" stroke={s.col} strokeWidth="12" strokeDasharray={`${dash} ${c}`} strokeDashoffset={-acc * c} transform="rotate(-90 60 60)" />
        acc += s.v
        return el
      })}
      <RingCap cx={60} cy={60} r={36} angle={0.46 * 360 - 2} thickness={12} color="#A13F1D" />
    </svg>
  )
}

const POSTER = { width: 1200, height: 630 } as const

/**
 * Every art piece with its name and a usage snippet. Mount it on a kit page; it creates no route.
 * Posters for Open Graph are drawn at true size in the last section (data-poster), so
 * scripts/art/posters.mjs can capture them from any page that renders the gallery.
 */
export function Gallery() {
  const [flipValue, setFlipValue] = useState(100000)
  const [sheen, setSheen] = useState({ x: 30, y: 20 })
  const [flipped, setFlipped] = useState(false)
  const fmt = (v: number) => v.toLocaleString('en-IN')

  return (
    <div className="pma-gal">
      <nav className="pma-gal__toc" aria-label="Art sections">
        {['wallet', 'emblems', 'sky', 'flight', 'pass', 'board', 'icons', 'charts', 'cards', 'photos', 'spots', 'posters'].map((s) => (
          <a key={s} href={`#art-${s}`}>
            {s}
          </a>
        ))}
      </nav>

      <Section id="wallet" title="WalletSurface" lead="The wallet as a physical object, in five materials. Cards stand in rows tucked behind a lip; switching material cross-fades the scene and never moves a card." code={`<WalletSurface material="tan-leather" count={cards.length} names={names}>\n  {(slot) => <CardObject card={cards[slot.index]} />}\n</WalletSurface>\n<WalletMaterialSwitch value={m} onChange={setM} />`}>
        <WalletDemo />
        <div className="pma-gal__grid3">
          {WALLET_MATERIAL_IDS.map((id) => (
            <figure key={id}>
              <WalletSurface material={id} count={0} label={`${walletMaterials[id].name}, empty`} />
              <figcaption>
                <WalletSwatch material={id} size={16} /> {walletMaterials[id].name}, empty
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="emblems" title="ProgrammeMark" lead="Original emblems for all 36 programmes: a roundel with a tail fin for airlines, an arched tablet with a doorway for hotels. Bold drawing under 40px, enamel finish above." code={`<ProgrammeMark slug="singapore-krisflyer" size={32} tone="night" />\n<ProgrammeMark slug="marriott-bonvoy" size={64} label />`}>
        <div className="pma-gal__row">
          {[20, 32, 48, 64, 96].map((s) => (
            <ProgrammeMark key={s} slug="air-india-maharaja-club" size={s} />
          ))}
          {[20, 32, 48, 64, 96].map((s) => (
            <ProgrammeMark key={`h${s}`} slug="club-itc" size={s} />
          ))}
        </div>
        <ProgrammeMarkSheet tone="paper" />
        <ProgrammeMarkSheet tone="night" />
      </Section>

      <Section id="sky" tone="night" title="DuskSky" lead="The Night surface's living sky. CSS and SVG by default; enhance adds WebGL clouds when the device can afford it. Pauses off-screen; still under reduced motion." code={`<DuskSky variant="hero" enhance>\n  {heroContent}\n</DuskSky>\n<DuskSky variant="panel" intensity={0.7} />\n<DuskSky variant="band" style={{ height: 200 }} />`}>
        <DuskSky variant="hero" enhance style={{ height: 520, borderRadius: 16 }}>
          <div className="pma-gal__skycopy">
            <span>Points calculator</span>
            <strong>See what your points can become.</strong>
          </div>
        </DuskSky>
        <div className="pma-gal__grid2">
          <DuskSky variant="panel" style={{ height: 260, borderRadius: 16 }} />
          <DuskSky variant="band" style={{ height: 160, borderRadius: 16 }} />
        </div>
      </Section>

      <Section id="flight" tone="night" title="PathArc, PathFan, Marker" lead="Points travelling from a card to a programme: a dashed arc, nodes and a marker flying along it. Presentational: positions, sizes and timing come from props." code={`<PathArc width={520} height={200} from={{x:40,y:170}} to={{x:480,y:150}}>\n  {/* your card and emblem, absolutely positioned */}\n</PathArc>\n<PathFan from={hub} to={programmes} active={['flying-blue']} />`}>
        <Replay>
          {(k) => (
            <div className="pma-gal__grid2" key={k}>
              <div className="pma-gal__flightbox">
                <PathArc width={520} height={200} from={{ x: 60, y: 160 }} to={{ x: 460, y: 140 }} duration={2600}>
                  <div style={{ position: 'absolute', left: 14, top: 128, width: 72 }}>
                    <CardImage slug="axis-atlas" />
                  </div>
                  <ProgrammeMark slug="singapore-krisflyer" size={40} tone="night" style={{ position: 'absolute', left: 440, top: 120 }} />
                </PathArc>
              </div>
              <div className="pma-gal__flightbox">
                <PathFan
                  width={520}
                  height={220}
                  from={{ x: 260, y: 200 }}
                  to={[
                    { key: 'a', x: 50, y: 70 },
                    { key: 'b', x: 160, y: 30 },
                    { key: 'c', x: 360, y: 30 },
                    { key: 'd', x: 470, y: 70 },
                  ]}
                  active={['b', 'c']}
                >
                  {[
                    ['flying-blue', 50, 70],
                    ['air-india-maharaja-club', 160, 30],
                    ['marriott-bonvoy', 360, 30],
                    ['qatar-privilege-club', 470, 70],
                  ].map(([s, x, y]) => (
                    <ProgrammeMark key={s as string} slug={s as string} size={28} tone="night" style={{ position: 'absolute', left: (x as number) - 14, top: (y as number) - 34 }} />
                  ))}
                </PathFan>
              </div>
            </div>
          )}
        </Replay>
        <div className="pma-gal__row">
          <Marker kind="plane" size={24} />
          <Marker kind="dot" size={24} />
          <Marker kind="spark" size={24} />
          <span className="pma-gal__paperchip">
            <Marker kind="plane" size={24} tone="paper" />
            <Marker kind="dot" size={24} tone="paper" />
            <Marker kind="spark" size={24} tone="paper" />
          </span>
        </div>
      </Section>

      <Section id="pass" title="Boarding-pass ornaments" lead="Masks that cut real notches and corners on any background, a punched perforation, a stub edge, card-stock texture, microtext and a decorative barcode from any string." code={`<div className="pma-paper pma-notch pma-cut-round" style={{ position: 'relative', '--pma-stub': '70%' }}>\n  <PerfLine /> <MicroFrame /> … <Barcode value="ATLAS-KRISFLYER" vertical />\n</div>`}>
        <div className="pma-gal__passes">
          {(['paper', 'night'] as const).map((t) => (
            <div key={t} className="pma-gal__passbg" data-tone={t}>
              <div className="pma-paper pma-notch pma-cut-round pma-gal__pass" data-tone={t} style={{ '--pma-stub': '72%' } as CSSProperties}>
                <MicroFrame />
                <PerfLine />
                <div className="pma-gal__passmain">
                  <span className="pma-gal__eyebrow">Transfer</span>
                  <strong>1,00,000 → 50,000</strong>
                  <span>Atlas to KrisFlyer, 2 : 1</span>
                </div>
                <div className="pma-gal__passstub">
                  <Barcode value={`atlas-krisflyer-${t}`} width={70} height={26} vertical />
                </div>
              </div>
              <div className="pma-paper pma-notch--h pma-cut-scallop pma-gal__pass pma-gal__pass--v" data-tone={t} style={{ '--pma-stub': '68%', '--pma-r': '12px' } as CSSProperties}>
                <PerfLine horizontal />
                <div className="pma-gal__passmain">
                  <span className="pma-gal__eyebrow">Target</span>
                  <strong>60,000 miles</strong>
                </div>
                <div className="pma-gal__passfoot">
                  <Barcode value={`target-${t}`} width={150} height={22} />
                </div>
              </div>
              <div className="pma-paper pma-cut-chamfer pma-edge-tear pma-gal__pass pma-gal__pass--small" data-tone={t}>
                <Microtext />
                <strong>Chamfer + tear</strong>
              </div>
            </div>
          ))}
          <div className="pma-gal__passbg pma-gal__passbg--photo">
            <DuskPhoto name="gate-at-dusk" alt="" />
            <div className="pma-paper pma-notch pma-cut-round pma-gal__pass" style={{ '--pma-stub': '72%', position: 'absolute', inset: '24px auto auto 24px' } as CSSProperties}>
              <PerfLine />
              <div className="pma-gal__passmain">
                <span className="pma-gal__eyebrow">On a photo</span>
                <strong>Notches cut through</strong>
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section id="board" tone="night" title="FlipTile, FlipBoard" lead="Split-flap tiles: the old top half falls, the new bottom half lands. NumberRoll can skin its digits with FlipTile. Tabular Inter, lakh grouping, commas as narrow tiles." code={`<FlipBoard text={fmt(points)} label={\`\${fmt(points)} points\`} />\n<FlipTile value="7" freeze={0.35} from="6" />`}>
        <div className="pma-gal__row">
          <FlipBoard text={fmt(flipValue)} length={8} size={44} label={`${fmt(flipValue)} points`} />
          <button type="button" onClick={() => setFlipValue((v) => (v === 100000 ? 60000 : v === 60000 ? 1250000 : 100000))}>
            Change number
          </button>
        </div>
        <div className="pma-gal__row" aria-label="Frozen mid-flip">
          {[0.15, 0.35, 0.55, 0.8].map((f) => (
            <FlipTile key={f} value="7" from="6" freeze={f} size={64} />
          ))}
          <FlipBoard text="DEL SIN" size={32} label="DEL to SIN" />
          <FlipTile value="5" from="4" freeze={0.4} size={64} tone="paper" />
        </div>
      </Section>

      <Section id="icons" title="Icon" lead="38 line icons in one grammar: 24 grid, 1.5 stroke, round caps. Use <Icon name> or the named components (tree-shakeable)." code={`<Icon name="transfer" size={20} />\n<IconReported label="Reported" />`}>
        {(['paper', 'night'] as const).map((t) => (
          <div key={t} className="pma-gal__icons" data-tone={t}>
            {ICON_NAMES.map((n) => (
              <figure key={n}>
                <Icon name={n} size={24} />
                <figcaption>{n}</figcaption>
              </figure>
            ))}
          </div>
        ))}
        <div className="pma-gal__row">
          {[16, 20, 24, 32].map((s) => (
            <Icon key={s} name="airline" size={s} />
          ))}
        </div>
      </Section>

      <Section id="charts" title="Chart ornaments" lead="Quiet details for Donut, BarList and StatTile: a round end-cap and a tick bezel for rings, a fine ruler, a sparkline divider, viewfinder corners." code={`<RingCap cx={60} cy={60} r={36} angle={166} thickness={12} />\n<RingTicks cx={60} cy={60} r={47} />\n<TickRule width={240} />  <SparkDivider seed="wallet" />  <TileCorners />`}>
        <div className="pma-gal__row">
          <Donut />
          <div className="pma-gal__tile">
            <TileCorners />
            <span className="pma-gal__eyebrow">Programmes in reach</span>
            <strong>24 of 36</strong>
          </div>
          <div className="pma-gal__tile" data-tone="night">
            <TileCorners tone="night" />
            <span className="pma-gal__eyebrow">Tightest cap</span>
            <strong>30,000 a year</strong>
          </div>
          <div>
            <TickRule width={240} />
            <div style={{ height: 16 }} />
            <SparkDivider width={240} seed="wallet" />
          </div>
        </div>
      </Section>

      <Section id="cards" title="CardBack, CardSheen, CardDeck" lead="Backs for every card illustration (signature strip, abstract hologram, embossed chip, no marks), a specular overlay driven by two variables, flip helpers and a fanned deck." code={`<div className="pma-flipcard" data-flipped>\n  <div className="pma-flipcard__inner">\n    <div className="pma-flipcard__front">…<CardSheen finish="metal" /></div>\n    <div className="pma-flipcard__back"><CardBack slug="hdfc-infinia" /></div>\n  </div>\n</div>\n<CardDeck slugs={slugs} width={220} />`}>
        <div className="pma-gal__row">
          <button type="button" className="pma-flipcard pma-gal__flipcard" data-flipped={flipped ? '' : undefined} onClick={() => setFlipped((f) => !f)} aria-pressed={flipped} aria-label="Flip the card">
            <span className="pma-flipcard__inner">
              <span className="pma-flipcard__front" onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                setSheen({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
              }} style={{ '--pma-sheen-x': sheen.x, '--pma-sheen-y': sheen.y } as CSSProperties}>
                <CardImage slug="hdfc-infinia" />
                <CardSheen finish="metal" />
              </span>
              <span className="pma-flipcard__back">
                <CardBack slug="hdfc-infinia" />
              </span>
            </span>
          </button>
          <CardDeck slugs={EXAMPLE_CARDS.slice(0, 5)} width={200} />
        </div>
        <div className="pma-gal__backs">
          {EXAMPLE_CARDS.map((s) => (
            <CardBack key={s} slug={s} />
          ))}
        </div>
      </Section>

      <Section id="photos" title="DuskPhoto" lead="Eleven photographs graded towards dusk: 16:9, 21:9 and 9:16 crops, a Night and a Paper duotone, and a blurred placeholder inlined in the manifest." code={`<DuskPhoto name="gate-at-dusk" variant="auto" alt="" priority />`}>
        <div className="pma-gal__photos">
          {(Object.keys(duskPhotos.photos) as DuskPhotoName[]).map((n) => (
            <figure key={n}>
              <div className="pma-gal__photorow">
                <div style={{ aspectRatio: '16 / 9' }}>
                  <DuskPhoto name={n} alt="" />
                </div>
                <div style={{ aspectRatio: '9 / 16' }}>
                  <DuskPhoto name={n} variant="tall" alt="" />
                </div>
                <div style={{ aspectRatio: '16 / 9' }}>
                  <DuskPhoto name={n} variant="duo-night" alt="" />
                </div>
                <div style={{ aspectRatio: '16 / 9' }}>
                  <DuskPhoto name={n} variant="duo-paper" alt="" />
                </div>
              </div>
              <figcaption>
                {n}: {duskPhotos.photos[n].use}
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="spots" title="Spot, Skeleton" lead="Spot illustrations for empty and error states, and skeleton shimmer for both surfaces." code={`<Spot name="empty-wallet" tone="night" />\n<Skeleton tone="night" style={{ height: 14, width: '60%' }} />`}>
        {(['paper', 'night'] as const).map((t) => (
          <div key={t} className="pma-gal__spots" data-tone={t}>
            {SPOT_NAMES.map((n) => (
              <figure key={n}>
                <Spot name={n} tone={t} />
                <figcaption>{n}</figcaption>
              </figure>
            ))}
            <div className="pma-gal__skels">
              <Skeleton tone={t} style={{ height: 120, width: 190 }} radius={12} />
              <Skeleton tone={t} style={{ height: 14, width: 180 }} />
              <Skeleton tone={t} style={{ height: 14, width: 120 }} />
            </div>
          </div>
        ))}
      </Section>

      <Section id="posters" title="Posters" lead="True-size frames for Open Graph and static fallbacks. scripts/art/posters.mjs captures every [data-poster] element on a page that renders this gallery." code={`node scripts/art/posters.mjs http://localhost:3000/kit`}>
        <div className="pma-gal__posters">
          {WALLET_MATERIAL_IDS.map((id) => (
            <div key={id} data-poster={`wallet-${id}`} style={{ width: POSTER.width, height: POSTER.height }} className="pma-gal__poster">
              <WalletSurface material={id} count={4} instant frame={POSTER.width / POSTER.height} style={{ width: POSTER.width, borderRadius: 0 }}>
                {(s) => <CardImage slug={EXAMPLE_CARDS[s.index]} />}
              </WalletSurface>
            </div>
          ))}
          <div data-poster="dusk-og-1200x630" style={{ width: 1200, height: 630 }}>
            <DuskSky variant="hero" still parallax={false} style={{ width: 1200, height: 630 }} />
          </div>
          <div data-poster="dusk-hero-1440" style={{ width: 1440, height: 810 }}>
            <DuskSky variant="hero" still parallax={false} style={{ width: 1440, height: 810 }} />
          </div>
          <div data-poster="dusk-hero-390" style={{ width: 390, height: 844 }}>
            <DuskSky variant="hero" still parallax={false} style={{ width: 390, height: 844 }} />
          </div>
          <div data-poster="dusk-panel-1440" style={{ width: 1440, height: 600 }}>
            <DuskSky variant="panel" still parallax={false} style={{ width: 1440, height: 600 }} />
          </div>
        </div>
      </Section>
    </div>
  )
}
