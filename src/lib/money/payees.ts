// Who a payment went to, and what kind of payment it was, from the bank's own
// words. Banks string these together ("UPI-SWIGGY-SWIGGY@YBL-YESB0YBLUPI-..."):
// the name is what is left once the codes are taken away.

import { REGIONS, type RegionId } from './region'
import { usPayeeOf } from './us/payees'

export type CategoryId =
  | 'salary' | 'interest' | 'income'
  | 'food' | 'groceries' | 'transport' | 'shopping' | 'fun' | 'health' | 'people' | 'cash' | 'other'
  | 'home' | 'bills' | 'subscriptions' | 'travel' | 'card' | 'loan' | 'insurance' | 'charges'
  | 'invested' | 'moved'

/**
 * in: money that came in. everyday: what a daily limit is about. planned:
 * bills, rent and trips, decided ahead. invested: still yours. moved: between
 * your own accounts, so neither in nor out.
 */
export type Group = 'in' | 'everyday' | 'planned' | 'invested' | 'moved'

export interface Category {
  id: CategoryId
  name: string
  group: Group
}

export const CATEGORIES: Category[] = [
  { id: 'food', name: 'Eating out', group: 'everyday' },
  { id: 'groceries', name: 'Groceries', group: 'everyday' },
  { id: 'transport', name: 'Getting around', group: 'everyday' },
  { id: 'shopping', name: 'Shopping', group: 'everyday' },
  { id: 'fun', name: 'Going out', group: 'everyday' },
  { id: 'health', name: 'Health', group: 'everyday' },
  { id: 'people', name: 'People', group: 'everyday' },
  { id: 'cash', name: 'Cash', group: 'everyday' },
  { id: 'other', name: 'Everything else', group: 'everyday' },
  { id: 'home', name: 'Rent and home', group: 'planned' },
  { id: 'bills', name: 'Bills and recharges', group: 'planned' },
  { id: 'subscriptions', name: 'Subscriptions', group: 'planned' },
  { id: 'travel', name: 'Travel', group: 'planned' },
  { id: 'card', name: 'Card bills', group: 'planned' },
  { id: 'loan', name: 'Loans', group: 'planned' },
  { id: 'insurance', name: 'Insurance', group: 'planned' },
  { id: 'charges', name: 'Bank charges and tax', group: 'planned' },
  { id: 'invested', name: 'Invested', group: 'invested' },
  { id: 'moved', name: 'Between your accounts', group: 'moved' },
  { id: 'salary', name: 'Salary', group: 'in' },
  { id: 'interest', name: 'Interest and dividends', group: 'in' },
  { id: 'income', name: 'Other money in', group: 'in' },
]
const byId = new Map(CATEGORIES.map((c) => [c.id, c]))
export const categoryOf = (id: CategoryId): Category => byId.get(id)!
/** What a page calls it: "Salary" in India, "Paychecks" in the US. */
export const categoryName = (id: CategoryId, region: RegionId = 'in'): string => REGIONS[region].categories[id] ?? categoryOf(id).name
export const isCategory = (id: unknown): id is CategoryId => typeof id === 'string' && byId.has(id as CategoryId)

export interface Payee {
  /** Groups payments to the same place; what a changed category sticks to. */
  key: string
  name: string
  category: CategoryId
}

