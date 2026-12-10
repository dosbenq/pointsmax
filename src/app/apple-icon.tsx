import { ImageResponse } from 'next/og'
import { BRAND, ogFonts } from '@/lib/seo/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

/** Same mark as icon.tsx; iOS rounds the corners itself. */
export default async function AppleIcon() {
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
          fontFamily: 'Fraunces',
          fontStyle: 'italic',
          fontSize: 136,
          lineHeight: 1,
          paddingBottom: 10,
        }}
      >
        P
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  )
}
