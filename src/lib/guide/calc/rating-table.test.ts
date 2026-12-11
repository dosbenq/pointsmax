import { writeFileSync } from 'node:fs'
import { describe, it } from 'vitest'
import { data } from '../client-data'
import { cardFactsFile } from '../card-facts-data'
import { rateAll } from './rating'

describe('rating table', () => {
  it.runIf(process.env.PRINT_RATINGS)('prints', () => {
    const rows = rateAll(data, cardFactsFile).map((r) => r.status === 'rated'
      ? [r.card, r.score.toFixed(1), ...r.parts.map((p) => `${p.score.toFixed(2)} (${p.detail})`)].join(' | ')
      : [r.card, 'NR', r.reason].join(' | '))
    writeFileSync(process.env.PRINT_RATINGS!, rows.join('\n') + '\n')
  })
})
