'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { startDuskGL } from './duskGL'
import './sky.css'

export type DuskVariant = 'hero' | 'panel' | 'band'

export interface DuskSkyProps {
  /** 'hero': full sky with sun, horizon and airfield; 'panel': darker, glow from below, for instrument panels; 'band': a short strip for section breaks. Default 'hero'. */
  variant?: DuskVariant
  /** Glow strength, 0 to 1. Default 1 (hero), 0.7 (panel), 0.85 (band). */
  intensity?: number
  /** Sun position across, 0 to 1. Default 0.62. */
  sun?: number
  /** Very slow parallax towards the pointer (fine pointers only). Default true. */
  parallax?: boolean
  /** Upgrade the clouds to a WebGL sky when the device can afford it (after first paint, idle). Default false. */
  enhance?: boolean
  /** Freeze all motion (also automatic under prefers-reduced-motion). */
  still?: boolean
  /** Element to render. Default 'div'. */
  as?: 'div' | 'section' | 'header'
  className?: string
  style?: CSSProperties
  /** Content laid over the sky. */
  children?: ReactNode
}

/** Deterministic star field: [x%, y%, r, group]. */
function stars(count: number, seed: number): [number, number, number, number][] {
  let h = seed
  const rnd = () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5) | 0
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
  return Array.from({ length: count }, () => {
    const y = Math.pow(rnd(), 1.6) * 100
    // Rounded: Math.pow can differ in the last bit between the server and the browser (hydration mismatch).
    const r4 = (n: number) => Math.round(n * 1e4) / 1e4
    return [r4(rnd() * 100), r4(y), r4(0.35 + Math.pow(rnd(), 3) * 1.1), Math.floor(rnd() * 3)]
  })
}
const STARS = stars(90, 1879)

/** A cloud band: fractal noise thresholded into streaks, lit from below by the sun. */
function CloudTile({ id, seed, freq, cut, top, bottom }: { id: string; seed: number; freq: string; cut: number; top: string; bottom: string }) {
  return (
    <svg viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden focusable="false">
      <defs>
        <filter id={`${id}f`} x="0" y="0" width="1200" height="300" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency={freq} numOctaves={4} seed={seed} stitchTiles="stitch" />
          <feColorMatrix values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${cut} 0 0 0 ${-cut * 0.46}`} result="a" />
          <feComposite in="SourceGraphic" in2="a" operator="in" />
        </filter>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" />
          <stop offset=".3" stopColor="#fff" />
          <stop offset=".7" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id={`${id}k`}>
          <rect width="1200" height="300" fill={`url(#${id}m)`} />
        </mask>
      </defs>
      <rect width="1200" height="300" fill={`url(#${id}g)`} filter={`url(#${id}f)`} mask={`url(#${id}k)`} />
    </svg>
  )
}

/** The airfield on the horizon: terminal roof, tower, parked tails, rim-lit by the sun. */
function Horizon() {
  const far = 'M0 92L60 90L140 88L230 89L300 86L420 87L520 85L600 86L700 84L760 85L900 83L1000 85L1100 84L1200 86L1300 84L1440 86V120H0Z'
  const near =
    'M0 120V104H90V100H380Q420 94 520 93Q620 94 660 100H700V104H760V58H764V50H758V44H788V50H782V58H786V104H860V100L872 99L880 84H888L884 99H930L940 100H980L992 86H1000L996 100H1060V102H1160V98L1168 97L1176 80H1184L1180 97H1230V104H1440V120Z'
  return (
    <svg viewBox="0 0 1440 120" preserveAspectRatio="xMidYMax slice" aria-hidden focusable="false">
      <path d={far} fill="#2a1d1c" opacity=".85" />
      <path d={near} fill="#17120f" />
      <path d="M90 100H380Q420 94 520 93Q620 94 660 100M758 44H788M880 84H888M992 86H1000M1176 80H1184" stroke="#f0b979" strokeOpacity=".38" strokeWidth="1" fill="none" />
      <path d="M760 47H786" stroke="#f6d49a" strokeOpacity=".5" strokeWidth="2" />
    </svg>
  )
}

function useSkyMotion(ref: React.RefObject<HTMLElement | null>, parallax: boolean) {
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let visible = true
    const update = () => setPaused(!visible || document.hidden)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      update()
    })
    io.observe(el)
    document.addEventListener('visibilitychange', update)

    let raf = 0
    let px = 0
    let py = 0
    const fine = window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const onMove = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect()
      px = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1))
      py = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1))
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0
          el.style.setProperty('--pma-px', px.toFixed(3))
          el.style.setProperty('--pma-py', py.toFixed(3))
        })
    }
    if (parallax && fine) window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [ref, parallax])
  return paused
}

