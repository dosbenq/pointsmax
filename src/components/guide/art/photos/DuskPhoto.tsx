import type { CSSProperties } from 'react'
import manifest from './manifest.json'

export type DuskPhotoName = keyof typeof manifest.photos
export type DuskPhotoVariant = 'wide' | 'ultra' | 'tall' | 'duo-night' | 'duo-paper'

/** The graded photo set: per photo, its files, intended use and a tiny blurred placeholder. */
export const duskPhotos = manifest

export interface DuskPhotoProps {
  name: DuskPhotoName
  /** Crop and grade. 'auto' serves the 21:9 crop on wide screens and the 9:16 crop on phones. Default 'wide'. */
  variant?: DuskPhotoVariant | 'auto'
  /** Alt text. Pass '' for decorative atmosphere (the usual case). */
  alt: string
  /** Lazy by default; set true for a hero (eager, high fetch priority). */
  priority?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * A dusk-graded photograph with its blurred placeholder painted underneath, so there is never an
 * empty box. Plain <img>/<picture>, sized by its container (object-fit: cover).
 */
export function DuskPhoto({ name, variant = 'wide', alt, priority = false, className, style }: DuskPhotoProps) {
  const p = manifest.photos[name]
  const files = p.files as Record<DuskPhotoVariant, { src: string }>
  const imgStyle: CSSProperties = { display: 'block', width: '100%', height: '100%', objectFit: 'cover', backgroundImage: `url(${p.placeholder})`, backgroundSize: 'cover', ...style }
  const common = { className, loading: priority ? ('eager' as const) : ('lazy' as const), decoding: 'async' as const, fetchPriority: priority ? ('high' as const) : undefined, style: imgStyle }
  if (variant === 'auto') {
    return (
      <picture>
        <source media="(max-width: 640px)" srcSet={files.tall.src} />
        <source media="(min-width: 1200px)" srcSet={files.ultra.src} />
        <img src={files.wide.src} alt={alt} {...common} />
      </picture>
    )
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={files[variant].src} alt={alt} {...common} />
}
