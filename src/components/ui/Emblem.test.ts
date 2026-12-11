import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import logos from '@/data/guide/programme-logos.json'

const root = path.resolve(__dirname, '../../..')
const programs = JSON.parse(readFileSync(path.join(root, 'src/data/guide/programs.json'), 'utf8')) as { slug: string }[] | { programs: { slug: string }[] }
const slugs = (Array.isArray(programs) ? programs : programs.programs).map((p) => p.slug)

describe('programme logos', () => {
  const entries = Object.entries(logos as Record<string, { src: string; kind: string; pad: number }>)

  it('every entry points at a file that exists', () => {
    for (const [slug, l] of entries) expect(existsSync(path.join(root, 'public', l.src)), slug).toBe(true)
  })
  it('every slug is a real programme and the entry is well formed', () => {
    for (const [slug, l] of entries) {
      expect(slugs, slug).toContain(slug)
      expect(['symbol', 'wordmark']).toContain(l.kind)
      expect(l.pad).toBeGreaterThanOrEqual(0)
      expect(l.pad).toBeLessThan(0.3)
    }
  })
  it('logo files are small and carry no scripts or external references', () => {
    for (const [slug, l] of entries) {
      const svg = readFileSync(path.join(root, 'public', l.src), 'utf8')
      expect(svg.length, slug).toBeLessThan(40_000)
      expect(svg, slug).not.toMatch(/<script|<image|foreignObject|href="https?:|on\w+="/i)
    }
  })
  it('reports programmes without a logo (does not fail)', () => {
    const missing = slugs.filter((s) => !(s in logos))
    if (missing.length) console.warn(`programmes without a logo (emblem fallback): ${missing.join(', ')}`)
    expect(Array.isArray(missing)).toBe(true)
  })
})
