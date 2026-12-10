// The slim client bundle, checked and indexed once. Safe to import from client
// components: src/data/guide/client.json carries no evidence (see
// research/build_guide_data.py, build_client). Never import load.ts or the
// bank files from client code.
import raw from '@/data/guide/client.json'
import { createIndex, parseClientData, type DataIndex } from './calc'

export const clientData = parseClientData(raw)
export const data: DataIndex = createIndex(clientData)

/** The site-level "Rates checked" date. */
export const RATES_CHECKED = clientData.checkedOn

/** The example wallet shown before anyone adds a card, and on /kit: real cards, no balances. */
export const EXAMPLE_WALLET = ['hdfc-infinia', 'axis-atlas', 'amex-india-platinum-charge', 'sbi-card-miles-elite'] as const

/** The neutral example balance used where a default is needed (labelled as an example wherever shown). */
export const EXAMPLE_POINTS = 100_000
