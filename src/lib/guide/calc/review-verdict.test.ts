import { describe, expect, it } from 'vitest'
import { data } from '../client-data'
import { cardFactsFile, verdictOf, writtenVerdicts, benefitsOf } from '../card-facts-data'
import { cardVerdict, consByRule, factsFor, fillVerdict, lowerFirst, prosByRule, tipsByRule, tokenValue, verdictHasLooseDigits, VerdictError, VERDICT_TOKEN } from '.'

const facts = (slug: string) => factsFor(cardFactsFile, slug)

describe('written verdicts', () => {
  it('has a take and a best-for line for every card', () => {
    for (const c of data.cards) {
      const w = writtenVerdicts.cards[c.slug]
      expect(w?.take?.length, c.slug).toBeGreaterThan(0)
      if (c.slug !== 'axis-other-eligible-cards') expect(w?.bestFor, c.slug).toBeTruthy()
    }
  })

  it('fills every token from the facts, and types no figure by hand', () => {
    for (const [slug, w] of Object.entries(writtenVerdicts.cards)) {
      const lines = [w.bestFor ?? '', ...(w.take ?? []), ...(w.pros ?? []), ...(w.cons ?? []), ...(w.tips ?? [])].filter(Boolean)
      for (const line of lines) {
        expect(verdictHasLooseDigits(line), `${slug}: ${line}`).toBe(false)
        const filled = fillVerdict(data, facts(slug), slug, line)
        expect(filled).not.toMatch(VERDICT_TOKEN)
      }
    }
  })

  it('throws on a token the card has no value for', () => {
    expect(() => fillVerdict(data, facts('hdfc-infinia'), 'hdfc-infinia', 'Move to {{route.no-such-programme}}')).toThrow(VerdictError)
  })
})

describe('tokens', () => {
  it('formats facts and routes', () => {
    expect(tokenValue(data, facts('hdfc-infinia'), 'hdfc-infinia', 'fees.waiver.spend')).toBe('Rs 10 lakh')
    expect(tokenValue(data, facts('hdfc-infinia'), 'hdfc-infinia', 'earn.base')).toBe('5 Reward Points per Rs 150')
    expect(tokenValue(data, facts('axis-atlas'), 'axis-atlas', 'route.air-canada-aeroplan')).toBe('1 : 2')
    expect(tokenValue(data, facts('axis-atlas'), 'axis-atlas', 'route.air-canada-aeroplan.after')).toBe('2 : 1')
    expect(tokenValue(data, facts('axis-atlas'), 'axis-atlas', 'miles.air-canada-aeroplan')).toBe('4')
    expect(tokenValue(data, facts('axis-atlas'), 'axis-atlas', 'notice.fee.date')).toBe('1 Jul 2027')
    expect(tokenValue(data, facts('sbi-card-miles'), 'sbi-card-miles', 'earn.base')).toBe('1 Travel Credit per Rs 200')
  })
  it('lowers a first word only when it is an ordinary word', () => {
    expect(lowerFirst('Cashback against statement')).toBe('cashback against statement')
    expect(lowerFirst('SmartBuy flights')).toBe('SmartBuy flights')
    expect(lowerFirst('Rs 99 + taxes')).toBe('Rs 99 + taxes')
  })
})

describe('rule lines', () => {
  it('gives every card with facts a verdict with no gaps', () => {
    for (const c of data.cards) {
      const v = verdictOf(c.slug)
      expect(v.take.length, c.slug).toBeGreaterThan(0)
      for (const l of [...v.take, ...v.pros.map((x) => x.text), ...v.cons.map((x) => x.text), ...v.tips.map((x) => x.text)]) {
        expect(l, c.slug).not.toMatch(/undefined|null|NaN|\{\{/)
        expect(l, c.slug).not.toMatch(/\breported\b/i)
      }
      expect(v.pros.length).toBeLessThanOrEqual(5)
      expect(v.cons.length).toBeLessThanOrEqual(4)
    }
  })
  it('says what matters for Axis Atlas: the cut, the milestone, moving before the date', () => {
    const f = facts('axis-atlas')
    expect(consByRule(data, f, 'axis-atlas').map((x) => x.id)).toContain('change')
    const tips = tipsByRule(data, f, 'axis-atlas')
    expect(tips.map((x) => x.id)).toEqual(expect.arrayContaining(['accelerated', 'milestone', 'transfer', 'before-change', 'excluded']))
    expect(tips.find((x) => x.id === 'before-change')?.text).toMatch(/before 1 Jan 2027/)
  })
  it('calls out HDFC Infinia SmartBuy and its exclusions', () => {
    const f = facts('hdfc-infinia')
    expect(prosByRule(data, f, 'hdfc-infinia').map((x) => x.id)).toEqual(expect.arrayContaining(['best-airline', 'accelerated', 'alliances']))
    expect(tipsByRule(data, f, 'hdfc-infinia').find((x) => x.id === 'excluded')?.text).toMatch(/fuel/)
  })
  it('lets a writer omit a rule line', () => {
    const v = cardVerdict(data, facts('axis-horizon'), 'axis-horizon', { omit: ['forex'] })
    expect(v.cons.map((x) => x.id)).not.toContain('forex')
  })
})

describe('benefits', () => {
  it('says "Not stated by the bank" where the bank says nothing', () => {
    const b = benefitsOf('hdfc-diners-premium')
    expect(b.lounges[0].text).toBe('Not stated by the bank')
  })
  it('puts a worth on milestone points', () => {
    const b = benefitsOf('axis-atlas')
    expect(b.milestones[0].note).toMatch(/^Worth 2,500 EDGE Miles, 5,000 miles in /)
  })
})
