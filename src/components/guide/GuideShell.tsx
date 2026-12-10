import type { ReactNode } from 'react'
import { SiteShell } from '../shell/SiteShell'
import { cn } from './cn'
import { displayFont, textFont } from './fonts'
import './styles/details.css'

/**
 * The v1 page frame, now the v2 shell (src/components/shell/SiteShell.tsx)
 * with the v1 pages' paper background. New pages use SiteShell directly.
 */
export function GuideShell({
  children,
  sample,
  current,
  endsWithBand = false,
  surface = 'paper',
}: {
  children: ReactNode
  sample: boolean
  current?: string
  /** True when the page's last section is a full-width band that should sit on the footer. */
  endsWithBand?: boolean
  surface?: 'paper' | 'night'
}) {
  return (
    <div className={cn(displayFont.variable, textFont.variable)}>
      <SiteShell sample={sample} current={current} endsWithBand={endsWithBand} surface={surface}>
        {children}
      </SiteShell>
    </div>
  )
}
