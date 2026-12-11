import { ImageResponse } from 'next/og'
import { brandTile } from '@/lib/seo/og'

export const size = { width: 64, height: 64 }
export const contentType = 'image/png'

/** The Route P mark, white on a jade tile (public/brand/logo-tile.svg). */
export default function Icon() {
  return new ImageResponse(brandTile(64, 15), size)
}
