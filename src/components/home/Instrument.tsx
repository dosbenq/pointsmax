'use client'

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { HEADLINE_LABEL, type When } from '@/lib/guide/calc'
import { formatDate, formatLakh, formatNumber, unitWord } from '@/lib/guide/calc/format'
import { data, EXAMPLE_POINTS } from '@/lib/guide/client-data'
import { useWallet } from '@/lib/guide/store/wallet-store'
import { CardDeck } from '@/components/ui/CardDeck'
import { CardPicker } from '@/components/ui/CardPicker'
import { LiveRegion } from '@/components/ui/live-region'
import { NumberRoll } from '@/components/ui/NumberRoll'
import { InlineNumber, InlineSelect, SentenceForm } from '@/components/ui/Sentence'
import { Sheet } from '@/components/ui/Sheet'
import { WhenSwitch } from '@/components/ui/WhenSwitch'
import { DuskSky } from '@/components/guide/art/sky/DuskSky'
import { AllowanceMeters, Board } from './Board'
import {
  buildBoard, deckSlugs, sentenceFit, SENTENCE_FIT_CHARS_PHONE, shortCardName, EXAMPLE_CARD, instrumentQuery, parseInstrumentQuery, QUICK_AMOUNTS, seedFromWallet, validWhen, whenOptions, type InstrumentInput,
} from './instrument-model'
import { PassPanel } from './PassPanel'
import { Emblem } from './Emblem'
import './home.css'

const EXAMPLE: InstrumentInput = { card: EXAMPLE_CARD, points: EXAMPLE_POINTS, when: 'today' }
const DESKTOP = '(min-width: 64rem)'

/**
 * The home instrument: a sentence that opens already answered ("I have
 * 1,00,000 EDGE Miles on my Atlas. Show me where they can go today."), the
 * card as an object in a fanned deck, and the answer as a departures board
 * that settles into a boarding pass. Prerenders the example (a real card with
 * an example balance); a returning reader's own first card and balance
 * replace it at hydration, hidden until then so it never flashes.
 */
