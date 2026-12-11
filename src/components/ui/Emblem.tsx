import type { CSSProperties } from 'react'
import logos from '@/data/guide/programme-logos.json'

type Logo = { src: string; kind: 'symbol' | 'wordmark'; pad: number }
const LOGOS = logos as Record<string, Logo>

/**
 * A programme's mark. When we hold the programme's (or its airline's or hotel
 * group's) real logo (public/logos/<slug>.svg, listed in
 * src/data/guide/programme-logos.json) it is drawn on a white rounded tile with
 * a hairline border, so every logo reads on the paper background. Otherwise the
 * emblem we drew ourselves (public/art/marks/<slug>.svg) is shown. A static
 * image either way, so the set never travels in the JavaScript. Decorative: the
 * programme's name is always beside it. The tile reserves its size, so nothing
 * shifts when the image arrives.
 */
export function Emblem({ slug, size = 32, className, style, eager = false }: { slug: string; size?: number; className?: string; style?: CSSProperties; eager?: boolean }) {
  const logo = Object.prototype.hasOwnProperty.call(LOGOS, slug) ? LOGOS[slug] : undefined
  if (!logo) {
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
  const inner = Math.max(1, Math.round(size * (1 - 2 * logo.pad)))
  return (
    <span
      className={className}
      data-logo={logo.kind}
      aria-hidden
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        width: size,
        height: size,
        flex: 'none',
        background: '#fff',
        border: '1px solid rgb(0 0 0 / 0.1)',
        borderRadius: Math.max(4, Math.round(size * 0.22)),
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small static SVGs; next/image adds nothing here */}
      <img
        src={logo.src}
        width={inner}
        height={inner}
        alt=""
        decoding="async"
        loading={eager ? 'eager' : 'lazy'}
        style={{ width: inner, height: inner, objectFit: 'contain', display: 'block' }}
      />
    </span>
  )
}
