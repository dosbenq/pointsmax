import { ImageResponse } from 'next/og'
import { BRAND, ogFonts } from '@/lib/seo/og'

export const size = { width: 64, height: 64 }
export const contentType = 'image/png'

/** An italic "P" from the wordmark, paper on ink. */
export default async function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: BRAND.ink,
          color: BRAND.paper,
          borderRadius: 14,
          fontFamily: 'Fraunces',
          fontStyle: 'italic',
          fontSize: 50,
          lineHeight: 1,
          paddingBottom: 4,
        }}
      >
        P
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  )
}
