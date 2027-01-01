// A payment typed in a few words ("450 lunch", "1.2k shoes yesterday"), or the
// text message a bank sends about one, turned into a payment. Pure. Nothing
// from the message is kept except who, how much, which day and what kind.

import { addDays, monthOf, parseDate } from './dates'
import { categoryOf, nameIn, payeeOf, type CategoryId } from './payees'

/** A payment the visitor added, before any statement shows it. */
export interface Typed {
  id: string
  date: string
  name: string
  /** Paise. Negative: money out. */
  amount: number
  category: CategoryId
}

export type Draft = Omit<Typed, 'id'> & {
  /** Read from a bank's message, not typed. */
  message: boolean
}

/** What people call everyday things. The first match wins. */
const WORDS: [RegExp, CategoryId][] = [
  [/\b(salary|stipend)\b/i, 'salary'],
  [/\b(refund|cashback|gift from)\b/i, 'income'],
  [/\b(sip|mutual funds?|ppf|nps|stocks?|shares?|invest(ed|ment)?|gold)\b/i, 'invested'],
  [/\b(lunch|dinner|breakfast|brunch|chai|tea|coffee|snacks?|juice|ice ?cream|pizza|burger|biryani|dosa|momos?|food|meal|thali|canteen|sweets|cake)\b/i, 'food'],
  [/\b(grocery|groceries|milk|vegetables?|veggies|sabzi|fruits?|eggs?|bread|ration|kirana)\b/i, 'groceries'],
  [/\b(auto|rickshaw|cab|taxi|bus|metro|train pass|petrol|diesel|fuel|parking|toll|bike ride|ride)\b/i, 'transport'],
  [/\b(flights?|hotel|train|visa|trip|holiday|hostel)\b/i, 'travel'],
  [/\b(movies?|drinks?|beer|party|concert|game|gaming|bowling|club|pub|bar)\b/i, 'fun'],
  [/\b(medicines?|doctor|dentist|gym|physio|tests?|hospital|yoga|haircut|salon|spa)\b/i, 'health'],
  [/\b(rent|maid|cook|plumber|electrician|society|furniture|repairs?)\b/i, 'home'],
  [/\b(electricity|power|wi-?fi|internet|recharge|phone bill|mobile bill|gas|water bill|bill)\b/i, 'bills'],
  [/\b(emi|loan)\b/i, 'loan'],
  [/\b(insurance|premium)\b/i, 'insurance'],
  [/\b(clothes|shoes|shirt|jeans|dress|books?|gift|shopping|headphones|bag|watch)\b/i, 'shopping'],
]

const wordFor = (text: string): CategoryId | null => WORDS.find(([w]) => w.test(text))?.[1] ?? null
const isIn = (id: CategoryId): boolean => categoryOf(id).group === 'in'

/** The key a category choice sticks to: the same one a statement's payment to that place gets. */
export const typedKey = (name: string, amount: number): string => `${name.toUpperCase()}${amount < 0 ? '' : '+'}`

/** Who it was with and what kind it is; the visitor's own choice for that place comes first. */
function sorted(name: string, amount: number, own: Record<string, CategoryId>): { name: string; category: CategoryId } {
  const known = payeeOf(name, amount)
  const named = known.category !== 'other' && known.category !== 'income' && known.category !== 'people'
  const word = wordFor(name)
  const guess = named && known.category !== 'bills' ? known.category : (word ?? (named ? known.category : amount < 0 ? 'other' : 'income'))
  const category = amount < 0 ? (isIn(guess) ? 'other' : guess) : isIn(guess) ? guess : 'income'
  // "Swiggy" is spelled the way a statement spells it; "team lunch" stays as typed.
  const shown = named && known.name.toLowerCase().replace(/\W/g, '') === name.toLowerCase().replace(/\W/g, '') ? known.name : name
  return { name: shown, category: own[typedKey(shown, amount)] ?? category }
}

const paise = (digits: string, unit = ''): number => Math.round(Number(digits.replace(/,/g, '')) * (/^k$/i.test(unit) ? 1000 : /^l/i.test(unit) ? 100_000 : 1) * 100)
const MOST = 100_00_00_000_00

const OUT = /\b(debited|sent|spent|paid|withdrawn|purchase|transferred|deducted|debit)\b/i
const IN = /\b(credited|received|deposited|credit)\b/i
const MONEY = /(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)/i

/** The day a message is about, never later than today. */
function dayIn(text: string, today: string): string | null {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1]
  const other = text.match(/\b\d{1,2}[/-]\d{1,2}[/-](?:\d{4}|\d{2})\b|\b\d{1,2}[\s-]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s-]?(?:\d{4}|\d{2})\b/i)?.[0]
  const day = iso ?? (other ? parseDate(other) : null)
  return day && day <= today ? day : null
}