/** Places most Indian statements name: how to spot them, what to call them, what they are. Order matters: the first match wins. */
const KNOWN: [RegExp, string, CategoryId][] = [
  // Paid to a card, before the bank names below are read as anything else.
  [/\bcred\b|cred\.?club|dreamplug/i, 'Card bill on CRED', 'card'],
  [/credit ?card|\bcc ?(bill|payment|pymt)|autopay si|\bsi-?tad\b|billdesk.*card|\bsbi ?cards?\b|amex|american express/i, 'Card bill', 'card'],
  // Investing
  [/zerodha/i, 'Zerodha', 'invested'],
  [/groww|nextbillion/i, 'Groww', 'invested'],
  [/upstox|rksv/i, 'Upstox', 'invested'],
  [/indmoney|finzoom/i, 'INDmoney', 'invested'],
  [/kuvera|arevuk/i, 'Kuvera', 'invested'],
  [/paytm ?money/i, 'Paytm Money', 'invested'],
  [/angel ?(one|broking)/i, 'Angel One', 'invested'],
  [/indian clearing corp|\biccl\b|bse ?star|bsestarmf/i, 'Mutual fund SIP', 'invested'],
  [/mutual ?fund|\bsip\b|\bmf ?(sip|purchase)|\bnps\b|protean|\bppf\b|\bepf\b|sukanya|\brd inst|recurring dep|fixed dep|\bfd (through|booking|created)/i, '', 'invested'],
  // Eating out
  [/swiggy.*instamart|instamart/i, 'Swiggy Instamart', 'groceries'],
  [/swiggy/i, 'Swiggy', 'food'],
  [/zomato/i, 'Zomato', 'food'],
  [/starbucks/i, 'Starbucks', 'food'],
  [/third ?wave/i, 'Third Wave Coffee', 'food'],
  [/blue ?tokai/i, 'Blue Tokai', 'food'],
  [/chaayos/i, 'Chaayos', 'food'],
  [/mcdonald/i, "McDonald's", 'food'],
  [/domino|jubilant food/i, "Domino's", 'food'],
  [/haldiram/i, "Haldiram's", 'food'],
  [/\bkfc\b/i, 'KFC', 'food'],
  // Groceries
  [/blinkit|grofers/i, 'Blinkit', 'groceries'],
  [/zepto|kiranakart/i, 'Zepto', 'groceries'],
  [/big ?basket|bbnow|bbdaily/i, 'BigBasket', 'groceries'],
  [/\bdmart|avenue supermart/i, 'DMart', 'groceries'],
  [/licious/i, 'Licious', 'groceries'],
  [/country ?delight/i, 'Country Delight', 'groceries'],
  [/reliance (fresh|smart|retail)|jiomart/i, 'Reliance Smart', 'groceries'],
  // Getting around
  [/\buber/i, 'Uber', 'transport'],
  [/\bola\b|olacabs|ani tech/i, 'Ola', 'transport'],
  [/rapido|roppen/i, 'Rapido', 'transport'],
  [/namma ?yatri|juspay.*yatri/i, 'Namma Yatri', 'transport'],
  [/\bmetro\b|dmrc|bmrcl|\bmmrc/i, 'Metro', 'transport'],
  [/fastag|netc\b/i, 'FASTag', 'transport'],
  [/indian ?oil|\biocl\b|\bhpcl\b|hindustan petro|\bbpcl\b|bharat petro|petrol|fuel|filling station/i, 'Fuel', 'transport'],
  // Travel
  [/make ?my ?trip|\bmmt\b(?!\/)/i, 'MakeMyTrip', 'travel'],
  [/goibibo/i, 'Goibibo', 'travel'],
  [/cleartrip/i, 'Cleartrip', 'travel'],
  [/ixigo|le travenues/i, 'ixigo', 'travel'],
  [/easemytrip/i, 'EaseMyTrip', 'travel'],
  [/\bindigo\b|interglobe/i, 'IndiGo', 'travel'],
  [/air ?india/i, 'Air India', 'travel'],
  [/vistara/i, 'Vistara', 'travel'],
  [/akasa/i, 'Akasa Air', 'travel'],
  [/irctc/i, 'IRCTC', 'travel'],
  [/redbus/i, 'redBus', 'travel'],
  [/air ?bnb/i, 'Airbnb', 'travel'],
  [/booking\.com|agoda/i, 'Hotel booking', 'travel'],
  [/\boyo\b|oravel/i, 'OYO', 'travel'],
  [/airlines?|airways|\bhotels?\b|resort|visa ?(fee|application)|vfs global/i, '', 'travel'],
  // Subscriptions
  [/netflix/i, 'Netflix', 'subscriptions'],
  [/spotify/i, 'Spotify', 'subscriptions'],
  [/hotstar|jiocinema|jiostar/i, 'JioHotstar', 'subscriptions'],
  [/amazon ?prime|primevideo|prime video/i, 'Amazon Prime', 'subscriptions'],
  [/youtube|google ?(play|one|storage)/i, 'Google', 'subscriptions'],
  [/apple ?(services|media|com ?bill|\.com\/bill)|itunes/i, 'Apple', 'subscriptions'],
  [/openai|chatgpt/i, 'ChatGPT', 'subscriptions'],
  [/anthropic|claude\.ai/i, 'Claude', 'subscriptions'],
  [/cult\.?fit|curefit/i, 'Cult', 'health'],
  // Shopping
  [/amazon|\bamzn/i, 'Amazon', 'shopping'],
  [/flipkart/i, 'Flipkart', 'shopping'],
  [/myntra/i, 'Myntra', 'shopping'],
  [/\bajio\b/i, 'AJIO', 'shopping'],
  [/nykaa/i, 'Nykaa', 'shopping'],
  [/meesho/i, 'Meesho', 'shopping'],
  [/\bikea\b/i, 'IKEA', 'shopping'],
  [/decathlon/i, 'Decathlon', 'shopping'],
  [/croma\b|infiniti retail/i, 'Croma', 'shopping'],
  [/uniqlo/i, 'Uniqlo', 'shopping'],
  [/\bzara\b|\bh ?& ?m\b|westside|\bzudio|lifestyle/i, '', 'shopping'],
  // Going out
  [/book ?my ?show|bigtree/i, 'BookMyShow', 'fun'],
  [/\bpvr\b|\binox\b/i, 'PVR INOX', 'fun'],
  [/district\b|insider\.in/i, 'District', 'fun'],
  // Health
  [/apollo/i, 'Apollo', 'health'],
  [/pharmeasy|1mg|netmeds|medplus|pharmac|chemist|medical|hospital|clinic|diagnost|dental|practo/i, '', 'health'],
  // Bills and home
  [/airtel/i, 'Airtel', 'bills'],
  [/\bjio\b|reliance jio/i, 'Jio', 'bills'],
  [/vodafone|\bvi\b(?= |$)/i, 'Vi', 'bills'],
  [/act ?(fibernet|broadband|corp)|atria conv|hathway|tata ?(play|sky)/i, '', 'bills'],
  [/bescom|tata power|adani elec|\bbses\b|msedcl|mahavitaran|tangedco|electricity|\bigl\b|mahanagar gas|indane|water board|bwssb|\bbbps\b|recharge/i, '', 'bills'],
  [/no ?broker|\brent\b|housing society|maintenance|urban ?(company|clap)/i, '', 'home'],
  [/\bemi\b|\bloan\b|bajaj fin|home credit/i, '', 'loan'],
  [/\blic\b|insurance|policybazaar|\backo\b|\bdigit\b|star health|hdfc ?life|max ?life|premium/i, '', 'insurance'],
  [/\bcharges?\b|\bchrg|\bchgs?\b|\bgst\b|\bfee\b|\btds\b|income ?tax|min bal|debit card annual|sms alert/i, '', 'charges'],
  // Groceries and food by the shop's kind
  [/kirana|super ?market|provision|dairy|vegetable|fruits?\b|mart\b|general store/i, '', 'groceries'],
  [/restaurant|cafe\b|café|coffee|bakery|\bfoods?\b|kitchen|dhaba|biryani|pizza|burger|sweets|\btea\b|\bbar\b|brew/i, '', 'food'],
]

