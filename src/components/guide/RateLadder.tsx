import { capAmountText, capScopeText, EXAMPLE_POINTS, formatDate, formatNumberIN, hasRatio, isAhead, rateLadder, unitWord } from '@/lib/guide/model'
import type { Program, Transfer } from '@/lib/guide/types'
import { cn } from './cn'
import { Eyebrow } from './ui'

/** Airlines by the airline's name, hotels by the programme's: the names readers know. */
function chipName(p: Program | undefined, t: Transfer): string {
  if (!p) return t.program
  return p.kind === 'airline' ? p.operator : p.name
}

/**
 * What one lakh of this card's points becomes, grouped by rate, best first:
 * a card's whole partner list at a glance. Where a yearly or monthly cap
 * allows less than one lakh, the figure is what the cap allows, and the step
 * says so. Each programme links to its row below.
 */
export function RateLadder({
  transfers,
  pointsName,
  programs,
  left,
}: {
  transfers: Transfer[]
  pointsName: string
  programs: Map<string, Program>
  /** Rows with no single rate, named so the reader knows they exist. */
  left: Transfer[]
}) {
  const steps = rateLadder(transfers)
  if (steps.length === 0) return null
  const anyCapped = steps.some((s) => s.cap || (s.upcoming && s.upcoming !== 'unclear' && s.upcoming.cap))
  const anyUnstated = transfers.some((t) => hasRatio(t) && t.capTerms === null)
  return (
    <div className="bg-g-ink px-5 py-9 text-g-paper sm:px-10 md:px-12 md:py-12">
      <Eyebrow className="text-[#E9A17F]">At a glance</Eyebrow>
      <h2 id="at-a-glance" className="mt-3 max-w-[40rem] font-display text-g-h2 font-light [font-variation-settings:'opsz'_96]">
        {formatNumberIN(EXAMPLE_POINTS)} {pointsName} become
      </h2>
      <ol className="mt-7">
        {steps.map((step) => (
          <li
            key={`${step.kind}-${step.ratioPoints}-${step.ratioMiles}-${step.reported}-${step.cap?.amount ?? 'x'}-${step.cap?.group ?? ''}`}
            className="grid gap-x-8 gap-y-2 border-t border-white/15 py-4 sm:grid-cols-[13rem_1fr] md:grid-cols-[15rem_1fr]"
          >
            <p className={cn('font-display tabular-nums', step.reported ? 'text-g-paper/60' : 'text-g-paper')}>
              <span className="text-[1.875rem] font-light leading-none md:text-[2.25rem]">{formatNumberIN(step.out)}</span>
              <span className="ml-2 font-text text-[0.8125rem] text-g-paper/70">
                {step.kind === 'airline' ? unitWord('airline', step.out) : `hotel ${unitWord('hotel', step.out)}`}
              </span>
              <span className="mt-1 block font-text text-[0.75rem] text-g-paper/50">
                at {formatNumberIN(step.ratioPoints)} : {formatNumberIN(step.ratioMiles)}
                {step.reported ? <span className="ml-2 rounded-full border border-white/25 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-g-paper/70">Reported</span> : null}
              </span>
              {step.cap ? (
                <span className="mt-1.5 block font-text text-[0.75rem] leading-snug text-g-paper/75">
                  <span className="font-semibold text-g-paper/90">{capAmountText(step.cap, pointsName)}</span>, not {formatNumberIN(EXAMPLE_POINTS)}. {capScopeText(step.cap)}.
                </span>
              ) : null}
              {step.upcoming === 'unclear' ? (
                <span className="mt-1.5 block font-text text-[0.75rem] text-[#E9C27F]">The bank&apos;s notice may change this; see each row</span>
              ) : step.upcoming ? (
                <span className="mt-1.5 block font-text text-[0.8125rem] text-[#F0B48F]">
                  {isAhead(step.upcoming.effective) ? 'From' : 'Since'} {formatDate(step.upcoming.effective)}: <span className="font-semibold tabular-nums">{formatNumberIN(step.upcoming.out)}</span> at {formatNumberIN(step.upcoming.ratioPoints)} : {formatNumberIN(step.upcoming.ratioMiles)}
                  {step.upcoming.cap && !step.cap ? <>, up to {formatNumberIN(step.upcoming.points)} {pointsName}</> : null}
                  {step.upcoming.cap && step.cap && step.upcoming.cap.amount === step.cap.amount ? <>, same cap</> : null}
                </span>
              ) : null}
            </p>
            <ul className="flex flex-wrap content-start gap-x-1 gap-y-1 self-center">
              {step.transfers.map((t, i) => {
                const p = programs.get(t.programSlug)
                return (
                  <li key={t.id} className="font-text text-[0.9375rem] text-g-paper/85">
                    <a href={`#t-${t.programSlug}`} className="inline-flex min-h-8 items-center underline decoration-white/25 underline-offset-4 hover:text-white hover:decoration-white">
                      {chipName(p, t)}
                    </a>
                    {t.confidence === 'official_partial' ? <sup className="ml-0.5 text-[0.625rem] text-[#E9C27F]" title="Partly confirmed">PC</sup> : null}
                    {i < step.transfers.length - 1 ? <span aria-hidden className="text-g-paper/40">,</span> : null}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
      <p className="mt-5 max-w-[48rem] font-text text-[0.8125rem] leading-relaxed text-g-paper/55">
        Rounded down.
        {anyCapped ? <> Where a cap is shown, the figure is the most that cap lets you move in its year or month, not {formatNumberIN(EXAMPLE_POINTS)}; a shared cap is one allowance for every partner that shares it, so using it on one leaves less for the rest.</> : null}
        {anyUnstated ? <> Where no cap is stated, the figure is before caps, minimums and fees.</> : <> Minimums and fees are not taken off.</>}
        {' '}Reported rates come from named trackers, not the bank.
        {transfers.some((t) => t.confidence === 'official_partial') ? <> PC marks a rate the bank prints but only partly confirms.</> : null}
        {left.length > 0 ? <> Not shown, because sources give no single rate: {left.map((t) => chipName(programs.get(t.programSlug), t)).join(', ')}.</> : null}
      </p>
    </div>
  )
}
