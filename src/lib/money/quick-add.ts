// A payment typed in a few words ("450 lunch", "1.2k shoes yesterday"), or the
// text message a bank sends about one, turned into a payment. Pure. Nothing
// from the message is kept except who, how much, which day and what kind.

import { addDays, monthOf, parseDate } from './dates'
import type { RegionId } from './region'
import { usNameIn } from './us/payees'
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

/** What Americans say for what the list above does not have. Looked through first. */
const US_WORDS: [RegExp, CategoryId][] = [
  [/\b(paycheck|paid by work|direct deposit)\b/i, 'salary'],
  [/\b(401\(?k\)?|ira|hsa|529|brokerage|index funds?|stocks?)\b/i, 'invested'],
  [/\b(takeout|take-?out|tacos?|burrito|sushi|ramen|bagels?|donuts?|sandwich|salad|happy hour|wings)\b/i, 'food'],
  [/\b(gas|subway|lyft|uber|train|toll|car wash|oil change)\b(?! bill)/i, 'transport'],
  [/\b(airbnb|motel|road trip|vacation|rental car)\b/i, 'travel'],
  [/\b(copay|therapy|therapist|prescription|dentist|urgent care|nails)\b/i, 'health'],
  [/\b(mortgage|hoa|cleaner|lawn|handyman)\b/i, 'home'],
  [/\b(electric|utilities|cell phone|cable|trash|gas bill)\b/i, 'bills'],
  [/\b(student loan|car payment)\b/i, 'loan'],
  [/\b(sneakers|pants|sweater|toys?)\b/i, 'shopping'],
]

/** "11/3", "11/3/26", "Nov 3", "November 3, 2026". */
function parseMonthFirst(text: string, year?: number): string | null {
  const n = text.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?$/)
  if (n) return n[3] || year ? parseDate(`${n[2]}/${n[1]}/${n[3] ?? year}`) : null
  const m = text.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/)
  return m ? parseDate(`${m[2]} ${m[1]}${m[3] ? ` ${m[3]}` : ''}`, year) : null
}

const wordFor = (text: string, region: RegionId): CategoryId | null => (region === 'us' ? [...US_WORDS, ...WORDS] : WORDS).find(([w]) => w.test(text))?.[1] ?? null
const isIn = (id: CategoryId): boolean => categoryOf(id).group === 'in'

/** The key a category choice sticks to: the same one a statement's payment to that place gets. */
export const typedKey = (name: string, amount: number): string => `${name.toUpperCase()}${amount < 0 ? '' : '+'}`

/** Who it was with and what kind it is; the visitor's own choice for that place comes first. */
function sorted(name: string, amount: number, own: Record<string, CategoryId>, region: RegionId): { name: string; category: CategoryId } {
  const known = payeeOf(name, amount, region)
  const named = known.category !== 'other' && known.category !== 'income' && known.category !== 'people'
  const word = wordFor(name, region)
  const guess = named && known.category !== 'bills' ? known.category : (word ?? (named ? known.category : amount < 0 ? 'other' : 'income'))
  const category = amount < 0 ? (isIn(guess) ? 'other' : guess) : isIn(guess) ? guess : 'income'
  // "Swiggy" is spelled the way a statement spells it; "team lunch" stays as typed.
  const shown = named && known.name.toLowerCase().replace(/\W/g, '') === name.toLowerCase().replace(/\W/g, '') ? known.name : name
  return { name: shown, category: own[typedKey(shown, amount)] ?? category }
}

const paise = (digits: string, unit = ''): number => Math.round(Number(digits.replace(/,/g, '')) * (/^k$/i.test(unit) ? 1000 : /^l/i.test(unit) ? 100_000 : 1) * 100)
const MOST = 100_00_00_000_00

const OUT = /\b(debited|sent|spent|paid|withdrawn|purchase|transferred|deducted|debit)\b/i
/** "You made a $12.40 transaction with SHOP", "Your $12.40 transaction at SHOP". */
const US_OUT = /\b(transaction|charge|charged|sent|spent|paid|withdrawn|withdrawal|purchase|payment|debit)\b/i
const IN = /\b(credited|received|deposited|credit)\b/i
const US_MONEY = /\$\s*([\d,]+(?:\.\d{1,2})?)/
const MONEY = /(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)/i

/** The day a message is about, never later than today. */
function dayIn(text: string, today: string, region: RegionId): string | null {
  if (region === 'us') {
    const found = text.match(/\b\d{1,2}\/\d{1,2}\/(?:\d{4}|\d{2})\b|\b[A-Z][a-z]{2,8}\.? \d{1,2},? \d{4}\b/)?.[0]
    const on = found ? parseMonthFirst(found) : null
    return on && on <= today ? on : null
  }
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1]
  const other = text.match(/\b\d{1,2}[/-]\d{1,2}[/-](?:\d{4}|\d{2})\b|\b\d{1,2}[\s-]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s-]?(?:\d{4}|\d{2})\b/i)?.[0]
  const day = iso ?? (other ? parseDate(other) : null)
  return day && day <= today ? day : null
}

