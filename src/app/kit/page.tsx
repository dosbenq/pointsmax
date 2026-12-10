import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { GuideShell } from '@/components/guide/GuideShell'
import { BoardingPass, PassField } from '@/components/ui/BoardingPass'
import { CardObject } from '@/components/ui/CardObject'
import { BarList, Chip, Donut, StatTile } from '@/components/ui/charts'
import { LineupStrip, WinPill } from '@/components/ui/compare'
import { AnatomyPanel, ExplainedLinkRow, RankedPick, SectionHead, Stage, StatRow, TargetBlock, Wall } from '@/components/ui/editorial'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { Reveal } from '@/components/ui/Reveal'
import { StatusLegend, StatusMark, UnconfirmedNote } from '@/components/ui/StatusMark'
import { Container, Surface } from '@/components/ui/Surface'
import { ALLIANCE_ACCENTS, BANK_ACCENTS, accentGroup, bankAccent, programmeAccent } from '@/lib/guide/accents'
import { capPills, cardFaq, minimumPills, reachTarget, similarCards, timePill, transfer, walletInsights } from '@/lib/guide/calc'
import { minimumWords } from '@/components/programs/facts'
import { ArrivalText, arrivalText } from '@/components/ui/terms'
import { PassFold } from '@/components/ui/PassFold'
import { WalletButton } from '@/components/ui/WalletButton'
import { ChangeWhen, DaysChip } from '@/components/ui/ChangeDate'
import { formatNumber, ratioText } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS, EXAMPLE_WALLET } from '@/lib/guide/client-data'
import { WalletHolding } from '../wallet/WalletHolding'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { Gallery } from '@/components/guide/art/Gallery'
import { DeckDemo, InstrumentDemo, PickerDemo, SentenceDemo, SharedAllowanceDemo, StackDemo } from './demos'

export const dynamic = 'force-static'

export const metadata: Metadata = {
  title: 'Kit',
  robots: { index: false, follow: false },
}

const SECTIONS = [
  ['tokens', 'Tokens'], ['accents', 'Accents'], ['card-object', 'CardObject'], ['stage', 'Stage'], ['instrument', 'Instrument'], ['deck', 'CardDeck'],
  ['stack', 'CardStack'], ['picker', 'CardPicker and toast'], ['sentence', 'Sentence form'], ['pass', 'BoardingPass'], ['meter', 'CapMeter'],
  ['status', 'StatusMark'], ['patterns', 'Shared patterns'], ['charts', 'Charts and tiles'], ['editorial', 'Picks, anatomy, target, links, wall'], ['compare', 'Compare'], ['wallet', 'Wallet'], ['art', 'Art library'],
] as const

function Part({ id, title, note, children }: { id: string; title: string; note: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24 border-t border-rule py-14">
      <Container>
        <div className="grid gap-3 md:grid-cols-[16rem_1fr] md:gap-10">
          <div>
            <h2 id={`${id}-h`} className="font-display text-g-h3 text-fg">{title}</h2>
            <div className="mt-2 text-[0.8125rem] leading-relaxed text-fg-muted">{note}</div>
          </div>
          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </section>
  )
}

/** The same content on Paper and on Night. */
function Both({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`grid gap-4 lg:grid-cols-2 ${className ?? ''}`}>
      <div data-surface="paper" className="min-w-0 rounded-[var(--pm-r-md)] p-6 shadow-[inset_0_0_0_1px_rgb(var(--pm-rule))]">{children}</div>
      <div data-surface="night" data-dusk="" className="min-w-0 rounded-[var(--pm-r-md)] p-6">{children}</div>
    </div>
  )
}

