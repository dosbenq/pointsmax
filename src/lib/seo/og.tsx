import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'

/**
 * Open Graph images, one look for every route type: the art library's dusk
 * poster (public/art/sky/dusk-og-1200x630.jpg) or a wallet poster behind a
 * kicker, a title and one line of facts, with the card's illustration where
 * there is one. Every word comes from the caller, who builds it from the data
 * (no invented claims). Rendered once at build time (the routes are static).
 */

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

const PUBLIC = path.join(process.cwd(), 'public')
const FONTS = path.join(process.cwd(), 'src', 'assets', 'og')

/** The brand colours the icons use (paper, ink) and the OG images (chalk, amber, night). */
export const BRAND = {
  paper: '#F7F2EA',
  ink: '#1E1A16',
} as const

const C = {
  chalk: '#F6EEE2',
  chalkSoft: 'rgba(246, 238, 226, 0.78)',
  amber: '#E9B872',
  night: '#14110E',
} as const

export type OgArt =
  | { kind: 'dusk' }
  | { kind: 'wallet'; poster: string }

export interface OgInput {
  /** Small tracked label above the title, e.g. "Card", "Programme". */
  kicker: string
  title: string
  /** One line under the title; facts computed from the data. */
  line?: string | null
  /** Public path of a card illustration (SVG), shown as an object on the right. */
  card?: string | null
  art?: OgArt
}

async function dataUrl(publicPath: string, type: string): Promise<string> {
  const bytes = await readFile(path.join(PUBLIC, publicPath))
  return `data:${type};base64,${bytes.toString('base64')}`
}

let fonts: Promise<{ name: string; data: Buffer; weight: 300 | 500; style: 'normal' | 'italic' }[]> | null = null

/** Static Latin instances of Fraunces and Inter (next/og cannot read the variable woff2 files). */
export function ogFonts() {
  fonts ??= Promise.all([
    readFile(path.join(FONTS, 'Fraunces-Light.ttf')),
    readFile(path.join(FONTS, 'Fraunces-LightItalic.ttf')),
    readFile(path.join(FONTS, 'Inter-Medium.ttf')),
  ]).then(([light, italic, text]) => [
    { name: 'Fraunces', data: light, weight: 300, style: 'normal' },
    { name: 'Fraunces', data: italic, weight: 300, style: 'italic' },
    { name: 'Inter', data: text, weight: 500, style: 'normal' },
  ])
  return fonts
}

/** Title size that keeps long names to about three lines. */
export function ogTitleSize(title: string, withCard: boolean): number {
  const room = withCard ? 0.62 : 1
  const n = title.length / room
  return n <= 34 ? 76 : n <= 56 ? 64 : n <= 80 ? 54 : 46
}

export async function renderOg({ kicker, title, line, card, art = { kind: 'dusk' } }: OgInput): Promise<ImageResponse> {
  const background = art.kind === 'wallet' ? await dataUrl(art.poster, 'image/jpeg') : await dataUrl('/art/sky/dusk-og-1200x630.jpg', 'image/jpeg')
  const cardArt = card ? await dataUrl(card, 'image/svg+xml') : null
  const size = ogTitleSize(title, Boolean(cardArt))
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: C.night, color: C.chalk, fontFamily: 'Inter' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img elements */}
        <img src={background} width={1200} height={630} alt="" style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 630, objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex', background: art.kind === 'wallet' ? 'linear-gradient(90deg, rgba(20,17,14,0.92) 0%, rgba(20,17,14,0.7) 55%, rgba(20,17,14,0.15) 100%)' : 'linear-gradient(180deg, rgba(20,17,14,0.35) 0%, rgba(20,17,14,0) 45%, rgba(20,17,14,0.55) 100%)' }} />
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: '64px 72px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ display: 'flex', fontFamily: 'Fraunces', fontSize: 40, letterSpacing: '-0.5px' }}>
              Points<span style={{ fontStyle: 'italic', color: C.amber }}>Max</span>
            </div>
            <div style={{ display: 'flex', fontSize: 18, letterSpacing: '3px', textTransform: 'uppercase', color: C.chalkSoft, borderLeft: `2px solid ${C.chalkSoft}`, paddingLeft: 20 }}>
              {kicker}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 40 }}>
            <div style={{ display: 'flex', flexDirection: 'column', maxWidth: cardArt ? 640 : 1000 }}>
              {/* One span per word so the title wraps between words (satori collapses spaces at span edges). */}
              <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: size * 0.26, fontFamily: 'Fraunces', fontSize: size, lineHeight: 1.05, letterSpacing: '-1.5px' }}>
                {title.split(/\s+/).map((word, i) => (
                  <span key={i}>{word}</span>
                ))}
              </div>
              {line ? <div style={{ display: 'flex', marginTop: 24, fontSize: 28, lineHeight: 1.3, color: C.chalkSoft }}>{line}</div> : null}
            </div>
            {cardArt ? (
              // eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img elements
              <img src={cardArt} width={428} height={270} alt="" style={{ borderRadius: 18, boxShadow: '0 30px 60px rgba(0,0,0,0.55)', transform: 'rotate(-4deg)' }} />
            ) : null}
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: await ogFonts() },
  )
}
