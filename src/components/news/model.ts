// The news feed: announced changes read from the data (rates, pooling, fees,
// with the computed before and after) and dated news compiled in
// research/evidence/news.json (validated and stripped of its sources by
// data.ts). Pure and client-safe: no sources, no file reads. Tested in
// news.test.ts.

import type { DataIndex } from '@/lib/guide/calc'
import { announcedChanges, eventLabel, type CardChange, type ChangeEvent } from './changes'

/** One dated news item as pages see it (no source). */
export interface NewsItem {
  id: string
  /** ISO date: the day it happened or takes effect, or the day the bank's page said it. */
  date: string
  headline: string
  text: string
  cards: string[]
  programmes: string[]
}

export interface FeedItem {
  /** Stable anchor on /news. */
  id: string
  date: string
  kind: 'change' | 'news'
  headline: string
  text: string
  cards: string[]
  programmes: string[]
  /** A transfer-rate change: the before and after, for the table. */
  transfer: CardChange | null
}

const CHANGE_WORDS: Record<ChangeEvent['kind'], string> = { transfer: 'change', pooling: 'change', fee: 'changes' }

/** An announced change as a feed item: "Axis Atlas transfer rates change". */
export function changeItem(index: DataIndex, e: ChangeEvent): FeedItem {
  const programmes = e.transfer ? [...new Set(e.transfer.bands.flatMap((b) => b.programmes))] : []
  return {
    id: e.id,
    date: e.effective,
    kind: 'change',
    headline: `${eventLabel(index, e)} ${CHANGE_WORDS[e.kind]}`,
    text: e.text,
    cards: e.cards,
    programmes,
    transfer: e.transfer,
  }
}

/** Everything, newest date first (announced changes and news together); same-day items keep the data's order. */
export function buildFeed(index: DataIndex, news: NewsItem[]): FeedItem[] {
  const changes = announcedChanges(index).map((e) => changeItem(index, e))
  const items = news.map((n): FeedItem => ({ ...n, kind: 'news', transfer: null }))
  return [...changes, ...items]
    .map((item, i) => ({ item, i }))
    .sort((a, b) => b.item.date.localeCompare(a.item.date) || a.i - b.i)
    .map((x) => x.item)
}

export interface FeedSections {
  /** Items about a card the reader holds that are still ahead or recent, soonest ahead first. */
  yours: FeedItem[]
  /** Dated after today: soonest first. */
  ahead: FeedItem[]
  /** Today or before: newest first. */
  recent: FeedItem[]
}

/** Splits the feed for the page: the reader's cards first, then what is coming, then what has happened. */
export function feedSections(feed: FeedItem[], today: string, held: string[]): FeedSections {
  const mine = (f: FeedItem) => f.cards.some((c) => held.includes(c))
  const ahead = feed.filter((f) => f.date > today).sort((a, b) => a.date.localeCompare(b.date))
  const recent = feed.filter((f) => f.date <= today)
  const yours = [...ahead.filter(mine), ...recent.filter(mine)]
  return { yours, ahead: ahead.filter((f) => !mine(f)), recent: recent.filter((f) => !mine(f)) }
}

/** For the home page: the next thing coming and the newest that has happened, `n` in all. */
export function latestItems(feed: FeedItem[], today: string, n = 3): FeedItem[] {
  const { ahead, recent } = feedSections(feed, today, [])
  const out = [...ahead.slice(0, 1), ...recent.slice(0, n)]
  return out.slice(0, n)
}

/** Every card slug any feed item concerns (for the before-paint check on /news). */
export function feedCards(feed: FeedItem[]): string[] {
  return [...new Set(feed.flatMap((f) => f.cards))]
}
