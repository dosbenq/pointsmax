import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import images from '@/data/guide/card-images.json'

// The bank's own card faces in public/cards, listed in src/data/guide/card-images.json
// (built by scripts/card-images/process.mjs from originals kept outside the repo).
const ROOT = process.cwd()
const entries = Object.entries(images as Record<string, { src: string; w: number; h: number; portrait: boolean }>)

function realSlugs(): Set<string> {
  const dir = path.join(ROOT, 'src', 'data', 'guide', 'banks')
  const slugs = new Set<string>()
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const bank = JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as { cards?: { slug: string }[] }
    for (const card of bank.cards ?? []) slugs.add(card.slug)
  }
  return slugs
}

describe('card images', () => {
  it('lists only real cards', () => {
    const slugs = realSlugs()
    for (const [slug] of entries) expect(slugs.has(slug), `${slug} is not a card in src/data/guide/banks`).toBe(true)
  })

  it('points every entry at a file of the stated size', async () => {
    expect(entries.length).toBeGreaterThan(0)
    for (const [slug, img] of entries) {
      expect(img.src).toBe(`/cards/${slug}.webp`)
      const file = path.join(ROOT, 'public', img.src)
      expect(existsSync(file), `${img.src} is missing: run node scripts/card-images/process.mjs <originals>`).toBe(true)
      const meta = await sharp(file).metadata()
      expect(meta.format).toBe('webp')
      expect({ w: meta.width, h: meta.height }, slug).toEqual({ w: img.w, h: img.h })
      expect(img.portrait, `${slug}: portrait flag does not match the shape`).toBe(img.h > img.w)
      expect(statSync(file).size, `${slug} is over 150 KB`).toBeLessThan(150 * 1024)
    }
  })

  it('has no stray files in public/cards', () => {
    const listed = new Set(entries.map(([slug]) => `${slug}.webp`))
    for (const file of readdirSync(path.join(ROOT, 'public', 'cards'))) expect(listed.has(file), `${file} is not in card-images.json`).toBe(true)
  })

  it('keeps provenance for every image, outside the browser bundle', () => {
    const research = JSON.parse(readFileSync(path.join(ROOT, 'research', 'card-images.json'), 'utf8')) as { slug: string; kind: string; page_url: string | null }[]
    const bySlug = new Map(research.map((r) => [r.slug, r]))
    for (const [slug] of entries) {
      const row = bySlug.get(slug)
      expect(row, `${slug} has no row in research/card-images.json`).toBeTruthy()
      expect(['official', 'official_angled', 'redrawn']).toContain(row?.kind)
    }
  })

  it('accounts for every card: an image, or a recorded reason there is none', () => {
    const research = JSON.parse(readFileSync(path.join(ROOT, 'research', 'card-images.json'), 'utf8')) as { slug: string; kind: string }[]
    const bySlug = new Map(research.map((r) => [r.slug, r.kind]))
    const have = new Set(entries.map(([slug]) => slug))
    for (const slug of realSlugs()) {
      expect(bySlug.has(slug), `${slug} is not in research/card-images.json`).toBe(true)
      expect(have.has(slug), `${slug}: image listed but research says ${bySlug.get(slug)}`).toBe(bySlug.get(slug) !== 'missing')
    }
  })

  it('has no card left without a picture', () => {
    const research = JSON.parse(readFileSync(path.join(ROOT, 'research', 'card-images.json'), 'utf8')) as { slug: string; kind: string }[]
    expect(research.filter((r) => r.kind === 'missing').map((r) => r.slug)).toEqual([])
    const have = new Set(entries.map(([slug]) => slug))
    for (const slug of realSlugs()) expect(have.has(slug), `${slug} has no card image`).toBe(true)
  })
})
