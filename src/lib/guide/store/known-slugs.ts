// The card slugs in the client bundle, from the light
// src/data/guide/client-keys.json the data build writes beside client.json
// (about 2 KB instead of about 150 KB). Enough to check a saved or shared
// wallet; anything that computes imports `data` from client-data.ts.
import keys from '@/data/guide/client-keys.json'
import type { KnownSlugs } from './wallet-state'

const cards = new Set<string>(keys.cards)

export const KNOWN_SLUGS: KnownSlugs = {
  card: (slug) => cards.has(slug) || undefined,
}
