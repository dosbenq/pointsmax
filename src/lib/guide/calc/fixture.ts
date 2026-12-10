// A small, hand-made bundle for the engine's unit tests. Not used by the site.
import { createIndex, parseClientData } from './data'
import type { CapTerm, ClientData, Route } from './types'

const groupA: CapTerm = { amount: 30_000, unit: 'EDGE Miles', counts: 'card_points', period: 'year', per: 'customer ID, calendar year', shared: true, sharedWith: 'all Group A partners', group: 'A' }
const groupB: CapTerm = { ...groupA, amount: 120_000, sharedWith: 'all Group B partners', group: 'B' }
const mmYear: CapTerm = { amount: 200_000, unit: 'miles', counts: 'programme_units', period: 'year', per: null, shared: false, sharedWith: null, group: null }
const smartBuy: CapTerm = { amount: 150_000, unit: 'points', counts: 'card_points', period: 'month', per: null, shared: true, sharedWith: 'all SmartBuy partners', group: null }
const perTxn: CapTerm = { amount: 900_000, unit: 'points', counts: 'card_points', period: 'transaction', per: null, shared: false, sharedWith: null, group: null }
const txnOrYear: CapTerm = { ...perTxn, period: 'transaction_or_year' }
const groupALater: CapTerm = { ...groupA, amount: 20_000 }

const base = { offer: null, group: null, caps: null, min: null, fee: null, time: null, change: null } satisfies Partial<Route>
const min = (points: number | null, multipleOf: number | null = null, programmeUnits: number | null = null) => ({ points, multipleOf, programmeUnits, uncertain: false })

