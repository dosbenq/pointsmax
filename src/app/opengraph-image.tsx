import { ImageResponse } from 'next/og'
import { SITE_TITLE } from '@/config/site'
import { OG, ogFonts } from './og-fonts'

export const alt = SITE_TITLE
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: OG.paper,
          color: OG.ink,
          padding: '72px 80px',
          fontFamily: 'Inter',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ display: 'flex', fontFamily: 'Fraunces', fontSize: 52, letterSpacing: '-1px' }}>
            Points<span style={{ fontStyle: 'italic', color: OG.accent }}>Max</span>
          </div>
          <div
            style={{
              display: 'flex',
              borderLeft: `2px solid ${OG.rule}`,
              paddingLeft: 24,
              fontSize: 20,
              letterSpacing: '3px',
              textTransform: 'uppercase',
              color: OG.inkMuted,
            }}
          >
            India
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {/* One span per word so the line can wrap between them; satori collapses spaces at span edges. */}
          <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 22, fontFamily: 'Fraunces', fontSize: 84, lineHeight: 1.04, letterSpacing: '-2px', maxWidth: 980 }}>
            {['What', 'your', 'card', 'points', 'can'].map((word) => (
              <span key={word}>{word}</span>
            ))}
            <span style={{ fontStyle: 'italic', color: OG.accent }}>really</span>
            <span>book.</span>
          </div>
          <div style={{ display: 'flex', marginTop: 28, fontSize: 28, color: OG.inkSoft, maxWidth: 900 }}>
            Every transfer checked on the bank’s own page, quoted and dated.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 22, color: OG.inkMuted }}>
          <div style={{ display: 'flex', width: 48, height: 4, background: OG.accent }} />
          Independent · No affiliate links · Nothing sponsored
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  )
}
