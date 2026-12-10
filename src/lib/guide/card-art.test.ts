import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { bankKeyFor, faceLabel } from '@/components/ui/CardFace'
import cardArt from '@/components/guide/cardArt.json'

// The card faces (src/components/ui/CardFace.tsx) and the generated illustrations in public/card-art.
describe('card art', () => {
  it('finds the bank from the bank slug, or from the card slug', () => {
    expect(bankKeyFor({ bankSlug: 'hdfc-bank', slug: 'x' })).toBe('hdfc')
    expect(bankKeyFor({ bankSlug: 'american-express-india', slug: 'x' })).toBe('amex')
    expect(bankKeyFor({ bankSlug: 'amex-india', slug: 'x' })).toBe('amex')
    expect(bankKeyFor({ bankSlug: 'kotak-mahindra-bank', slug: 'x' })).toBe('kotak')
    expect(bankKeyFor({ bankSlug: 'unknown', slug: 'sbi-card-miles' })).toBe('sbi')
    expect(bankKeyFor({ bankSlug: 'unknown', slug: 'unknown' })).toBe('other')
  })

  it('prints the card without its bank name around it', () => {
    expect(faceLabel({ slug: 'hdfc-infinia', name: 'HDFC Infinia / Infinia Metal Edition', bankName: 'HDFC Bank' })).toBe('Infinia')
    expect(faceLabel({ slug: 'none', name: 'HDFC Diners Club Privilege', bankName: 'HDFC Bank' })).toBe('Diners Club Privilege')
    expect(faceLabel({ slug: 'none', name: 'Shoppers Stop Black HDFC Bank', bankName: 'HDFC Bank' })).toBe('Shoppers Stop Black')
    expect(faceLabel({ slug: 'none', name: 'Axis Bank Atlas', bankName: 'Axis Bank' })).toBe('Atlas')
    expect(faceLabel({ slug: 'none', name: 'HDFC', bankName: 'HDFC Bank' })).toBe('HDFC')
  })

  it('has a small, text-free illustration in ISO proportions for every card in the spec', () => {
    for (const slug of Object.keys(cardArt.cards)) {
      const file = path.join(process.cwd(), 'public', 'card-art', `${slug}.svg`)
      expect(existsSync(file), `${slug}.svg is missing: run node scripts/card-art/generate.mjs`).toBe(true)
      const svg = readFileSync(file, 'utf8')
      expect(svg).toContain('viewBox="0 0 856 540"')
      expect(svg).not.toMatch(/<text|<image|href=/)
      expect(svg.length).toBeLessThan(8 * 1024)
    }
  })
})
