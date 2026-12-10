import { createSafeJsonLdScript } from '@/lib/jsonld-sanitize'
import { SITE_DESCRIPTION, SITE_NAME } from '@/config/site'
import type { DataIndex } from '@/lib/guide/calc'

/**
 * Schema.org structured data, built from the data and emitted the same way
 * everywhere. Pages and layouts render `<JsonLd data={...} />` (escaped, so
 * no text in the data can close the script element) rather than their own
 * <script> tags. Helpers return plain objects so tests can check them.
 */

type Thing = Record<string, unknown>
export interface Crumb {
  name: string
  /** Site path, e.g. "/cards/axis-atlas". */
  path: string
}

const url = (origin: string, path: string) => `${origin}${path === '/' ? '' : path}` || origin

export function JsonLd({ data }: { data: Thing | Thing[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={createSafeJsonLdScript(data)} />
}

export function webSite(origin: string): Thing {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: origin,
    description: SITE_DESCRIPTION,
    inLanguage: 'en-IN',
  }
}

/** Home first, then each level; the last crumb is the page itself. */
export function breadcrumbList(origin: string, trail: Crumb[]): Thing {
  const items = [{ name: 'Home', path: '/' }, ...trail]
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: url(origin, c.path) })),
  }
}

/** An ordered list of pages (index pages: every card, programme, bank or guide). */
export function itemList(origin: string, name: string, items: Crumb[]): Thing {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: url(origin, c.path) })),
  }
}

/** A guide. `dateModified` is when its rates were checked; the image is the route's Open Graph image. */
export function article(origin: string, a: { path: string; headline: string; description: string; dateModified: string; image?: string }): Thing {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.headline,
    description: a.description,
    dateModified: a.dateModified,
    inLanguage: 'en-IN',
    mainEntityOfPage: url(origin, a.path),
    image: a.image ? url(origin, a.image) : url(origin, `${a.path}/opengraph-image`),
    author: { '@type': 'Organization', name: SITE_NAME, url: origin },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: origin },
  }
}

// Trails and lists for each route type, from the client bundle.

export const crumbs = {
  card(index: DataIndex, slug: string): Crumb[] | null {
    const c = index.card(slug)
    return c ? [{ name: 'Cards', path: '/cards' }, { name: c.name, path: `/cards/${slug}` }] : null
  },
  programme(index: DataIndex, slug: string): Crumb[] | null {
    const p = index.programme(slug)
    return p ? [{ name: 'Programmes', path: '/programs' }, { name: p.name, path: `/programs/${slug}` }] : null
  },
  bank(index: DataIndex, slug: string): Crumb[] | null {
    const b = index.bank(slug)
    return b ? [{ name: 'Banks', path: '/banks' }, { name: b.name, path: `/banks/${slug}` }] : null
  },
  guide(guide: { slug: string; title: string } | null): Crumb[] | null {
    return guide ? [{ name: 'Guides', path: '/guides' }, { name: guide.title, path: `/guides/${guide.slug}` }] : null
  },
}

export const lists = {
  cards: (index: DataIndex) => index.cards.map((c) => ({ name: c.name, path: `/cards/${c.slug}` })),
  programmes: (index: DataIndex) => index.programmes.map((p) => ({ name: p.name, path: `/programs/${p.slug}` })),
  banks: (index: DataIndex) => index.banks.map((b) => ({ name: b.name, path: `/banks/${b.slug}` })),
  guides: (guides: readonly { slug: string; title: string }[]) => guides.map((g) => ({ name: g.title, path: `/guides/${g.slug}` })),
}
