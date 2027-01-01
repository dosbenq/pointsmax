// Who an American payment went to, and what kind it was. Cards print
// "SQ *BLUE DOOR COFFEE AUSTIN TX", banks "ZELLE PAYMENT TO JO SMITH": the
// name is what is left once the codes and the place are taken away.

import { categoryOf, type CategoryId, type Payee } from '../payees'
import { placeAtEnd } from './cities'

/** Places most American statements name. The first match wins. */
const KNOWN: [RegExp, string, CategoryId][] = [
  // Paid to a card
  [/credit ?c(a?r)?d.*(pay|pmt|auto|epay)|(pay|pmt|auto ?pay|epay).*credit ?c(a?r)?d|payment to .*card|card ?member serv|amex ?epayment|american express.*(pmt|payment|ach)|discover.*e-?payment|citi ?(card|autopay).*(pay|online|pmt|autopay)|capital one.*(pmt|crcardpmt|mobile pay|autopay)|applecard ?gsbank|chase card|barclaycard|bk of amer.*visa|crcardpmt/i, 'Card payment', 'card'],
  // Investing
  [/fidelity|fid bkg/i, 'Fidelity', 'invested'],
  [/schwab/i, 'Charles Schwab', 'invested'],
  [/vanguard/i, 'Vanguard', 'invested'],
  [/robinhood/i, 'Robinhood', 'invested'],
  [/e\*?trade/i, 'E*TRADE', 'invested'],
  [/betterment/i, 'Betterment', 'invested'],
  [/wealthfront/i, 'Wealthfront', 'invested'],
  [/\bacorns\b/i, 'Acorns', 'invested'],
  [/webull/i, 'Webull', 'invested'],
  [/coinbase/i, 'Coinbase', 'invested'],
  [/treasury ?direct/i, 'TreasuryDirect', 'invested'],
  [/merrill (edge|lynch)/i, 'Merrill', 'invested'],
  [/m1 finance/i, 'M1 Finance', 'invested'],
  [/\b(roth|ira contribution|529 plan|brokerage)\b/i, '', 'invested'],
  // Eating out
  [/uber ?\*? ?eats/i, 'Uber Eats', 'food'],
  [/doordash|dd \*/i, 'DoorDash', 'food'],
  [/grubhub/i, 'Grubhub', 'food'],
  [/starbucks/i, 'Starbucks', 'food'],
  [/dunkin/i, "Dunkin'", 'food'],
  [/mcdonald/i, "McDonald's", 'food'],
  [/chipotle/i, 'Chipotle', 'food'],
  [/chick-?fil/i, 'Chick-fil-A', 'food'],
  [/sweetgreen/i, 'Sweetgreen', 'food'],
  [/panera/i, 'Panera Bread', 'food'],
  [/shake ?shack/i, 'Shake Shack', 'food'],
  [/\bsubway\b(?!.*(mta|nyct))/i, 'Subway', 'food'],
  [/taco bell/i, 'Taco Bell', 'food'],
  [/wendy'?s/i, "Wendy's", 'food'],
  // Groceries
  [/instacart/i, 'Instacart', 'groceries'],
  [/whole ?foods|wholefds/i, 'Whole Foods', 'groceries'],
  [/trader joe/i, "Trader Joe's", 'groceries'],
  [/amazon ?fresh|amzn ?fresh/i, 'Amazon Fresh', 'groceries'],
  [/kroger/i, 'Kroger', 'groceries'],
  [/safeway/i, 'Safeway', 'groceries'],
  [/publix/i, 'Publix', 'groceries'],
  [/\baldi\b/i, 'Aldi', 'groceries'],
  [/wegmans/i, 'Wegmans', 'groceries'],
  [/h-?e-?b\b(?= |#|$)/i, 'H-E-B', 'groceries'],
  [/\bcostco gas/i, 'Costco Gas', 'transport'],
  [/costco/i, 'Costco', 'groceries'],
  [/sam'?s ?club/i, "Sam's Club", 'groceries'],
  [/stop ?& ?shop|shoprite|albertsons|food lion|sprouts|\bvons\b|ralphs|meijer|hannaford|harris teeter|giant food|\blidl\b/i, '', 'groceries'],
  // Getting around
  [/\buber\b/i, 'Uber', 'transport'],
  [/\blyft\b/i, 'Lyft', 'transport'],
  [/\bmta\b|nyct|omny/i, 'MTA', 'transport'],
  [/\bbart\b|clipper|wmata|metro ?card|\bcta\b ?(vent|ride)|\bmbta\b|septa|caltrain|nj ?transit|\blirr\b|metra\b/i, '', 'transport'],
  [/e-?z ?pass|fastrak|sunpass|txtag|toll/i, 'Tolls', 'transport'],
  [/\bshell\b|exxon|chevron|\bmobil\b|\bbp#?|\bbp\b|sunoco|\b76 ?-|valero|marathon petro|speedway|\bwawa\b|quiktrip|\bqt \d|circle k|\bcitgo\b|phillips 66|\bgas station/i, 'Gas', 'transport'],
  [/parkmobile|spothero|parking/i, 'Parking', 'transport'],
  [/tesla.*supercharg|chargepoint|electrify america|evgo/i, 'EV charging', 'transport'],
  // Travel
  [/\bdelta\b(?! dental)/i, 'Delta', 'travel'],
  [/united ?(airlines|air|\d{6,})/i, 'United', 'travel'],
  [/american ?air/i, 'American Airlines', 'travel'],
  [/southwes/i, 'Southwest', 'travel'],
  [/jetblue/i, 'JetBlue', 'travel'],
  [/alaska ?air/i, 'Alaska Airlines', 'travel'],
  [/spirit air|frontier (air|ai)/i, '', 'travel'],
  [/amtrak/i, 'Amtrak', 'travel'],
  [/air ?bnb/i, 'Airbnb', 'travel'],
  [/\bvrbo\b/i, 'Vrbo', 'travel'],
  [/expedia/i, 'Expedia', 'travel'],
  [/booking\.com|hotels\.com|priceline|\bkayak\b/i, 'Hotel booking', 'travel'],
  [/marriott|hilton|hyatt|sheraton|westin|holiday inn|hampton inn|best western/i, '', 'travel'],
  [/hertz|\bavis\b|enterprise rent|national car|\balamo\b|\bturo\b/i, 'Car rental', 'travel'],
  [/airlines?|airways|\bhotels?\b|resort|\binn\b|tsa pre|global entry/i, '', 'travel'],
  // Subscriptions
  [/netflix/i, 'Netflix', 'subscriptions'],
  [/spotify/i, 'Spotify', 'subscriptions'],
  [/\bhulu\b/i, 'Hulu', 'subscriptions'],
  [/disney ?(plus|\+)/i, 'Disney+', 'subscriptions'],
  [/hbo ?max|\bmax\.com|help\.max/i, 'HBO Max', 'subscriptions'],
  [/peacock/i, 'Peacock', 'subscriptions'],
  [/paramount ?(plus|\+)/i, 'Paramount+', 'subscriptions'],
  [/amazon ?prime|prime video/i, 'Amazon Prime', 'subscriptions'],
  [/youtube|google ?\*|google (one|storage)/i, 'Google', 'subscriptions'],
  [/apple\.com\/bill|itunes/i, 'Apple', 'subscriptions'],
  [/openai|chatgpt/i, 'ChatGPT', 'subscriptions'],
  [/anthropic|claude\.ai/i, 'Claude', 'subscriptions'],
  [/nytimes|ny times|wsj|washington ?post|audible|adobe|dropbox|icloud|substack|patreon/i, '', 'subscriptions'],
  [/planet fit|equinox|la fitness|24 hour fitness|peloton|classpass|orangetheory|crunch fit|\bymca\b|\bgym\b/i, '', 'health'],
  // Shopping
  [/amazon|\bamzn/i, 'Amazon', 'shopping'],
  [/wal-?mart|wm supercenter/i, 'Walmart', 'shopping'],
  [/\btarget\b/i, 'Target', 'shopping'],
  [/best ?buy/i, 'Best Buy', 'shopping'],
  [/home depot/i, 'The Home Depot', 'home'],
  [/\blowe'?s\b/i, "Lowe's", 'home'],
  [/\bikea\b/i, 'IKEA', 'home'],
  [/wayfair/i, 'Wayfair', 'home'],
  [/apple store/i, 'Apple Store', 'shopping'],
  [/\betsy\b|\bebay\b|nordstrom|macy'?s|\bt\.?j\.? ?maxx|marshalls|old navy|\bgap\b|uniqlo|\bzara\b|\bh ?& ?m\b|sephora|\bulta\b|\bnike\b|lululemon|\brei\b|barnes ?& ?noble/i, '', 'shopping'],
  // Going out
  [/\bamc\b|regal cinema|cinemark|fandango|alamo drafthouse/i, 'Movies', 'fun'],
  [/ticketmaster|stubhub|seatgeek|eventbrite|live nation/i, 'Tickets', 'fun'],
  [/steam ?games|nintendo|playstation|xbox/i, '', 'fun'],
  // Health
  [/\bcvs\b/i, 'CVS', 'health'],
  [/walgreens/i, 'Walgreens', 'health'],
  [/rite aid|pharmac|dental|dentist|medical|hospital|clinic|optical|vision|urgent care|labcorp|quest diag|physician|\bmd\b$/i, '', 'health'],
  // Home and bills
  [/mortgage|\bmtg\b|rocket mtg|mr\.? cooper/i, '', 'home'],
  [/\brent\b|apartments?|property m|\bhoa\b|homeowners assoc|rentcafe|zillow rental|\bbilt\b.*rent|home ?goods/i, '', 'home'],
  [/verizon/i, 'Verizon', 'bills'],
  [/\bat ?& ?t\b|\batt\*/i, 'AT&T', 'bills'],
  [/t-?mobile/i, 'T-Mobile', 'bills'],
  [/comcast|xfinity/i, 'Xfinity', 'bills'],
  [/spectrum/i, 'Spectrum', 'bills'],
  [/con ?ed(ison)?\b/i, 'Con Edison', 'bills'],
  [/pg ?& ?e|pacific gas/i, 'PG&E', 'bills'],
  [/duke ?energy|national grid|\bcomed\b|dominion energy|so cal ?(edison|gas)|\bsdge\b|eversource|xcel|georgia power|\bfpl\b|mint mobile|google fi|visible|cox comm|optimum|electric|\bwater (dept|dist|util|bill)|utilit|sewer|waste management/i, '', 'bills'],
  [/student ?l(oa)?n|nelnet|mohela|aidvantage|navient|sallie mae|dept ?(of)? ?ed(ucation)?\b/i, 'Student loan', 'loan'],
  [/\bloan\b|auto fin|toyota fin|honda fin|ford (motor )?credit|ally auto|affirm|klarna|afterpay/i, '', 'loan'],
  [/geico/i, 'GEICO', 'insurance'],
  [/state farm/i, 'State Farm', 'insurance'],
  [/progressive|allstate|liberty mutual|lemonade|metlife|insurance|\bins prem/i, '', 'insurance'],
  [/\birs\b|us ?treasury.*tax|usataxpymt|franchise tax|dept of (rev|tax)|state tax|turbotax|h&r block/i, 'Taxes', 'charges'],
  [/\bfee\b|\bfees\b|interest charge|purchase interest|overdraft|service charge/i, '', 'charges'],
  // By the shop's kind
  [/grocer|super ?market|market\b|\bfarms?\b|produce|liquor|deli\b/i, '', 'groceries'],
  [/restaurant|cafe\b|café|coffee|espresso|roaster|bakery|bagel|kitchen|pizza|pizzeria|burger|taco|taqueria|sushi|ramen|noodle|grill|diner|bistro|\bbar\b|brew|tavern|\bpub\b|ice cream|donut|\bbbq\b|steakhouse|tst ?\*/i, '', 'food'],
]

const BEFORE = [
  /^(recurring |debit |check ?card |pos |visa |ach |online |card |mobile |bill |external |electronic |web |preauthorized |non-?pin )*(purchase|payment|withdrawal|debit|credit|deposit|checkcard|check ?card|pos|ach|pmt)s?( return)? (authorized )?(on )?(\d{2}\/\d{2}(\/\d{2,4})? |\d{4} )?(at |to |from )?/i,
  /^(sq|tst|sp|py|pp|paypal|in|ck|cke|ic|bt|fsp|dd|eb|ppl|zsk|wl|apl|aplpay|gglpay|toast|clover|shopify)\s?\*\s*/i,
  /^(aplpay|apple pay|gglpay|google pay|tst|sq|paypal inst xfer|paypal) /i,
  /^orig co name:\s*/i,
]
const NUMBERS = /\b(id|ref|conf|trace|trn|trans(action)?|web|ppd|ccd|tel|card|auth|seq)\s*(id|no|num(ber)?)?\s*[:#]+\s*\S*/gi
const SMALL = new Set(['and', 'of', 'the', 'for', 'at', 'on', 'in', 'by'])
const KEEP = new Set(['USA', 'BBQ', 'NYC', 'LA', 'UPS', 'USPS', 'DMV', 'ATM', 'ACH', 'CVS', 'YMCA', 'LLC', 'TV', 'AMC', 'ABC'])

const titled = (t: string): string =>
  t
    .split(' ')
    .map((w, i) => (KEEP.has(w.toUpperCase()) ? w.toUpperCase() : i && SMALL.has(w.toLowerCase()) ? w.toLowerCase() : w !== w.toUpperCase() && w !== w.toLowerCase() ? w : w.toLowerCase().replace(/(^|[&(/.-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())))
    .join(' ')

/** The name inside a line of a statement. */
export function usNameIn(text: string): string {
  let t = text.replace(/\s+/g, ' ').trim()
  for (const p of BEFORE) t = t.replace(p, '') || t
  t = placeAtEnd(t).rest
  t = t
    .replace(NUMBERS, ' ')
    .replace(/\b\+?1?[\s.-]?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, ' ')
    .replace(/#\s?\w*\d\w*/g, ' ')
    .replace(/\*\s?\w*\d\w*/g, ' ')
    .replace(/\b[A-Z]*\d[A-Z\d]{4,}\b/gi, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ')
    .replace(/\b(llc|inc|corp|co|ltd|store|stores|pos|debit|www\.|http\S*)\b\.?/gi, ' ')
    .replace(/\.com\b/gi, '')
    .replace(/\s\d{2,}(?=\s|$)/g, ' ')
    .replace(/[*#:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.)'!]+$/g, '')
  return titled(t).slice(0, 40).trim()
}

/** Someone paid through an app: "ZELLE PAYMENT TO JO SMITH JPM99A1B2". */
const PERSON = /\b(?:zelle|venmo|cash ?app|apple cash|popmoney)\b/i
const personIn = (text: string): string => {
  const named = text.match(/\b(?:to|from)\s+([A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){0,3})(?=\s+(?:\w*\d|on|conf|for|ref|id)|\s*[;,(]|\s*$)/i)?.[1]
  return named && !/^(chk|checking|sav|savings|my|acct)\b/i.test(named) ? titled(named) : ''
}

/** Between someone's own accounts, in the bank's words. */
const OWN = /\b(online|mobile|automatic|recurring|scheduled|internal|book|funds)? ?(transfer|xfer)\b.*\b(to|from)\b.*\b(sav|savings|chk|checking|mma|money market|360|acct|account)\b/i
/** What a card's own file calls the payment of its bill. */
const THANKS = /payment.*thank you|thank you.*payment|autopay payment|auto ?pay(ment)? ?(-|recorded|thank|received)|online payment|mobile payment|electronic payment|payment received|ach deposit internet transfer|^payment$|internet payment/i

/** Reads one row. `card`: it stands on a credit card's own list. */
export function usPayeeOf(text: string, amount: number, card = false): Payee {
  const out = amount < 0
  const make = (name: string, category: CategoryId): Payee => ({ key: `${name.toUpperCase()}${out ? '' : '+'}`, name, category })
  if (!out && card && THANKS.test(text)) return make('Card payment', 'moved')
  if (OWN.test(text)) return make('Transfer', 'moved')
  if (!out) {
    if (/payroll|salary|direct ?dep|\bdir ?dep\b|\bpaycheck\b|\bwages\b|\bpay ppd\b/i.test(text)) return make(usNameIn(text.replace(/payroll|salary|direct ?dep(osit)?|\bdir ?dep\b|paycheck|wages/gi, ' ')) || 'Paycheck', 'salary')
    if (/\binterest\b|\bint(erest)? (paid|payment|earned)|\bdividend/i.test(text)) return make(/dividend/i.test(text) ? 'Dividend' : 'Interest', 'interest')
  } else if (/\batm\b|cash withdrawal|cash advance/i.test(text)) return make('Cash withdrawal', 'cash')
  if (PERSON.test(text)) {
    const who = personIn(text) || text.match(PERSON)![0].replace(/^./, (c) => c.toUpperCase())
    if (out && /\brent\b|property (mgmt|management)|landlord|\bhoa\b/i.test(text)) return make(who, 'home')
    return make(who, out ? 'people' : 'income')
  }
  if (out && /^check( ?#? ?\d+| paid)?$|^check\b.*\d{3,}/i.test(text.trim())) return make(`Check${text.match(/\d{2,}/)?.[0] ? ` ${text.match(/\d{2,}/)![0]}` : ''}`, 'other')
  for (const [pattern, name, category] of KNOWN) {
    if (!pattern.test(text)) continue
    if (!out && category === 'card') continue
    return make(name || usNameIn(text) || categoryOf(category).name, category)
  }
  const name = usNameIn(text)
  return make(name || (out ? 'Unnamed payment' : 'Money in'), out ? 'other' : 'income')
}
