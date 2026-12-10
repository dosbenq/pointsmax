import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { GUIDE_IMAGE_KEYS, GUIDE_IMAGES, programImage } from './images'
import { loadGuideModel } from './load'

const model = loadGuideModel()
const PUBLIC = path.join(process.cwd(), 'public')

describe('guide data in src/data/guide', () => {
  it('loads and validates every bank and guide file', () => {
    expect(model.cards.length).toBeGreaterThan(0)
    expect(model.guides.length).toBeGreaterThan(0)
  })

  it('never carries an unverified transfer', () => {
    expect(model.transfers.some((t) => (t.confidence as string) === 'unverified')).toBe(false)
    // The HDFC sample file has an unverified row to prove this.
    expect(model.programs.some((p) => p.slug === 'club-vistara')).toBe(false)
  })

  it('turns on the preview ribbon while sample files are present', () => {
    const anySample = model.cards.some((c) => c.sample) || model.transfers.some((t) => t.sample)
    expect(model.hasSample).toBe(anySample)
  })

  it('gives every guide pick a real card and transfer', () => {
    for (const g of model.guides) {
      for (const p of g.picks) {
        expect(model.transfers).toContain(p.transfer)
        expect(p.transfer.cardSlug).toBe(p.card.slug)
      }
    }
  })
})

describe('guide photo library', () => {
  const credits = JSON.parse(readFileSync(path.join(PUBLIC, 'images/guide/credits.json'), 'utf8')) as {
    photos: { file: string; licence: string; source_page: string }[]
  }

  it('has a file and a credit for every photo', () => {
    for (const key of GUIDE_IMAGE_KEYS) {
      const image = GUIDE_IMAGES[key]
      expect(existsSync(path.join(PUBLIC, image.src)), image.src).toBe(true)
      const credit = credits.photos.find((p) => `/images/guide/${p.file}` === image.src)
      expect(credit, `credit for ${image.src}`).toBeDefined()
      expect(credit?.licence).toMatch(/Unsplash|Pexels/)
    }
  })

  it('only credits free-licence sources', () => {
    for (const p of credits.photos) {
      expect(new URL(p.source_page).hostname).toMatch(/(^|\.)unsplash\.com$|(^|\.)pexels\.com$/)
    }
  })

  it('has a photo for every programme', () => {
    for (const p of model.programs) expect(programImage(p).src).toMatch(/^\/images\/guide\//)
  })
})
