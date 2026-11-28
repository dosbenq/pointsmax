// One question at a time: where from, where to, when + cabin, what's in the wallet.
import type { Cabin } from '../_kit/types'

export const STEPS = ['from', 'to', 'when', 'wallet'] as const
export type Step = (typeof STEPS)[number]

export type WalletRow = { program_id: string; amount: string }

export type Answers = {
  origin: string
  destination: string
  date: string
  cabin: Cabin
  passengers: number
  wallet: WalletRow[]
}

const IATA = /^[A-Z]{3}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

export const QUESTIONS: Record<Step, string> = {
  from: 'Where are you flying from?',
  to: 'And where to?',
  when: 'When, and in which cabin?',
  wallet: "What's in your wallet?",
}

/** Balances that can be searched: a chosen program and a whole, positive amount. */
export function validWallet(wallet: WalletRow[]): Array<{ program_id: string; amount: number }> {
  return wallet
    .map((row) => ({ program_id: row.program_id, amount: Number(row.amount.replace(/[^\d]/g, '')) }))
    .filter((row) => row.program_id && Number.isFinite(row.amount) && row.amount > 0)
}

export function isAnswered(step: Step, answers: Answers): boolean {
  switch (step) {
    case 'from':
      return IATA.test(answers.origin)
    case 'to':
      return IATA.test(answers.destination) && answers.destination !== answers.origin
    case 'when':
      return DATE.test(answers.date) && answers.passengers >= 1
    case 'wallet':
      return validWallet(answers.wallet).length > 0
  }
}

/** The first question still to answer, or 'done' when the search can run. */
export function firstUnanswered(answers: Answers): Step | 'done' {
  return STEPS.find((step) => !isAnswered(step, answers)) ?? 'done'
}

export function nextStep(step: Step): Step | 'done' {
  const index = STEPS.indexOf(step)
  return index === STEPS.length - 1 ? 'done' : STEPS[index + 1]
}

export function previousStep(step: Step): Step | null {
  const index = STEPS.indexOf(step)
  return index <= 0 ? null : STEPS[index - 1]
}
