import type { CSSProperties } from 'react'

/**
 * A programme's emblem as a static image (public/art/marks/<slug>.svg, made
 * by the art library's generator). Used inside the instrument's islands so
 * the emblem set does not travel in the JavaScript; server-rendered pages use
 * the art library's ProgrammeMark directly. Decorative: the name is beside it.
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
