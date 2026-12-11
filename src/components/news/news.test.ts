import { describe, expect, it } from 'vitest'
import raw from '../../../research/evidence/news.json'
import { data } from '@/lib/guide/client-data'
import { checkNews, NEWS, readNews } from './data'
import { buildFeed, feedCards, feedSections, latestItems } from './model'

describe('the news file', () => {
  it('is valid: every item has a date, a headline, short text, known cards and programmes, and a source', () => {
    expect(checkNews(raw, data)).toEqual([])
    expect(NEWS.length).toBe((raw as { items: unknown[] }).items.length)
  })

  it('strips the sources before any page sees an item', () => {
    for (const n of NEWS) expect(Object.keys(n).sort()).toEqual(['cards', 'date', 'headline', 'id', 'programmes', 'text'])
    expect(JSON.stringify(NEWS)).not.toMatch(/https?:|source/i)
  })

  it('refuses items without a date or a source, or with unknown cards', () => {
    const bad = { items: [{ id: 'x-y', headline: 'A headline that is long enough', text: 'One sentence.', cards: ['not-a-card'], programmes: [], source: { name: 'n', url: 'http://insecure' } }] }
    const errors = checkNews(bad, data)
    expect(errors.some((e) => /date/.test(e))).toBe(true)
    expect(errors.some((e) => /unknown card/.test(e))).toBe(true)
    expect(errors.some((e) => /source/.test(e))).toBe(true)
    expect(() => readNews(bad, data)).toThrow(/not valid/)
  })
})

describe('the feed', () => {
  const feed = buildFeed(data, NEWS)

  it('holds every announced change and every news item once, newest date first', () => {
    expect(new Set(feed.map((f) => f.id)).size).toBe(feed.length)
    expect(feed.filter((f) => f.kind === 'news')).toHaveLength(NEWS.length)
    expect(feed.some((f) => f.kind === 'change' && f.transfer)).toBe(true)
    expect(feed.map((f) => f.date)).toEqual([...feed.map((f) => f.date)].sort().reverse())
  })

  it('splits into the reader’s cards, what is ahead (soonest first) and what has happened (newest first)', () => {
    const today = '2026-12-11'
    const { yours, ahead, recent } = feedSections(feed, today, ['axis-atlas'])
    expect(yours.length).toBeGreaterThan(0)
    expect(yours.every((f) => f.cards.includes('axis-atlas'))).toBe(true)
    expect(ahead.every((f) => f.date > today && !f.cards.includes('axis-atlas'))).toBe(true)
    expect(ahead.map((f) => f.date)).toEqual([...ahead.map((f) => f.date)].sort())
    expect(recent.every((f) => f.date <= today)).toBe(true)
    expect(yours.length + ahead.length + recent.length).toBe(feed.length)
  })

  it('gives the home page the next change and the newest news', () => {
    const latest = latestItems(feed, '2026-12-11', 3)
    expect(latest).toHaveLength(3)
    expect(latest[0].date > '2026-12-11').toBe(true)
    expect(latest.slice(1).every((f) => f.date <= '2026-12-11')).toBe(true)
    expect(feedCards(feed)).toContain('axis-atlas')
  })
})
