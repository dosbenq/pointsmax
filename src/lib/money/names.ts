// Statements print long names in capitals ("RELIANCE INDUSTRIES LIMITED EQUITY
// SHARES", "ABC MUTUAL FUND - ABC FLEXI CAP FUND - DIRECT PLAN GROWTH"). A chart
// has room for the part a person would say out loud.

/** Everything from here on is the class of share, the plan or the option, not the name. */
const TAIL = /\s*[-–(#]?\s*\b(equity shares?|new equity|eq\.? ?sh|fully paid|face value|after (sub.?division|split)|(direct|regular|dir|reg)( plan)?( growth)?|growth( (plan|option))?|idcw|dividend|payout|reinvestment|erstwhile|formerly)\b.*$/i
const FILLER = /\b(limited|ltd|fund|scheme|option|plan|the)\b\.?/gi
const LOWER = new Set(['and', 'of', 'the', 'for', 'in'])
/** Short all-capital words that are words, not initials. */
const WORDS = new Set(['OIL', 'GAS', 'AIR', 'TEA', 'NEW', 'ONE', 'BAY', 'CAP', 'MID', 'TOP', 'TAX', 'CAR', 'SUN', 'SEA', 'SKY', 'ART', 'BIG', 'KEY', 'MAX', 'FOX', 'RED'])
const INITIALS = new Set(['ONGC', 'IRFC', 'IRCTC', 'ICICI', 'IDFC', 'IDBI', 'NALCO', 'SAIL', 'GAIL', 'BHEL', 'HUDCO', 'SIDBI', 'NABARD', 'REIT', 'BSE', 'IT', 'UTI', 'DSP', 'ELSS', 'PSU', 'ETF', 'FMCG'])

const word = (w: string, i: number): string => {
  if (w !== w.toUpperCase() || !/[A-Z]/.test(w)) return w
  if (LOWER.has(w.toLowerCase()) && i) return w.toLowerCase()
  const bare = w.replace(/[^A-Z]/g, '')
  if (INITIALS.has(bare) || (!WORDS.has(bare) && (bare.length <= 3 || !/[AEIOUY]/.test(bare)))) return w
  return w[0] + w.slice(1).toLowerCase()
}

/** "HDFC BANK LIMITED - EQUITY SHARES" → "HDFC Bank". Never empty: a name it cannot shorten comes back as it was. */
export function shortName(full: string, most = 26): string {
  // "House Mutual Fund - Scheme": the scheme already starts with the house's name.
  const scheme = full.replace(/^.*?\bmutual fund\b\s*[-–:]?\s*(?=\S)/i, '')
  let name = scheme.replace(/^Example\s+(?=\S)/, '').replace(TAIL, '').replace(FILLER, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–:,.]+|[\s\-–:,.(]+$/g, '')
  if (name.length < 2) name = full.trim()
  name = name.split(' ').map(word).join(' ')
  if (name.length <= most) return name
  const cut = name.slice(0, most + 1).replace(/\s+\S*$/, '')
  return cut.length >= 6 ? cut : name.slice(0, most)
}
