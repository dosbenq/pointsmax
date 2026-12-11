// A plain module (no data files): the guide groups, and each guide's slug and
// title as written, for the guides index and the site search, which must not
// load the guide files. guides.test.ts checks this list against the files.

export type GuideKind = 'change' | 'reach' | 'family' | 'caps' | 'how-to'
export type GuideGroup = 'changing' | 'reach' | 'understand'

export const GROUPS: { id: GuideGroup; title: string }[] = [
  { id: 'changing', title: 'Changing soon' },
  { id: 'reach', title: 'Reach a programme' },
  { id: 'understand', title: 'Understand your card' },
]

/** Titles may hold {{date:...}} tokens; fill them with fillProse() before showing. */
export const GUIDE_LIST: { slug: string; title: string; group: GuideGroup }[] = [
  { slug: 'axis-atlas-rate-change', title: 'Axis Atlas before {{date:axis-atlas-2027-group-a}}: what changes, and what your EDGE Miles become', group: 'changing' },
  { slug: 'axis-magnus-for-burgundy-changes', title: 'Axis Magnus for Burgundy: the rate cuts on {{date:axis-magnus-for-burgundy-2027-group-a}}, and the pooling change after them', group: 'changing' },
  { slug: 'cards-that-transfer-to-air-india-maharaja-club', title: 'Which Indian cards reach Air India Maharaja Club, ranked by the points it takes', group: 'reach' },
  { slug: 'cards-that-transfer-to-krisflyer', title: 'Which Indian cards reach Singapore Airlines KrisFlyer, ranked by the points it takes', group: 'reach' },
  { slug: 'avios-british-airways-qatar-finnair', title: 'Avios three ways: which Indian cards reach British Airways, Qatar Airways and Finnair', group: 'reach' },
  { slug: 'hotel-transfers-marriott-accor-hilton-ihg', title: 'Hotel points from Indian cards: Marriott, Accor, Hilton and IHG', group: 'reach' },
  { slug: 'how-much-can-i-transfer', title: 'How much can I actually transfer? Caps and shared allowances, card by card', group: 'understand' },
  { slug: 'which-axis-card', title: 'Which Axis card? One partner list, very different results', group: 'understand' },
  { slug: 'before-you-transfer', title: 'Before you transfer: the checks that stop points getting stuck', group: 'understand' },
]
