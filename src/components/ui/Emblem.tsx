import type { CSSProperties } from 'react'

/**
 * A programme's emblem (public/art/marks/<slug>.svg): our own drawing, never
 * the programme's logo. A static image, so the set never travels in the
 * JavaScript. Decorative: the programme's name is always beside it.
 */
export function Emblem({ slug, size = 32, className, style, eager = false }: { slug: string; size?: number; className?: string; style?: CSSProperties; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static SVGs; next/image adds nothing here
    <img
      src={`/art/marks/${slug}.svg`}
      width={size}
      height={size}
      alt=""
      aria-hidden
      decoding="async"
      loading={eager ? 'eager' : 'lazy'}
      className={className}
      style={{ width: size, height: size, flex: 'none', ...style }}
    />
  )
}
