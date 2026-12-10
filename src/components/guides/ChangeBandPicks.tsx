import type { ReactNode } from 'react'
import { WalletButton } from '@/components/ui/WalletButton'
import { ProgrammeMark } from '@/components/guide/art/emblems/ProgrammeMark'
import { RankedPick } from '@/components/ui/editorial'
import { StatusMark } from '@/components/ui/StatusMark'
import { allowanceText, formatDate, formatNumber, ratioText, unitWord } from '@/lib/guide/calc/format'
import { bankAccent } from '@/lib/guide/accents'
import { data } from '@/lib/guide/client-data'
import { bandJob, bandVerdict, cardChange } from './changes'

/**
 * A change guide's picks: the card's partners grouped by what the change does
 * to them, the deepest cut first, each with today's rate and the new one as
 * its hero, the partners as emblems, and the allowance it draws on.
 */
export function ChangeBandPicks({ card, effective }: { card: string; effective: string }) {
  const change = cardChange(data, card, effective)
  const c = data.card(card)
  if (!change || !c) return null
  return (
    <ol className="pm-g-picks" aria-label="What the change does, partner group by partner group">
      {change.bands.map((band, i) => {
        const shift = change.allowances.find((s) => s.group === band.group)
        const kinds = new Set(band.programmes.map((p) => data.programme(p)?.kind))
        const unit = kinds.size === 1 && kinds.has('hotel') ? unitWord('hotel') : kinds.has('hotel') ? 'miles or points' : unitWord('airline')
        const specs: [string, ReactNode][] = [
          ['Partners', band.programmes.map((p) => data.programme(p)?.name ?? p).join(', ')],
        ]
        if (shift?.before) specs.push(['Allowance today', allowanceText(shift.before, c.pointsName)])
        if (shift?.after) specs.push([`From ${formatDate(effective)}`, allowanceText(shift.after, c.pointsName)])
        return (
          <li key={band.key}>
            <RankedPick
              rank={i + 1}
              job={bandJob(band, band.factor !== null && band.factor === Math.min(...change.bands.map((b) => b.factor ?? 2)))}
              accent={bankAccent(c.bank)}
              title={`${band.group ? `Group ${band.group}` : 'Partners'} at ${ratioText(band.before)} today`}
              subtitle={`${formatNumber(band.programmes.length)} ${band.programmes.length === 1 ? 'partner' : 'partners'}`}
              marker={<StatusMark tier={band.tier} compact />}
              hero={
                <span className="pm-g-hero">
                  <span className="pm-num">{ratioText(band.before)}</span>
                  <span aria-hidden className="pm-g-hero__unit">→</span>
                  {band.after ? <span className="pm-num" style={{ color: 'var(--accent-text)' }}>{ratioText(band.after)}</span> : <span className="pm-g-hero__unit">no new rate</span>}
                  <span className="pm-g-hero__sub">{c.pointsName} to {unit}, today and from {formatDate(effective)}</span>
                </span>
              }
              verdict={bandVerdict(data, card, band, shift ?? null, effective)}
              specs={specs}
              media={
                <span className="pm-g-band-marks" aria-hidden>
                  {band.programmes.slice(0, 6).map((p) => <ProgrammeMark key={p} slug={p} size={34} kind={data.programme(p)?.kind} />)}
                </span>
              }
              action={i === 0 ? <WalletButton card={c.slug} name={c.name} openLink /> : undefined}
            />
          </li>
        )
      })}
    </ol>
  )
}
