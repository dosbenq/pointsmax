import { ImageResponse } from 'next/og'
import { brandTile } from '@/lib/seo/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

/** Same mark as icon.tsx, square: iOS rounds the corners itself. */
export default function AppleIcon() {
  return new ImageResponse(brandTile(180, 0), size)
}