const NOISE = new Set(
  'upi dr cr d c p2m p2a p2p p2v mob mb ib inb neft imps rtgs ach nach ecs ecom pos pur purchase tpt vps visa rupay mastercard master payment pay paid payments paymentfromphone collect bil onl mmt sent in out by to from transfer tfr trf credit debit via using ref no remarks na null intent mandate autopay request oth others self phone phonepe gpay google googlepay paytm bhim razorpay payu billdesk ccavenue cashfree easebuzz pine labs atw atm nwd eaw wdl cash withdrawal wdr bank ltd limited pvt private india txn id utr the of and for at on si chq cheque clg clearing ft int achd achc rev reversal refund bulk posting'.split(' '),
)
const BANK_NAME = /^(hdfc|icici|sbi|axis|kotak|yes|idfc|indusind|rbl|bob|pnb|citi|hsbc|federal|canara|union|indian|au|idbi|dbs|paytm|airtel|fino|state|punjab|baroda|standard|bandhan|jupiter|slice)(\s+(mahindra|first|national|chartered|payments?|small|finance|of|india|bank|ltd|limited|b))*$/i
const BANK_CODE = /^(hdfc|icic|sbin|utib|kkbk|idfb|indb|yesb|barb|punb|ubin|cnrb|fdrl|ratn|idib|bkid|aubl|ibkl|citi|hsbc|scbl|airp|pytm|nspb|dbss|jaka|kvbl|sibl|tmbl|uco|mahb|cbin|ioba|psib|jios|finf|esfb|ujvn|bdbl)$/i

