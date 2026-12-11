import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { LOGO } from '@/components/shell/logo-geometry'

/**
 * Open Graph images, one look for every route type, on the site's chalk: the
 * logo and a kicker, a title and one line of facts, with the card's picture
 * where there is one. Every word comes from the caller, who builds it from the
 * data (no invented claims). Rendered once at build time. Also the jade tile
 * used for the favicon and the Apple touch icon.
 */

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

const PUBLIC = path.join(process.cwd(), 'public')
const FONTS = path.join(process.cwd(), 'src', 'assets', 'og')

/** The brand colours (src/styles/tokens.css). */
export const BRAND = {
  paper: '#F6F6F2',
  white: '#FFFFFF',
  sunken: '#EDEEE8',
  ink: '#121915',
  inkSoft: '#3B4540',
  inkMuted: '#5D6862',
  rule: '#E1E3DD',
  jade: '#0A6A4E',
  jadeSoft: '#E2F1EA',
} as const

export interface OgInput {
  /** Small label above the title, e.g. "Card", "Programme". */
  kicker: string
  title: string
  /** One line under the title; facts computed from the data. */
  line?: string | null
  /** Public path of the card's picture (the bank's WebP image, or our SVG), shown on the right. */
  card?: string | null
}

async function dataUrl(publicPath: string, type: string): Promise<string> {
  const bytes = await readFile(path.join(PUBLIC, publicPath))
  return `data:${type};base64,${bytes.toString('base64')}`
}

/**
 * The card's picture for the image. The bank's own image is WebP, which
 * next/og cannot read, so it is converted to PNG with sharp (installed with
 * Next.js); without sharp, our illustration (SVG) if there is one.
 */
async function cardPicture(card: string): Promise<{ src: string; w: number; h: number } | null> {
  if (card.endsWith('.svg')) return { src: await dataUrl(card, 'image/svg+xml'), w: 428, h: 270 }
  try {
    const { default: sharp } = await import('sharp')
    const img = sharp(path.join(PUBLIC, card))
    const { width = 428, height = 270 } = await img.metadata()
    const png = await img.png().toBuffer()
    return { src: `data:image/png;base64,${png.toString('base64')}`, w: width, h: height }
  } catch {
    const slug = card.match(/([^/]+)\.\w+$/)?.[1]
    const art = slug ? `/card-art/${slug}.svg` : null
    return art && existsSync(path.join(PUBLIC, art)) ? { src: await dataUrl(art, 'image/svg+xml'), w: 428, h: 270 } : null
  }
}

let fonts: Promise<{ name: string; data: Buffer; weight: 500 | 600; style: 'normal' }[]> | null = null

/** Static instances of Instrument Sans (next/og cannot read the variable woff2 file). */
export function ogFonts() {
  fonts ??= Promise.all([
    readFile(path.join(FONTS, 'InstrumentSans-Medium.woff')),
    readFile(path.join(FONTS, 'InstrumentSans-SemiBold.woff')),
  ]).then(([medium, semibold]) => [
    { name: 'Instrument Sans', data: medium, weight: 500, style: 'normal' },
    { name: 'Instrument Sans', data: semibold, weight: 600, style: 'normal' },
  ])
  return fonts
}

/** The Route P mark, white on a jade tile, at `px` square with corner radius `radius`. */
export function brandTile(px: number, radius: number) {
  const [cx, cy, r] = LOGO.markDot
  return (
    <div style={{ width: px, height: px, display: 'flex', background: BRAND.jade, borderRadius: radius }}>
      <svg width={px} height={px} viewBox="0 0 32 32">
        <g transform={LOGO.tileTransform}>
          <path d={LOGO.markPath} fill="none" stroke="#FFFFFF" strokeWidth={LOGO.markStroke} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" />
        </g>
      </svg>
    </div>
  )
}

/** The full logo at a given height, as satori draws it. */
function OgLogo({ height }: { height: number }) {
  const [, , w, h] = LOGO.viewBox
  const [cx, cy, r] = LOGO.markDot
  const [wx, wy, wr] = LOGO.wordDot
  return (
    <svg width={(w / h) * height} height={height} viewBox={LOGO.viewBox.join(' ')}>
      <g transform={LOGO.markTransform}>
        <path d={LOGO.markPath} fill="none" stroke={BRAND.jade} strokeWidth={LOGO.markStroke} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={r} fill={BRAND.jade} />
      </g>
      <g transform={`translate(${LOGO.wordX} 0)`}>
        <path d={LOGO.wordPath} fill={BRAND.ink} />
        <circle cx={wx} cy={wy} r={wr} fill={BRAND.jade} />
      </g>
    </svg>
  )
}

/** Title size that keeps long names to about three lines. */
export function ogTitleSize(title: string, withCard: boolean): number {
  const room = withCard ? 0.62 : 1
  const n = title.length / room
  return n <= 34 ? 76 : n <= 56 ? 64 : n <= 80 ? 54 : 46
}

export async function renderOg({ kicker, title, line, card }: OgInput): Promise<ImageResponse> {
  const pic = card ? await cardPicture(card) : null
  const cardArt = pic?.src ?? null
  // Fit the picture in a 428 x 300 box, keeping its shape (some cards are portrait).
  const scale = pic ? Math.min(428 / pic.w, 300 / pic.h) : 1
  const picW = pic ? Math.round(pic.w * scale) : 0
  const picH = pic ? Math.round(pic.h * scale) : 0
  const size = ogTitleSize(title, Boolean(cardArt))
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '60px 72px 64px', background: BRAND.paper, color: BRAND.ink, fontFamily: 'Instrument Sans' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <OgLogo height={46} />
          <div style={{ display: 'flex', alignItems: 'center', height: 44, padding: '0 20px', borderRadius: 999, background: BRAND.white, border: `2px solid ${BRAND.rule}`, fontSize: 22, fontWeight: 600, color: BRAND.inkSoft }}>
            {kicker}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 48 }}>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: cardArt ? 620 : 1000 }}>
            {/* One span per word so the title wraps between words (satori collapses spaces at span edges). */}
            <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: size * 0.24, fontSize: size, fontWeight: 600, lineHeight: 1.04, letterSpacing: `${-size * 0.035}px` }}>
              {title.split(/\s+/).map((word, i) => (
                <span key={i}>{word}</span>
              ))}
            </div>
            {line ? <div style={{ display: 'flex', marginTop: 26, fontSize: 28, fontWeight: 500, lineHeight: 1.35, color: BRAND.inkSoft }}>{line}</div> : null}
          </div>
          {cardArt ? (
            // eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img elements
            <img src={cardArt} width={picW} height={picH} alt="" style={{ borderRadius: Math.round(picW * 0.045), boxShadow: '0 24px 48px -12px rgba(18,25,21,0.35)' }} />
          ) : null}
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await ogFonts() },
  )
}