/** A bank's own text message about a payment. Null when it is not one. */
function readMessage(text: string, today: string, own: Record<string, CategoryId>, region: RegionId): Draft | null {
  const flat = text.replace(/\s+/g, ' ').trim()
  const [out, came] = [flat.search(region === 'us' ? US_OUT : OUT), flat.search(IN)]
  if ((out < 0 && came < 0) || flat.length < 30) return null
  const us = region === 'us'
  const money = us ? flat.match(US_MONEY)?.[1] : flat.match(MONEY)?.[1] ?? flat.match(/(?:debited|credited)\s+(?:by|with|for)\s+([\d,]+(?:\.\d{1,2})?)/i)?.[1]
  if (!money || !paise(money)) return null
  // "Acct debited for Rs 450; SWIGGY credited": the first word is about the reader's own account.
  const spent = out >= 0 && (came < 0 || out < came)
  const end = String.raw`(?=\s+(?:on|ref(?:no)?|upi|via|dated?|at|avl|bal|not|if|call|thru|through|for|\(|info)\b|\s*[.;,(]\s|\s*[.;,(]?$|\s+\()`
  const tries = spent
    ? [...(us ? [new RegExp(String.raw`\b(?:with|at)\s+([A-Za-z][^;]{1,40}?)${end}`, 'i')] : []), /;\s*([^;.]{2,40}?)\s+credited/i, /\bUPI\/P2[AMP]\/\d+\/([^/\n]{2,40}?)(?=\s*(?:\/|not you|$))/i, new RegExp(String.raw`\bat\s+([A-Za-z][^;]{1,40}?)${end}`, 'i'), new RegExp(String.raw`\b(?:trf to|transferred to|to)\s+(?:vpa\s+)?([A-Za-z][^;]{1,50}?)${end}`, 'i')]
    : [new RegExp(String.raw`\bfrom\s+(?:vpa\s+)?([A-Za-z][^;]{1,50}?)${end}`, 'i'), new RegExp(String.raw`\bby\s+([A-Za-z][^;]{1,40}?)${end}`, 'i')]
  let name = ''
  for (const t of tries) {
    const hit = flat.match(t)?.[1]
    if (!hit || /\b(a\/c|acct|account)\b/i.test(hit)) continue
    const clean = us ? usNameIn(hit) : nameIn(hit) || nameIn(hit.split('@')[0])
    if (clean) {
      name = clean
      break
    }
  }
  const amount = (spent ? -1 : 1) * paise(money)
  const who = name || (spent ? 'Payment' : 'Money in')
  // The message knows more than the name: "ATM withdrawal", "salary credited".
  const kind = payeeOf(flat, amount, region).category
  const told = sorted(who, amount, own, region)
  // Two plain names and no shop: a person.
  if (!us && spent && name && told.category === 'other' && payeeOf(`UPI-${name}`, amount).category === 'people') told.category = 'people'
  return { ...told, category: kind === 'cash' || (!spent && kind === 'salary') ? kind : told.category, date: dayIn(flat, today, region) ?? today, amount, message: true }
}

const MONTH = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec'

/** Reads what was typed. Null until there is an amount in it. */
export function readQuick(text: string, today: string, own: Record<string, CategoryId> = {}, region: RegionId = 'in'): Draft | null {
  const message = readMessage(text, today, own, region)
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
  if (region === 'us') {
    take(new RegExp(String.raw`\s(?:on )?((?:${MONTH})[a-z]*\.? \d{1,2}(?:st|nd|rd|th)?(?:,? \d{4})?)\s`, 'i'), (m) => past(parseMonthFirst(m[1], year)))
    take(/\s(?:on )?(\d{1,2}\/\d{1,2}(?:\/(?:\d{4}|\d{2}))?)\s/, (m) => past(parseMonthFirst(m[1], year)))
  } else {
    take(new RegExp(String.raw`\s(?:on )?(\d{1,2})(?:st|nd|rd|th)? ?(${MONTH})[a-z]*\s`, 'i'), (m) => past(parseDate(`${m[1]} ${m[2]}`, year)))
    take(/\s(?:on )?(\d{1,2}\/\d{1,2}(?:\/(?:\d{4}|\d{2}))?)\s/, (m) => past(parseDate(m[1].split('/').length === 2 ? `${m[1]}/${year}` : m[1])))
  }

  const money = rest.match(/\s([+-])?\s?(?:₹|\$|rs\.?|inr)?\s?(\d[\d,]*(?:\.\d{1,2})?)\s?(k|lakhs?|l)?(?:\/-)?(?=\s)/i)
  if (!money) return null
  const size = paise(money[2], money[3])
  if (!size || size > MOST) return null
  rest = rest.replace(money[0], ' ')
  const label = rest.replace(/\s(for|on|at|to|paid|spent|rs\.?)(?=\s)/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
  const came = money[1] === '+' || /\b(received|got|salary|paycheck|refund|cashback|stipend)\b/i.test(label)
  const name = label ? label[0].toUpperCase() + label.slice(1) : ''
  const amount = came ? size : -size
  return { ...sorted(name || (came ? 'Money in' : 'Payment'), amount, own, region), date, amount, message: false }
}

/** Whether a day falls in the month `today` is in. */
export const isThisMonth = (day: string, today: string): boolean => monthOf(day) === monthOf(today)