/**
 * The Night surface's living dusk sky. Pure CSS and inline SVG by default: a layered gradient,
 * a breathing sun halo, drifting cloud bands lit from below, faint twinkling stars, a distant
 * aircraft light, an airfield silhouette with sequenced approach lights, film grain. Animations
 * are transform/opacity only, pause off-screen and stop under reduced motion. With `enhance`,
 * a WebGL sky replaces the CSS clouds once the browser is idle, if the device can afford it.
 */
export function DuskSky({ variant = 'hero', intensity, sun = 0.62, parallax = true, enhance = false, still = false, as: Tag = 'div', className, style, children }: DuskSkyProps) {
  const ref = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const paused = useSkyMotion(ref, parallax && !still)
  const [gl, setGl] = useState(false)
  const i = intensity ?? (variant === 'panel' ? 0.7 : variant === 'band' ? 0.85 : 1)

  useEffect(() => {
    if (!enhance || still || !canvas.current || !ref.current) return
    return startDuskGL(canvas.current, ref.current, { sun, variant, onReady: () => setGl(true), onFail: () => setGl(false) })
  }, [enhance, still, sun, variant])

  useEffect(() => {
    if (!gl || !canvas.current) return
    canvas.current.dispatchEvent(new CustomEvent(paused ? 'pma-pause' : 'pma-resume'))
  }, [paused, gl])

  const vars = { '--pma-i': i, '--pma-sun-x': `${(sun * 100).toFixed(1)}%`, ...style } as CSSProperties
  return (
    <Tag
      ref={ref}
      className={['pma-sky', className].filter(Boolean).join(' ')}
      data-variant={variant}
      data-still={still ? '' : undefined}
      data-paused={paused ? '' : undefined}
      data-gl={gl ? 'on' : undefined}
      style={vars}
    >
      <div aria-hidden className="pma-sky__layer pma-sky__base" />
      <div aria-hidden className="pma-sky__layer pma-sky__glow" />
      <div aria-hidden className="pma-sky__layer pma-sky__stars">
        {[0, 1, 2].map((g) => (
          <svg key={g} className="pma-sky__twinkle" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            {STARS.filter((s) => s[3] === g).map(([x, y, r], k) => (
              <ellipse key={k} cx={x} cy={y} rx={r * 0.1} ry={r * 0.16} fill="#fff6e6" opacity={0.35 + r * 0.4} />
            ))}
          </svg>
        ))}
      </div>
      <div aria-hidden className="pma-sky__layer pma-sky__clouds pma-sky__clouds--far">
        <div className="pma-sky__drift">
          <CloudTile id="pmaf1" seed={3} freq=".0016 .024" cut={3.4} top="#6d3a52" bottom="#d98b66" />
          <CloudTile id="pmaf2" seed={3} freq=".0016 .024" cut={3.4} top="#6d3a52" bottom="#d98b66" />
        </div>
      </div>
      <div aria-hidden className="pma-sky__layer pma-sky__clouds pma-sky__clouds--near">
        <div className="pma-sky__drift">
          <CloudTile id="pman1" seed={8} freq=".0022 .03" cut={3} top="#4a2638" bottom="#f2a86e" />
          <CloudTile id="pman2" seed={8} freq=".0022 .03" cut={3} top="#4a2638" bottom="#f2a86e" />
        </div>
      </div>
      <div aria-hidden className="pma-sky__layer pma-sky__gl">
        {enhance ? <canvas ref={canvas} style={{ width: '100%', height: '100%', display: 'block' }} /> : null}
      </div>
      <span aria-hidden className="pma-sky__sun" />
      <div aria-hidden className="pma-sky__layer pma-sky__plane">
        <i />
      </div>
      <div aria-hidden className="pma-sky__layer pma-sky__ground" />
      <div aria-hidden className="pma-sky__layer pma-sky__horizon">
        <Horizon />
      </div>
      <div aria-hidden className="pma-sky__layer pma-sky__lights">
        {Array.from({ length: 9 }, (_, k) => (
          <b key={k} style={{ left: `${(k / 8) * 100}%`, '--k': k } as CSSProperties} />
        ))}
      </div>
      <div aria-hidden className="pma-sky__layer pma-sky__grain" />
      <div aria-hidden className="pma-sky__layer pma-sky__vignette" />
      {children ? <div className="pma-sky__content">{children}</div> : null}
    </Tag>
  )
}

/** Static poster images of the sky, for fallbacks, no-JS and Open Graph. Paths under /public. */
export const DUSK_POSTERS = {
  hero1440: '/art/sky/dusk-hero-1440.webp',
  hero390: '/art/sky/dusk-hero-390.webp',
  panel1440: '/art/sky/dusk-panel-1440.webp',
  og: '/art/sky/dusk-og-1200x630.jpg',
} as const
