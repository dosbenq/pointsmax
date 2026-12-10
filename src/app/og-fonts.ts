import { readFile } from 'node:fs/promises'
import path from 'node:path'

// Static instances of the site's fonts for next/og, which cannot read the
// variable woff2 files the pages use. Subset to Latin; both fonts are under
// the SIL Open Font License (see node_modules/@fontsource-variable/*/LICENSE).
// Regenerate with fontTools: `fonttools varLib.instancer` then `pyftsubset`.
const DIR = path.join(process.cwd(), 'src', 'assets', 'og')

export const OG = {
  paper: '#F7F2EA',
  ink: '#1E1A16',
  inkSoft: '#463F37',
  inkMuted: '#6B6256',
  rule: '#DDD3C4',
  accent: '#A13F1D',
} as const

export async function ogFonts() {
  const [light, italic, text] = await Promise.all([
    readFile(path.join(DIR, 'Fraunces-Light.ttf')),
    readFile(path.join(DIR, 'Fraunces-LightItalic.ttf')),
    readFile(path.join(DIR, 'Inter-Medium.ttf')),
  ])
  return [
    { name: 'Fraunces', data: light, weight: 300 as const, style: 'normal' as const },
    { name: 'Fraunces', data: italic, weight: 300 as const, style: 'italic' as const },
    { name: 'Inter', data: text, weight: 500 as const, style: 'normal' as const },
  ]
}