export function Instrument({ title }: { title: string }) {
  const { state: wallet, hydrated } = useWallet()
  // What the reader chose here; empty until they touch something.
  const [choice, setChoice] = useState<Partial<InstrumentInput>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [picker, setPicker] = useState(false)
  const [sheetPass, setSheetPass] = useState(false)
  const [arrival, setArrival] = useState(0)
  const [run, setRun] = useState(0)

  // A shared link (?card=&points=&when=) and the saved wallet, read once hydrated.
  const fromUrl = useMemo(() => (hydrated ? parseInstrumentQuery(data, window.location.search) : {}), [hydrated])
  const seed = hydrated ? seedFromWallet(data, wallet, EXAMPLE_POINTS) : null
  const merged: InstrumentInput = { ...EXAMPLE, ...(seed ? { card: seed.card, points: seed.points, when: seed.when } : {}), ...fromUrl, ...choice }
  const card = data.card(merged.card) ?? (data.card(EXAMPLE_CARD) as NonNullable<ReturnType<typeof data.card>>)
  const when: When = validWhen(data, card.slug, merged.when)
  const points = merged.points
  const exampleBalance = choice.points === undefined && fromUrl.points === undefined && !seed?.ownBalance

  const board = useMemo(() => buildBoard(data, card.slug, points, when), [card.slug, points, when])
  const rows = board.groups.flatMap((g) => g.rows)
  const row = rows.find((r) => r.programme.slug === selected) ?? board.best ?? rows[0] ?? null
  const dates = whenOptions(data, card.slug).filter((w) => w !== 'today')

  // Mirror the reader's own choices to the address bar, so Back and a shared link restore them.
  const touched = Object.keys(choice).length > 0
  const query = instrumentQuery({ card: card.slug, points, when }, EXAMPLE)
  useEffect(() => {
    if (!touched) return
    const url = new URL(window.location.href)
    for (const k of ['card', 'points', 'when']) url.searchParams.delete(k)
    const rest = url.searchParams.toString()
    const extra = query ? query.slice(1) : ''
    const search = [rest, extra].filter(Boolean).join('&')
    const next = `${url.pathname}${search ? `?${search}` : ''}${url.hash}`
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(window.history.state, '', next)
  }, [touched, query])

  const chooseCard = (slug: string) => {
    if (slug === card.slug) return
    setChoice((c) => ({ ...c, card: slug, when: 'today' }))
    setSelected(null)
    setArrival((n) => n + 1)
    setRun((n) => n + 1)
  }
  const choosePoints = (v: number) => setChoice((c) => ({ ...c, points: v }))
  const chooseWhen = (w: When) => {
    setChoice((c) => ({ ...c, when: w }))
    setRun((n) => n + 1)
  }
  const selectRow = (slug: string) => {
    setSelected(slug)
    setRun((n) => n + 1)
    if (!window.matchMedia(DESKTOP).matches) setSheetPass(true)
  }

  const sentenceText = `I have ${formatNumber(points)} ${card.pointsName} on my ${shortCardName(card.shortName, data.bank(card.bank)?.name ?? '')}. Show me where they can go ${when === 'today' ? 'today' : `from ${formatDate(when)}`}.`
  const deck = deckSlugs(card.slug).map((s) => data.card(s)).filter((c) => c !== undefined)
  const unit = row ? unitWord(row.programme.kind, row.result.miles) : 'miles'
  const announce = row && row.numbered ? `${formatNumber(row.result.miles)} ${unit} arrive in ${row.programme.name} from ${formatNumber(points)} ${card.pointsName}` : ''
  const changeDate = dates[0] ?? null
  // Readers with a saved wallet never see the example flash: these parts stay hidden (space kept) until hydration swaps in their card.
  const own = { 'data-hydrated': hydrated ? '' : undefined }
  const passProps = row ? { index: data, card, row, points, when, changeDate, run, ownPoints: !exampleBalance } : null

  return (
    <div className="pm-home-inst">
      <DuskSky variant="hero" enhance className="pm-home-sky">
        <div className="pm-home-hero">
          <div className="pm-home-hero__ask">
            <h1 className="pm-home-kicker">{title}</h1>
            <div className="pm-home-sentwrap pm-example-only" {...own} style={{ '--fit': sentenceFit(sentenceText), '--fit-s': sentenceFit(sentenceText, SENTENCE_FIT_CHARS_PHONE) } as CSSProperties}>
            <SentenceForm label="What your points can become" className="pm-home-sentence">
              I have{' '}
              <InlineNumber label={`Points on the card, in ${card.pointsName}`} value={points} onChange={choosePoints} />{' '}
              {card.pointsName} on my{' '}
              <span className="pm-inline pm-home-cardword">
                <button type="button" className="pm-home-cardword__btn" onClick={() => setPicker(true)} aria-haspopup="dialog">
                  <span className="pm-sr">Card: </span>
                  <span className="pm-inline__word">{shortCardName(card.shortName, data.bank(card.bank)?.name ?? '')}</span>
                  <span className="pm-sr">, change card</span>
                </button>
                <svg aria-hidden className="pm-inline__chevron" viewBox="0 0 12 12"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </span>
              . Show me where they can go{' '}
              {dates.length ? (
                <InlineSelect
                  label="Rates"
                  value={when}
                  onChange={(v) => chooseWhen(v)}
                  options={[{ value: 'today', label: 'today' }, ...dates.map((d) => ({ value: d, label: `from ${formatDate(d)}` }))]}
                />
              ) : (
                // The same box as the control, so the line keeps its height whichever it is.
                <span className="pm-inline pm-home-plainword"><span className="pm-inline__word">today</span><span aria-hidden className="pm-inline__chevron" /></span>
              )}
              .
            </SentenceForm>
            </div>
            <div className="pm-home-amounts pm-example-only" {...own}>
              <div role="group" aria-label="Try another balance" className="pm-home-amounts__chips">
                {QUICK_AMOUNTS.map((a) => (
                  <button key={a} type="button" className="pm-chip" aria-pressed={points === a} onClick={() => choosePoints(a)}>{formatLakh(a)}</button>
                ))}
              </div>
              <p className="pm-home-amounts__note">
                {exampleBalance ? <>{formatNumber(points)} is an example balance. Type your own; it stays in this browser.</> : seed?.ownBalance && choice.points === undefined ? <>Your balance on {card.name}, from your wallet.</> : <>Type any balance; it stays in this browser.</>}
              </p>
            </div>
            <div className="pm-home-answer pm-example-only" {...own}>
              {board.best ? (
                <>
                  <p className="pm-label">{HEADLINE_LABEL[board.bestRole ?? 'airline']}</p>
                  <button type="button" className="pm-home-answer__fig" onClick={() => selectRow(board.best?.programme.slug ?? '')} aria-label={`${formatNumber(board.best.result.miles)} ${unitWord(board.best.programme.kind, board.best.result.miles)} in ${board.best.programme.name}: open the boarding pass`}>
                    <NumberRoll value={board.best.result.miles} skin="flip" flip={{ size: 30, tone: 'night', length: 8 }} />
                    <span className="pm-home-answer__to">
                      <Emblem slug={board.best.programme.slug} size={28} eager />
                      <span>{unitWord(board.best.programme.kind, board.best.result.miles)} in {board.best.programme.shortName}{board.best.capped ? `, within ${board.best.shared?.label ?? 'the cap'}` : ''}</span>
                    </span>
                  </button>
                  <a href="#pm-board-title" className="pm-home-answer__all">All {formatNumber(board.total)} destinations <span aria-hidden>↓</span></a>
                </>
              ) : (
                <p className="pm-home-answer__none">{board.total === 0 ? `${card.name} has no airline or hotel transfers.` : 'At this balance nothing moves: it is under every minimum transfer.'}</p>
              )}
            </div>
          </div>

          <div className="pm-home-hero__hand pm-example-only" {...own}>
            <CardDeck cards={deck} value={card.slug} onChange={chooseCard} label="Choose a card" size="lg" spread={6} className="pm-home-deck" />
            <div className="pm-home-hand__caption">
              <p className="pm-home-hand__name"><span className="pm-label">In hand</span> {card.shortName}</p>
              <button type="button" className="pm-btn pm-btn--ghost" onClick={() => setPicker(true)} aria-haspopup="dialog">
                All {formatNumber(data.cards.length)} cards
              </button>
            </div>
          </div>
        </div>
      </DuskSky>

      <section className="pm-home-results" aria-labelledby="pm-board-title">
        <div className="pm-home-results__inner pm-example-only" {...own}>
          <header className="pm-home-results__head">
            <div>
              <p className="pm-eyebrow">Departures from {card.name}</p>
              <h2 id="pm-board-title" className="pm-home-results__title">
                {board.total === 0
                  ? 'No airline or hotel transfers'
                  : <>{formatNumber(board.numbered + board.unstated)} {board.numbered + board.unstated === 1 ? 'destination' : 'destinations'}{board.unstated ? <span className="pm-home-results__also">, {formatNumber(board.unstated)} with rates not yet stated</span> : null}{board.total > board.numbered + board.unstated ? <span className="pm-home-results__also"> and {formatNumber(board.total - board.numbered - board.unstated)} we could not confirm</span> : null}</>}
              </h2>
              <p className="pm-home-results__dek">
                {board.total === 0
                  ? `${card.name} has no transfer to an airline or hotel programme that we can confirm or that trackers report.`
                  : `What ${formatNumber(points)} ${card.pointsName} become in each programme, sent there alone, within the card's caps.`}
              </p>
            </div>
            {dates.length ? <WhenSwitch dates={dates} value={when} onChange={chooseWhen} label="Rates" className="pm-home-when" /> : null}
          </header>

          {board.total > 0 ? (
            <div className="pm-home-results__grid">
              <div className="pm-home-results__board">
                <AllowanceMeters board={board} card={card} selected={row} />
                <Board board={board} selected={row?.programme.slug ?? null} onSelect={selectRow} arrival={arrival} />
              </div>
              <div className="pm-home-results__pass" role="group" aria-label="The selected destination">
                {passProps ? <PassPanel {...passProps} idPrefix="aside" /> : null}
              </div>
            </div>
          ) : null}
          <LiveRegion text={announce} />
        </div>
      </section>

      <Sheet open={picker} onClose={() => setPicker(false)} title="Choose your card">
        <CardPicker
          cards={data.cards}
          banks={data.banks}
          selected={[card.slug]}
          autoFocus
          placeholder={`Search ${formatNumber(data.cards.length)} cards: Infinia, Atlas, Platinum`}
          onPick={(s) => {
            chooseCard(s)
            setPicker(false)
          }}
          meta={(c) => {
            const n = data.routesForCard(c.slug).length
            return n ? `${formatNumber(n)} ${n === 1 ? 'programme' : 'programmes'}` : 'No transfers'
          }}
        />
      </Sheet>
      <Sheet open={sheetPass && row !== null} onClose={() => setSheetPass(false)} title={row ? row.programme.name : 'Destination'}>
        {passProps ? <PassPanel {...passProps} idPrefix="sheet" /> : null}
      </Sheet>
    </div>
  )
}