export const FIXTURE: ClientData = {
  schema: 1,
  checkedOn: '2026-12-10',
  banks: [
    { slug: 'axis', name: 'Axis Bank', checkedOn: '2026-12-10' },
    { slug: 'hdfc', name: 'HDFC Bank', checkedOn: '2026-12-10' },
    { slug: 'sbi-card', name: 'SBI Card', checkedOn: '2026-12-10' },
    { slug: 'amex-india', name: 'American Express India', checkedOn: '2026-12-10' },
  ],
  cards: [
    { slug: 'atlas', name: 'Axis Atlas', shortName: 'Axis Atlas', bank: 'axis', pointsName: 'EDGE Miles', art: true, featured: true, status: null, availability: 'closed', availabilityTier: 'reported' },
    { slug: 'magnus', name: 'Axis Magnus', shortName: 'Axis Magnus', bank: 'axis', pointsName: 'EDGE Reward Points', art: true, featured: true, status: null, availability: 'open', availabilityTier: 'confirmed' },
    { slug: 'infinia', name: 'HDFC Infinia', shortName: 'HDFC Infinia', bank: 'hdfc', pointsName: 'Reward Points', art: true, featured: true, status: null, availability: 'open', availabilityTier: 'confirmed' },
    { slug: 'elite', name: 'SBI Card Miles Elite', shortName: 'SBI Miles Elite', bank: 'sbi-card', pointsName: 'Travel Credits', art: true, featured: true, status: null, availability: 'open', availabilityTier: 'confirmed' },
    { slug: 'plat', name: 'Amex Platinum', shortName: 'Amex Platinum', bank: 'amex-india', pointsName: 'Membership Rewards points', art: false, featured: false, status: null, availability: 'open', availabilityTier: 'confirmed' },
  ],
  programmes: [
    { slug: 'aeroplan', name: 'Aeroplan', shortName: 'Aeroplan', operator: 'Air Canada', kind: 'airline', alliance: 'Star Alliance' },
    { slug: 'krisflyer', name: 'KrisFlyer', shortName: 'KrisFlyer', operator: 'Singapore Airlines', kind: 'airline', alliance: 'Star Alliance' },
    { slug: 'mm', name: 'Miles & More', shortName: 'Miles & More', operator: 'Lufthansa Group', kind: 'airline', alliance: 'Star Alliance' },
    { slug: 'avios', name: 'BA Club', shortName: 'BA Club', operator: 'British Airways', kind: 'airline', alliance: 'oneworld' },
    { slug: 'flyingblue', name: 'Flying Blue', shortName: 'Flying Blue', operator: 'Air France-KLM', kind: 'airline', alliance: 'SkyTeam' },
    { slug: 'marriott', name: 'Marriott Bonvoy', shortName: 'Bonvoy', operator: 'Marriott', kind: 'hotel', alliance: null },
    { slug: 'accor', name: 'ALL Accor', shortName: 'ALL', operator: 'Accor', kind: 'hotel', alliance: null },
  ],
  capTerms: [groupA, groupB, mmYear, smartBuy, perTxn, txnOrYear, groupALater],
  routes: [
    // Atlas: Group A 1:2 within 30,000 EDGE Miles a year; 2:1 from 2027 with a smaller cap.
    { ...base, id: 'axis#0', bank: 'axis', cards: ['atlas'], programme: 'aeroplan', kind: 'airline', tier: 'confirmed', ratio: [1, 2], group: 'A', caps: [0], min: min(500),
      change: { id: 'atlas-a', effective: '2027-01-01', ratio: [2, 1], caps: [6] } },
    { ...base, id: 'axis#1', bank: 'axis', cards: ['atlas'], programme: 'krisflyer', kind: 'airline', tier: 'confirmed', ratio: [1, 2], group: 'A', caps: [0], min: min(500),
      change: { id: 'atlas-a', effective: '2027-01-01', ratio: null, caps: null } },
    // Miles & More: Group B and the programme's own yearly limit, at least 3,000 miles per transfer.
    { ...base, id: 'axis#2', bank: 'axis', cards: ['atlas'], programme: 'mm', kind: 'airline', tier: 'confirmed', ratio: [1, 2], group: 'B', caps: [1, 2], min: min(500, null, 3000) },
    { ...base, id: 'axis#3', bank: 'axis', cards: ['magnus'], programme: 'mm', kind: 'airline', tier: 'confirmed', ratio: [5, 4], group: 'B', caps: [1, 2], min: min(300, null, 3000) },
    { ...base, id: 'axis#4', bank: 'axis', cards: ['magnus'], programme: 'accor', kind: 'hotel', tier: 'confirmed', ratio: [5, 4], group: 'B', caps: [1], min: min(300) },
    // Infinia: reported 1:1 under a monthly SmartBuy cap; Marriott unconfirmed.
    { ...base, id: 'hdfc#0', bank: 'hdfc', cards: ['infinia'], programme: 'aeroplan', kind: 'airline', tier: 'reported', ratio: [1, 1], caps: [3] },
    { ...base, id: 'hdfc#1', bank: 'hdfc', cards: ['infinia'], programme: 'krisflyer', kind: 'airline', tier: 'confirmed', ratio: [1, 1], caps: [3] },
    { ...base, id: 'hdfc#2', bank: 'hdfc', cards: ['infinia'], programme: 'marriott', kind: 'hotel', tier: 'unconfirmed', ratio: null },
    { ...base, id: 'hdfc#3', bank: 'hdfc', cards: ['infinia'], programme: 'accor', kind: 'hotel', tier: 'confirmed', ratio: [2, 1], caps: [3] },
    // SBI: 2:1, at least 2,000 in multiples of 2,000, no maximum.
    { ...base, id: 'sbi#0', bank: 'sbi-card', cards: ['elite'], programme: 'avios', kind: 'airline', tier: 'confirmed', ratio: [2, 1], caps: [], min: min(2000, 2000) },
    { ...base, id: 'sbi#1', bank: 'sbi-card', cards: ['elite'], programme: 'krisflyer', kind: 'airline', tier: 'confirmed', ratio: [2, 1], caps: [], min: min(2000, 2000) },
    // Amex: a per-transaction cap, and one read as yearly.
    { ...base, id: 'amex#0', bank: 'amex-india', cards: ['plat'], programme: 'marriott', kind: 'hotel', tier: 'reported', ratio: [1, 1], caps: [4] },
    { ...base, id: 'amex#1', bank: 'amex-india', cards: ['plat'], programme: 'avios', kind: 'airline', tier: 'reported', ratio: [2, 1], caps: [5], min: min(900, 900) },
  ],
  notices: [
    { effective: '2027-01-01', cards: ['atlas'], kind: 'transfer', text: 'Transfer ratios change.' },
    { effective: '2027-07-01', cards: ['atlas'], kind: 'fee', text: 'Annual fee changes.' },
  ],
}

export const fixture = createIndex(parseClientData(FIXTURE))