const titled = (t: string): string =>
  t
    .toLowerCase()
    .replace(/(^|[\s&(/.-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/\b(Pvt|Private|Ltd|Limited|Llp|Opc|Technologies India|India)\b\.?/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** The name inside a narration, once the codes, banks and reference numbers are gone. */
export function nameIn(text: string): string {
  const flat = text.replace(/\b[\dX*]{4,}[X*]{2,}[\dX*]*\b/gi, '/').replace(/\s+/g, ' ')
  let handle = ''
  const parts = flat.split(/\s*[/|:]\s*|\s*-\s*|\s{2,}/)
  const names: string[] = []
  for (const raw of parts) {
    const part = raw.trim()
    if (!part) continue
    if (part.includes('@')) {
      handle ||= part.split('@')[0]
      continue
    }
    if (/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(part) || BANK_NAME.test(part) || BANK_CODE.test(part)) continue
    const words = part.split(' ').filter((w) => !NOISE.has(w.toLowerCase().replace(/[^a-z0-9]/gi, '')) && (w.match(/\d/g)?.length ?? 0) < 4)
    const name = words.join(' ').replace(/^[^A-Za-z]+|[^A-Za-z0-9.)]+$/g, '')
    if ((name.match(/[A-Za-z]/g)?.length ?? 0) >= 3) names.push(name)
  }
  const best = names[0] ?? handle.replace(/[._\d]+/g, ' ').trim()
  return titled(best).slice(0, 40)
}

const PERSON = /\bP2A\b|\bIMPS\b|\bTPT\b|UPI/i
/** Two or three plain words with nothing that sounds like a business. */
const looksLikePerson = (name: string): boolean => /^[A-Z][a-z]+(\s[A-Z][a-z]*){1,3}$/.test(name) && !/(store|shop|mart|trader|enterprise|service|agency|hotel|studio|salon|tech|solution|centre|center|works|motors|garage|foods?|express|online|retail|india|global|labs?|media|school|academy|society|trust|foundation|corp|company)/i.test(name)

/** Reads one row: whom it was with, and the kind of payment. `amount` in paise, negative out. `card`: a row of a credit card's own list. */
export function payeeOf(text: string, amount: number, region: RegionId = 'in', card = false): Payee {
  if (region === 'us') return usPayeeOf(text, amount, card)
  const out = amount < 0
  const make = (name: string, category: CategoryId): Payee => ({ key: `${name.toUpperCase()}${out ? '' : '+'}`, name, category })

  if (!out) {
    if (/salary|\bsal\b|payroll|stipend/i.test(text)) return make(nameIn(text.replace(/salary|\bsal\b|payroll/gi, '')) || 'Salary', 'salary')
    if (/\bint(erest)?\b.*(paid|pd|credit|cap)|credit interest|int\.?pd|\bdividend\b|\bdiv\b/i.test(text)) return make(/div/i.test(text) ? nameIn(text.replace(/\bdiv(idend)?\b/gi, '')) || 'Dividend' : 'Interest', 'interest')
  } else if (/\b(atm|atw|nwd|eaw|cash wdl|cash withdrawal|cwdr)\b/i.test(text)) return make('Cash withdrawal', 'cash')

  for (const [pattern, name, category] of KNOWN) {
    if (!pattern.test(text)) continue
    if (!out && category === 'card') continue
    return make(name || nameIn(text) || categoryOf(category).name, category)
  }
  const name = nameIn(text)
  if (!out) return make(name || 'Money in', 'income')
  if (name && PERSON.test(text) && looksLikePerson(name) && !/P2M/i.test(text)) return make(name, 'people')
  return make(name || 'Unnamed payment', 'other')
}
