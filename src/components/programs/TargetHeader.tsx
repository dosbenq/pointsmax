import type { CSSProperties } from 'react'
import type { ClientProgramme } from '@/lib/guide/calc'
import { programmeAccent } from '@/lib/guide/accents'
import { ProgrammeMark } from '../guide/art/emblems/ProgrammeMark'
import './programs.css'

/** The Target block's label strip: what every result below is chasing. */
export function TargetHeader({ programme, title }: { programme: ClientProgramme; title: string }) {
  return (
    <div className="pt-head pm-accent" style={{ '--accent': programmeAccent(programme) } as CSSProperties}>
      <div className="pt-head__strip">
        <span className="pt-head__label">The target</span>
        <span className="pt-head__aside">What every route below is reaching</span>
      </div>
      <div className="pt-head__row">
        <ProgrammeMark slug={programme.slug} kind={programme.kind} size={40} tone="night" />
        <h2 id="pt-title" className="pt-head__title">{title}</h2>
      </div>
    </div>
  )
}