/** A bank's own text message about a payment. Null when it is not one. */
function readMessage(text: string, today: string, own: Record<string, CategoryId>): Draft | null {
  const flat = text.replace(/\s+/g, ' ').trim()
  const [out, came] = [flat.search(OUT), flat.search(IN)]
  if ((out < 0 && came < 0) || flat.length < 30) return null
  const money = flat.match(MONEY)?.[1] ?? flat.match(/(?:debited|credited)\s+(?:by|with|for)\s+([\d,]+(?:\.\d{1,2})?)/i)?.[1]
  if (!money || !paise(money)) return null
  // "Acct debited for Rs 450; SWIGGY credited": the first word is about the reader's own account.
  const spent = out >= 0 && (came < 0 || out < came)
  const end = String.raw`(?=\s+(?:on|ref(?:no)?|upi|via|dated?|at|avl|bal|not|if|call|thru|through|for|\(|info)\b|\s*[.;,(]\s|\s*[.;,(]?$|\s+\()`
  const tries = spent
    ? [/;\s*([^;.]{2,40}?)\s+credited/i, /\bUPI\/P2[AMP]\/\d+\/([^/\n]{2,40}?)(?=\s*(?:\/|not you|$))/i, new RegExp(String.raw`\bat\s+([A-Za-z][^;]{1,40}?)${end}`, 'i'), new RegExp(String.raw`\b(?:trf to|transferred to|to)\s+(?:vpa\s+)?([A-Za-z][^;]{1,50}?)${end}`, 'i')]
    : [new RegExp(String.raw`\bfrom\s+(?:vpa\s+)?([A-Za-z][^;]{1,50}?)${end}`, 'i'), new RegExp(String.raw`\bby\s+([A-Za-z][^;]{1,40}?)${end}`, 'i')]
  let name = ''
  for (const t of tries) {
    const hit = flat.match(t)?.[1]
    if (!hit || /\b(a\/c|acct|account)\b/i.test(hit)) continue
    const clean = nameIn(hit) || nameIn(hit.split('@')[0])
    if (clean) {
      name = clean
      break
    }
  }
  const amount = (spent ? -1 : 1) * paise(money)
  const who = name || (spent ? 'Payment' : 'Money in')
  // The message knows more than the name: "ATM withdrawal", "salary credited".
  const kind = payeeOf(flat, amount).category
  const told = sorted(who, amount, own)
  // Two plain names and no shop: a person.
  if (spent && name && told.category === 'other' && payeeOf(`UPI-${name}`, amount).category === 'people') told.category = 'people'
  return { ...told, category: kind === 'cash' || (!spent && kind === 'salary') ? kind : told.category, date: dayIn(flat, today) ?? today, amount, message: true }
}

const MONTH = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec'

/** Reads what was typed. Null until there is an amount in it. */
export function readQuick(text: string, today: string, own: Record<string, CategoryId> = {}): Draft | null {
  const message = readMessage(text, today, own)
  if (message) return message.amount && Math.abs(message.amount) <= MOST ? message : null
  let rest = ` ${text.replace(/\s+/g, ' ').trim()} `
  let date = today
  const take = (pattern: RegExp, dayFrom: (m: RegExpMatchArray) => string | null) => {
    const m = rest.match(pattern)
    const day = m ? dayFrom(m) : null
    if (!m || !day) return
    date = day
    rest = rest.replace(m[0], ' ')
  }
  const past = (day: string | null): string | null => (day === null ? null : day <= today ? day : `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`)
  const year = Number(today.slice(0, 4))
  take(/\s(?:on )?(today|yesterday|day before yesterday)\s/i, (m) => addDays(today, /^today/i.test(m[1]) ? 0 : /^day/i.test(m[1]) ? -2 : -1))
  take(new RegExp(String.raw`\s(?:on )?(\d{1,2})(?:st|nd|rd|th)? ?(${MONTH})[a-z]*\s`, 'i'), (m) => past(parseDate(`${m[1]} ${m[2]}`, year)))
  take(/\s(?:on )?(\d{1,2}\/\d{1,2}(?:\/(?:\d{4}|\d{2}))?)\s/, (m) => past(parseDate(m[1].split('/').length === 2 ? `${m[1]}/${year}` : m[1])))

  const money = rest.match(/\s([+-])?\s?(?:₹|rs\.?|inr)?\s?(\d[\d,]*(?:\.\d{1,2})?)\s?(k|lakhs?|l)?(?:\/-)?(?=\s)/i)
  if (!money) return null
  const size = paise(money[2], money[3])
  if (!size || size > MOST) return null
  rest = rest.replace(money[0], ' ')
  const label = rest.replace(/\s(for|on|at|to|paid|spent|rs\.?)(?=\s)/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
  const came = money[1] === '+' || /\b(received|got|salary|refund|cashback|stipend)\b/i.test(label)
  const name = label ? label[0].toUpperCase() + label.slice(1) : ''
  const amount = came ? size : -size
  return { ...sorted(name || (came ? 'Money in' : 'Payment'), amount, own), date, amount, message: false }
}

/** Whether a day falls in the month `today` is in. */
export const isThisMonth = (day: string, today: string): boolean => monthOf(day) === monthOf(today)
