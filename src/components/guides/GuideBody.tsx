import Link from 'next/link'
import { allowanceText, formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc'
import { data } from '@/lib/guide/client-data'
import { CardPic } from '@/components/ui/CardPic'
import { StatusMark } from '@/components/ui/StatusMark'
import { ChangeGuide } from './ChangeGuide'
import { ReachTable } from './ReachTable'
import { capProfile, familyRows } from './rows'
import type { Guide } from './content'

function CardCell({ slug, note }: { slug: string; note?: string | null }) {
  const card = data.card(slug)!
  return (
    <Link href={`/cards/${slug}`} className="gd-card pm-grow">
      <span className="gd-card__pic"><CardPic card={card} /></span>
      <span>
        <span className="gd-card__name">{card.name}</span>
        {note ? <span className="pm-table__sub">{note}</span> : null}
      </span>
    </Link>
  )
}

/** A family guide: the cards side by side on their best airline rate and the limit it draws on, today and after any announced change. */
function FamilyTable({ cards }: { cards: string[] }) {
  const today = familyRows(data, cards, 'today')
  const change = [...new Set(cards.flatMap((c) => data.routesForCard(c).map((r) => r.change?.effective).filter((d): d is string => Boolean(d))))].sort()[0] ?? null
  const after = change ? new Map(familyRows(data, cards, change).map((r) => [r.card.slug, r])) : null
  return (
    <section aria-labelledby="gd-family-h" className="gd-live">
      <h2 id="gd-family-h" className="pm-h2">Side by side</h2>
      <p className="gd-note">Each card’s best rate to its Group A airlines, the yearly limit that rate draws on, and the most airline miles a full limit makes. Most miles a year first.</p>
      <table className="pm-table gd-table gd-table--family">
        <thead>
          <tr>
            <th scope="col">Card</th>
            <th scope="col">Best airline rate</th>
            <th scope="col">Limit</th>
            <th scope="col" className="pm-table__num">A full limit makes</th>
            {change ? <th scope="col">From {formatDate(change)}</th> : null}
          </tr>
        </thead>
        <tbody>
          {today.map((r) => {
            const later = after?.get(r.card.slug)
            const unit = (n: number | null) => unitWord(data.programme(r.best?.programme ?? '')?.kind ?? 'airline', n ?? 0)
            const rateMoved = later?.best && r.best && later.best.ratio.join() !== r.best.ratio.join()
            const limitMoved = later?.bestAllowance && r.bestAllowance && later.bestAllowance.amount !== r.bestAllowance.amount
            return (
              <tr key={r.card.slug}>
                <td data-head=""><CardCell slug={r.card.slug} note={r.card.availability === 'closed' ? 'Closed to new applicants' : null} /></td>
                <td data-label="Rate">
                  {r.best ? <span><span className="pm-num">{ratioText(r.best.ratio)}</span>{r.best.tier === 'reported' ? <> <StatusMark tier="reported" /></> : null}</span> : 'No airline rate'}
                </td>
                <td data-label="Limit">{r.bestAllowance ? allowanceText(r.bestAllowance, r.card.pointsName) : 'None stated'}</td>
                <td data-label="A full limit makes" className="pm-table__num pm-table__big">
                  {r.fullYear !== null ? <span>{formatNumber(r.fullYear)} <span className="pm-table__sub">{unit(r.fullYear)}</span></span> : <span className="pm-muted">–</span>}
                </td>
                {change ? (
                  <td data-label={`From ${formatDate(change)}`} className="gd-after">
                    {rateMoved || limitMoved ? (
                      <span>
                        {rateMoved ? <>Rate <span className="pm-num">{ratioText(later!.best!.ratio)}</span>. </> : null}
                        {limitMoved ? <>Limit {allowanceText(later!.bestAllowance!, r.card.pointsName)}. </> : null}
                        {later!.fullYear !== null ? <>A full limit makes <strong className="pm-num">{formatNumber(later!.fullYear)}</strong> {unit(later!.fullYear)}.</> : null}
                      </span>
                    ) : <span className="pm-muted">No change</span>}
                  </td>
                ) : null}
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/** A caps guide: each card's limits, who shares each, and what a full one makes at the card's best airline rate on it. */
function CapsTable({ cards }: { cards: string[] }) {
  return (
    <section aria-labelledby="gd-caps-h" className="gd-live">
      <h2 id="gd-caps-h" className="pm-h2">Card by card</h2>
      <table className="pm-table gd-table">
        <thead>
          <tr>
            <th scope="col">Card</th>
            <th scope="col">Limits</th>
          </tr>
        </thead>
        <tbody>
          {cards.map((slug) => {
            const prof = capProfile(data, slug)
            if (!prof) return null
            const other = prof.noMax ? `${formatNumber(prof.noMax)} ${prof.noMax === 1 ? 'partner has' : 'partners have'} no maximum.` : prof.noneStated ? `${formatNumber(prof.noneStated)} ${prof.noneStated === 1 ? 'partner has' : 'partners have'} no limit stated.` : ''
            return (
              <tr key={slug}>
                <td data-head=""><CardCell slug={slug} /></td>
                <td data-label="Limits">
                  <ul className="gd-caps">
                    {prof.allowances.map(({ allowance: a, programmes, fullMiles, bestProgramme }) => (
                      <li key={a.id}>
                        <strong>{a.group ? `Group ${a.group}: ` : ''}{allowanceText(a, prof.card.pointsName)}</strong>
                        {a.counts === 'programme_units' ? `, ${data.programme(programmes[0])?.shortName}’s own limit across the bank’s cards` : `, ${programmes.length === 1 ? `for ${data.programme(programmes[0])?.shortName}` : `shared by ${formatNumber(programmes.length)} partners`}`}
                        {fullMiles !== null && bestProgramme ? `. A full one makes ${formatNumber(fullMiles)} ${data.programme(bestProgramme)?.shortName} miles.` : '.'}
                      </li>
                    ))}
                    {prof.perTransfer ? <li>{formatNumber(prof.perTransfer)} {prof.perTransfer === 1 ? 'partner has' : 'partners have'} a limit per transfer.</li> : null}
                    {other ? <li>{other}</li> : null}
                  </ul>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}

/** The live part of a guide, by its kind: the tables and lists the guide calls for, all from the engine. */
export function GuideBody({ guide }: { guide: Guide }) {
  if (guide.kind === 'change' && guide.change) return <ChangeGuide card={guide.change.card} effective={guide.change.effective} />
  if (guide.kind === 'reach' && guide.reach) return <>{guide.reach.map((r) => <ReachTable key={r.programme} programme={r.programme} target={r.target} />)}</>
  if (guide.kind === 'family' && guide.cards) return <FamilyTable cards={guide.cards} />
  if (guide.kind === 'caps' && guide.cards) return <CapsTable cards={guide.cards} />
  if (guide.kind === 'how-to') {
    return (
      <>
        <section aria-labelledby="gd-checks-h" className="gd-live">
          <h2 id="gd-checks-h" className="pm-h2">The checks</h2>
          <ol className="gd-checks">
            {guide.checks.map((c) => (
              <li key={c.id}>
                <h3 className="gd-checks__title">{c.title}</h3>
                {c.body.map((t) => <p key={t}>{t}</p>)}
              </li>
            ))}
          </ol>
        </section>
        {guide.rules.length ? (
          <section aria-labelledby="gd-rules-h" className="gd-live">
            <h2 id="gd-rules-h" className="pm-h2">What each bank states</h2>
            <div className="gd-rules">
              {guide.rules.map((r) => (
                <section key={r.bank} aria-labelledby={`gd-rule-${r.bank}`}>
                  <h3 id={`gd-rule-${r.bank}`} className="gd-rules__bank"><Link href={`/banks/${r.bank}`} className="pm-link">{data.bank(r.bank)?.name ?? r.bank}</Link></h3>
                  <ul>{r.items.map((t) => <li key={t}>{t}</li>)}</ul>
                </section>
              ))}
            </div>
          </section>
        ) : null}
      </>
    )
  }
  return null
}
