import type { CSSProperties, ElementType, ReactNode } from 'react'
import { cn } from '../guide/cn'

export type SurfaceTone = 'paper' | 'paper-deep' | 'night'

/**
 * A full-width band on one of the two surfaces. Night is the instrument
 * (dusk light on, by default); Paper is for reading; paper-deep is a quiet
 * tonal break between paper sections. Primitives inside pick their colours
 * from the surface (semantic tokens), so the same component works on both.
 * Rhythm: sections are separated by surface changes and `pad` (section
 * spacing), not by rules.
 */
export function Surface({
  tone = 'paper',
  dusk = tone === 'night',
  pad = 'section',
  as: Tag = 'section',
  className,
  style,
  children,
  ...rest
}: {
  tone?: SurfaceTone
  dusk?: boolean
  pad?: 'section' | 'tight' | 'none'
  as?: ElementType
  className?: string
  style?: CSSProperties
  children: ReactNode
  id?: string
  'aria-label'?: string
  'aria-labelledby'?: string
}) {
  return (
    <Tag
      data-surface={tone === 'night' ? 'night' : 'paper'}
      data-dusk={dusk && tone === 'night' ? '' : undefined}
      className={cn(
        'relative',
        tone === 'paper-deep' && 'bg-bg-deep',
        pad === 'section' && 'py-section',
        pad === 'tight' && 'py-section-tight',
        className,
      )}
      style={style}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** The page column: max width and gutters. */
export function Container({ children, className, narrow = false, as: Tag = 'div' }: { children: ReactNode; className?: string; narrow?: boolean; as?: ElementType }) {
  return <Tag className={cn('mx-auto w-full px-gutter', narrow ? 'max-w-[46rem]' : 'max-w-page', className)}>{children}</Tag>
}