/** A phone-width column, for primitives that adapt to their container. */
function Phone({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-[390px] max-w-full rounded-[28px] p-2 shadow-[0_0_0_8px_rgb(var(--pm-fg)/0.08)]">{children}</div>
}

const card = (s: string) => {
  const c = data.card(s)
  if (!c) throw new Error(`kit: unknown card ${s}`)
  return c
}

export default function KitPage() {
  const atlas = card('axis-atlas')
  const infinia = card('hdfc-infinia')
  const elite = card('sbi-card-miles-elite')
  const plat = card('amex-india-platinum-charge')
  const aeroplan = transfer(data, 'axis-atlas', 'air-canada-aeroplan', EXAMPLE_POINTS)
  const aeroRoute = data.route('axis-atlas', 'air-canada-aeroplan')
  const ins = walletInsights(data, EXAMPLE_WALLET.map((c) => ({ card: c })), { today: data.data.checkedOn })
  const similar = similarCards(data, 'axis-atlas').slice(0, 3)
  const faq = cardFaq(data, 'axis-atlas', EXAMPLE_POINTS)
  const eliteRoute = data.route('sbi-card-miles-elite', 'air-india-maharaja-club')
  const eliteMiles = transfer(data, 'sbi-card-miles-elite', 'air-india-maharaja-club', EXAMPLE_POINTS).miles
  const target = reachTarget(data, 'air-india-maharaja-club', 80_000)[0]
  const swatches = ['bg', 'bg-deep', 'raised', 'fg', 'fg-soft', 'fg-muted', 'rule', 'rule-strong', 'accent', 'accent-strong']

  return (
    <GuideShell sample={false} current="/kit" surface="night">
      <Surface tone="night" pad="tight">
        <Container>
          <p className="pm-eyebrow">Internal · not indexed</p>
          <h1 className="pm-display mt-4">The v2 kit</h1>
          <p className="mt-4 max-w-[44rem] text-g-lead text-fg-soft">Every shared primitive, in its states, on Paper and Night, with real cards and real rates. Copy from here; the contract is <code>docs/V2_FOUNDATION.md</code>.</p>
          <nav aria-label="Kit sections" className="mt-8 flex flex-wrap gap-2">
            {SECTIONS.map(([id, label]) => <Chip key={id} as="link" href={`#${id}`}>{label}</Chip>)}
          </nav>
        </Container>
      </Surface>

      <Part id="tokens" title="Tokens" note={<>Semantic colours follow the surface (<code>data-surface</code>). Three speeds: <code>--pm-dur-ui</code> 150ms, <code>--pm-dur-card</code> 350ms, <code>--pm-dur-object</code> 450ms; one easing <code>--pm-ease</code>; <code>--pm-spring</code> for objects.</>}>
        <Both>
          <div className="grid grid-cols-5 gap-2">
            {swatches.map((s) => (
              <div key={s} className="text-[0.6875rem] text-fg-muted">
                <div className="h-10 rounded-[var(--pm-r-sm)] shadow-[inset_0_0_0_1px_rgb(var(--pm-rule))]" style={{ background: `rgb(var(--pm-${s}))` }} />
                <span className="mt-1 block">{s}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-2">
            <p className="pm-label">Tracked label</p>
            <p className="pm-num text-num-xl">1,20,000</p>
            <p className="pm-num text-num-lg">60,000 <span className="font-text text-[0.9375rem] tracking-normal text-fg-soft">miles</span></p>
            <p className="font-display text-g-h2">Display heading</p>
            <p className="text-g-body text-fg-soft">Body text in Inter, with <a href="#tokens" className="underline decoration-accent underline-offset-4">a link</a>.</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-4">
            {['elev-1', 'elev-2', 'elev-3', 'elev-4'].map((e) => <div key={e} className="grid h-16 w-24 place-items-center rounded-[var(--pm-r-md)] bg-raised text-[0.75rem]" style={{ boxShadow: `var(--pm-${e})` }}>{e}</div>)}
          </div>
        </Both>
      </Part>

      <Part id="accents" title="Accents" note={<>One <code>--accent</code> per component (class <code>pm-accent</code>, style <code>accentStyle()</code>); tints are derived with <code>color-mix</code>: band, border, text, hover. Banks tint card items, alliances and hotels tint programme items.</>}>
        <Both>
          <div className="grid gap-2 sm:grid-cols-2">
            {[...Object.entries(BANK_ACCENTS).map(([k, v]) => [data.bank(k)?.name ?? k, v]), ...Object.entries(ALLIANCE_ACCENTS)].map(([label, rgb]) => (
              <div key={label} className="pm-accent flex items-center gap-3 rounded-[var(--pm-r-sm)] bg-acc-band px-3 py-2 text-[0.875rem] shadow-[inset_0_0_0_1px_var(--accent-border)]" style={{ '--accent': rgb } as React.CSSProperties}>
                <span className="h-4 w-4 rounded-full bg-acc-solid" />
                <span className="font-semibold text-acc-text">{label}</span>
              </div>
            ))}
          </div>
        </Both>
      </Part>

      <Part id="card-object" title="CardObject" note={<>A card as an object: tilt (pointer; touch while pressed), glare, cast and contact shadows, lift, flip, name tab, view-transition name. Sizes xs, sm, md, lg, hero, fill. Decorative unless <code>label</code> is set. Wrap in <code>.pm-co-host</code> to lift on hover and focus.</>}>
        <Both>
          <div className="flex flex-wrap items-end gap-6 pt-8">
            <CardObject card={infinia} size="xs" />
            <CardObject card={atlas} size="sm" />
            <CardObject card={plat} size="md" tab={plat.name} />
            <CardObject card={elite} size="md" lifted tab="Lifted, with its tab" />
            <CardObject card={atlas} size="md" flipped back={<span className="text-[6cqw]">The back: any content</span>} />
          </div>
          <div className="mt-8 flex justify-center"><CardObject card={infinia} size="lg" label={infinia.name} /></div>
        </Both>
      </Part>

      <Part id="stage" title="Stage" note="A fixed-height floor, objects bottom-aligned, tinted by the item's accent. The whole tile is one link; it lifts 6px and the object rises and tilts a degree.">
        <Both>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {[infinia, atlas, elite].map((c) => (
              <Stage key={c.slug} href={`/cards/${c.slug}`} accent={bankAccent(c.bank)} caption={<span className="text-[0.875rem] font-semibold">{c.name}</span>}>
                <div className="w-[86%]"><CardObject card={c} size="fill" tilt={false} /></div>
              </Stage>
            ))}
          </div>
        </Both>
      </Part>

      <Part id="instrument" title="The instrument, assembled" note={<>CardDeck, PointsInput, WhenSwitch, FlightPath, BoardingPass, NumberRoll, CapMeter and LiveRegion together, every figure from <code>transfer()</code>. Pick Axis Atlas and switch to 1 Jan 2027 to see the cut.</>}>
        <Surface tone="night" pad="none" className="rounded-[var(--pm-r-lg)] p-5 sm:p-8"><InstrumentDemo /></Surface>
      </Part>

      <Part id="deck" title="CardDeck" note="A fanned deck; a radio group (arrows move the choice, Home/End). The chosen card rises. Fixed height, so nothing shifts. See it working in the instrument above.">
        <div className="grid gap-6 lg:grid-cols-2">
          <Surface tone="night" pad="none" className="rounded-[var(--pm-r-lg)] p-6"><DeckDemo size="md" /></Surface>
          <Phone><p className="pm-label mb-3">At phone width</p><DeckDemo size="sm" /></Phone>
        </div>
      </Part>

      <Part id="stack" title="CardStack" note="Cards in wallet slots: tap to take one out, drag to reorder (press and hold on touch), Space then arrows from the keyboard, Escape to cancel. Moves are announced.">
        <StackDemo />
      </Part>

      <Part id="picker" title="CardPicker, Sheet, Toast" note="All 56 cards, grouped by bank, with search and bank chips; arrow keys move through the grid. The Sheet is a native dialog: a bottom sheet on phones. Wallet actions apply at once and confirm in a toast with Undo.">
        <PickerDemo />
      </Part>

      <Part id="sentence" title="Sentence form" note="A sentence as the form: native selects and a number field styled as words; the phone's own picker opens. Opens already answered.">
        <Both><SentenceDemo /></Both>
      </Part>

      <Part id="pass" title="BoardingPass" note="Main part and stub, real notches (masks), perforation; side by side from a 30rem container, stub below on a phone. Tones: paper, night, ember (the best result). muted for no-number results.">
        <div className="grid gap-6">
          <Both>
            <BoardingPass header={<><span className="pm-label">Axis Atlas → Aeroplan</span></>} stub={<PassField label="Miles that arrive"><span className="pm-num text-num-md">{formatNumber(aeroplan.miles)}</span></PassField>}>
              <p className="font-display text-g-h3">Up to {formatNumber(aeroplan.pointsUsed)} EDGE Miles a year</p>
              <p className="mt-2 text-[0.875rem] text-fg-soft">At {aeroRoute?.ratio ? ratioText(aeroRoute.ratio) : ''}, within the Group A cap.</p>
            </BoardingPass>
            <div className="mt-4"><BoardingPass tone="ember" header={<span className="pm-label">Best</span>} stub={<PassField label="Ratio"><span className="pm-num text-num-md">{aeroRoute?.ratio ? ratioText(aeroRoute.ratio) : ''}</span></PassField>}><p className="font-display text-g-h3">Ember tone</p></BoardingPass></div>
            <div className="mt-4"><BoardingPass muted><UnconfirmedNote /></BoardingPass></div>
          </Both>
          <Phone>
            <BoardingPass tone="night" stub={<PassField label="Miles that arrive"><span className="pm-num text-num-md">{formatNumber(aeroplan.miles)}</span></PassField>}>
              <p className="font-display text-[1.25rem]">At phone width, the stub drops below.</p>
            </BoardingPass>
          </Phone>
        </div>
      </Part>

      <Part id="meter" title="CapMeter" note="The whole bar is the allowance for its period; the current transfer is solid accent, others hatched and named; what did not fit is a dashed tail. Drag the sliders: KrisFlyer gets what Aeroplan leaves.">
        <Both><SharedAllowanceDemo /></Both>
      </Part>

      <Part id="status" title="StatusMark" note="Confirmed has no mark. Reported: a broken ring and the word. Unconfirmed: a struck ring, and no numbers anywhere. The legend is a tooltip on hover and focus and is in the accessible name.">
        <Both>
          <p className="flex flex-wrap items-center gap-4 text-[0.9375rem]">1 : 1 <StatusMark tier="reported" /> <StatusMark tier="unconfirmed" /> <StatusMark tier="reported" compact /> compact</p>
          <StatusLegend className="mt-6" />
          <UnconfirmedNote className="mt-6" />
        </Both>
      </Part>

      <Part id="patterns" title="Shared patterns" note={<>The one way each thing is done across the site. <code>SectionHead</code> (eyebrow, title on the shared scale <code>--pm-t-display|h2|h3</code>, lead, a link that says where it goes); buttons <code>pm-btn</code>, <code>pm-btn--ghost</code>, <code>pm-btn--sm</code>; <code>WalletButton</code> (md, sm, tile; the same toast with Undo, the header badge ticks, marked when held); <code>DaysChip</code> and <code>ChangeWhen</code> for an announced change; <code>ArrivalText</code> says a transfer time once; <code>PassFold</code> folds a pass&apos;s terms on a phone; <code>InWalletMark</code> marks a held card on a wall.</>}>
        <Both>
          <SectionHead eyebrow="Start from your card" title="Pick your card" lead="One header for every section: the eyebrow takes the surface accent." action={{ href: '/cards', label: `All ${formatNumber(data.cards.length)} cards` }} />
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button type="button" className="pm-btn">Start your own wallet</button>
            <button type="button" className="pm-btn pm-btn--ghost">See an example</button>
            <button type="button" className="pm-btn pm-btn--sm">Small</button>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <WalletButton card={atlas.slug} name={atlas.name} />
            <WalletButton card={infinia.slug} name={infinia.name} size="sm" />
            <WalletButton card={elite.slug} name={elite.name} size="tile" />
          </div>
          <div className="mt-6 grid gap-3">
            <ChangeWhen effective="2027-01-01" />
            <p className="text-[0.875rem] text-fg-soft">Chip alone: <DaysChip effective="2027-01-01" /> · arrival: <ArrivalText time={aeroRoute?.time} /></p>
          </div>
        </Both>
        <div className="mt-6">
          <Phone>
            <BoardingPass header={<span className="pm-label">Dense phone pass</span>} stub={<PassField label="Points needed"><span className="pm-num text-num-md">{formatNumber(target.pointsNeeded)}</span></PassField>}>
              <p className="font-display text-g-h3">{card(target.card).shortName}</p>
              <PassFold><p className="mt-2 text-[0.875rem] text-fg-soft">Cap, minimum and timing fold away under 30rem; above it they are always shown.</p></PassFold>
            </BoardingPass>
          </Phone>
        </div>
      </Part>

      <Part id="charts" title="Charts and tiles" note="Hand-built SVG donut (2px gaps, a title per segment, the legend in text), bars relative to the top item, tiles that are left out when they have nothing to say (the row closes up), chips with counts. Wrapped in Reveal: they draw in on first view only.">
        <Both>
          <Reveal>
            <Donut title="Airline programmes in reach" showPercent={false} centre={<span className="text-[1.5rem]">{ins.programmes.airlines}</span>} data={ins.alliances.map((a, i) => ({ label: a.alliance, value: a.reached, note: `of ${a.total}`, tone: (['accent', 'slate', 'sage', 'amber'] as const)[i] }))} />
            <BarList className="mt-6" title="Programmes per card" data={EXAMPLE_WALLET.map((s) => ({ label: card(s).name, value: new Set(data.routesForCard(s).filter((r) => r.tier !== 'unconfirmed').map((r) => r.programme)).size }))} />
            <div className="mt-6"><StatRow>
              <StatTile label="Programmes in reach" value={`${ins.programmes.reached} of ${ins.programmes.total}`} sub={`${ins.coverage.confirmed} of ${ins.coverage.routes} routes confirmed by the bank`} />
              {ins.signatureBank ? <StatTile label="Signature bank" value={ins.signatureBank.name} /> : null}
              <StatTile label="Tightest cap" value={ins.tightestCap ? formatNumber(ins.tightestCap.allowance.amount) : 'None'} sub={`${ins.coverage.cardsWithCap} of ${ins.coverage.cards} cards have a published cap`} media={<CardObject card={card(ins.tightestCap?.card ?? 'axis-atlas')} size="xs" tilt={false} />} />
            </StatRow></div>
            <div className="mt-6 flex flex-wrap gap-2">
              {ins.alliances.map((a) => <Chip key={a.alliance} count={a.reached} tone={a.reached ? 'plain' : 'muted'}>{a.alliance}{a.reached ? '' : ': none yet'}</Chip>)}
              <Chip as="button" pressed>Pressed chip</Chip>
            </div>
          </Reveal>
        </Both>
      </Part>

      <Part id="editorial" title="RankedPick, AnatomyPanel, TargetBlock, ExplainedLinkRow, Wall" note="For card, programme and guide pages. Pills come from calc/labels (tested thresholds), the anatomy sentence and FAQ from the engine.">
        <div className="grid gap-8">
          <TargetBlock title="Reach a target in Maharaja Club" titleId="kit-target" aside="What every pick below is chasing" media={<ProgrammeMark slug="air-india-maharaja-club" size={40} />} target={<>{formatNumber(target.target)} <span className="text-[1rem]">Maharaja Club points</span></>} note={`Every pick below is ranked by the points it takes. Fewest: ${formatNumber(target.pointsNeeded)} from ${card(target.card).shortName}.`} accent={programmeAccent({ kind: 'airline', alliance: 'Star Alliance' })} />
          {eliteRoute && eliteRoute.ratio ? (
            <RankedPick rank={1} job="The no-cap route" accent={bankAccent(elite.bank)} title={elite.name} subtitle="To Air India Maharaja Club" marker={<StatusMark tier={eliteRoute.tier} />}
              hero={<><NumberRoll value={eliteMiles} /> <span className="font-text text-[0.9375rem] text-fg-soft">points from {formatNumber(EXAMPLE_POINTS)}</span></>}
              verdict="No stated maximum, so a large balance moves in one go."
              specs={[['Rate', ratioText(eliteRoute.ratio)], ['Minimum', minimumWords(data, elite.slug, eliteRoute)], ['Arrives', arrivalText(eliteRoute.time)]]}
              media={<CardObject card={elite} size="sm" />} />
          ) : null}
          {aeroRoute ? (
            <AnatomyPanel title="Axis Atlas → Aeroplan, in plain words" sentence={`Fast and generous, but the Group A cap lets only ${formatNumber(aeroplan.pointsUsed)} EDGE Miles through a year.`}
              rows={[
                { label: 'Arrives', value: 0.9, pills: [timePill(aeroRoute.time)].filter((p) => p !== null), detail: aeroRoute.time },
                { label: 'Minimum', value: 0.85, pills: minimumPills(aeroRoute.min), detail: aeroRoute.min?.points ? `${formatNumber(aeroRoute.min.points)} EDGE Miles` : null },
                { label: 'Cap', value: 0.3, pills: capPills(data, aeroRoute, 'axis-atlas'), detail: '30,000 EDGE Miles a year' },
              ]} />
          ) : null}
          <ExplainedLinkRow title="Reaches the same programmes" links={similar.map((o) => ({ href: `/cards/${o.other}`, label: card(o.other).name, reason: `${o.grade}: ${o.shared.length} programmes in common${o.better.length ? `, better rate on ${o.better.length}` : ''}`, media: <CardObject card={card(o.other)} size="xs" tilt={false} /> }))} />
          <Wall groups={(['Star Alliance', 'oneworld', 'SkyTeam'] as const).map((al) => ({
            id: al.toLowerCase().replace(/\s/g, '-'), title: al, accent: ALLIANCE_ACCENTS[al],
            items: data.programmes.filter((p) => accentGroup(p) === al).map((p) => ({ href: `/programs/${p.slug}`, label: p.shortName, media: <ProgrammeMark slug={p.slug} kind={p.kind} size={44} /> })),
          }))} />
          <div className="rounded-[var(--pm-r-md)] bg-raised p-5 shadow-[inset_0_0_0_1px_rgb(var(--pm-rule))]">
            <p className="pm-label">Generated FAQ (also emitted as FAQPage data)</p>
            <dl className="mt-3 grid gap-3 text-[0.875rem]">{faq.map((f) => <div key={f.question}><dt className="font-semibold">{f.question}</dt><dd className="text-fg-soft">{f.answer}</dd></div>)}</dl>
          </div>
        </div>
      </Part>

      <Part id="compare" title="Compare" note="Each side keeps one colour (--pm-side-a/b/c) down the page; a win pill only where sides differ (winnerOf: a reported rate never wins over a confirmed one at the same value); the line-up strip stays in view.">
        <LineupStrip cards={[atlas, infinia, elite]} sides={['a', 'b', 'c']} label="Cards compared" active="axis-atlas" />
        <div className="mt-4 flex flex-wrap gap-3"><WinPill side="a">More miles</WinPill><WinPill side="b" /><WinPill side="c">No cap</WinPill></div>
      </Part>

      <Part id="wallet" title="Wallet (holding)" note="The example wallet is computed and server-rendered through the same components as a real one; a saved wallet replaces it after hydration. Read sentence, tiles, donut and three reasoned suggestions, all from calc/wallet and calc/read.">
        <WalletHolding today={data.data.checkedOn} />
      </Part>

      <section id="art" aria-labelledby="art-h" className="scroll-mt-24 border-t border-rule py-14">
        <Container>
          <h2 id="art-h" className="font-display text-g-h3 text-fg">Art library</h2>
          <p className="mt-2 max-w-[44rem] text-[0.8125rem] text-fg-muted">Every piece from <code>src/components/guide/art</code> (see its README): wallet materials, programme emblems, the dusk sky, flight paths, pass ornaments, split-flap tiles, icons, chart ornaments, card backs, graded photos and spots. The primitives above use them: WalletSurface in the wallet, ProgrammeMark on walls, Marker on FlightPath, Barcode on passes, FlipBoard as the flip skin of NumberRoll, CardBack on CardObject, TileCorners on StatTile.</p>
        </Container>
        <div className="mt-8"><Gallery /></div>
      </section>
    </GuideShell>
  )
}
