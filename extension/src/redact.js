// Removes personal data from a captured response before it is stored.
// Keys that name a person, a contact, a credential or a membership number are
// replaced, as are emails and tokens found in any string. Flight data
// (airports, dates, fares, seats, cabins) is kept: that is what we need.

const PERSONAL_KEY = /^(e-?mail(id|address)?|phone(number)?|mobile(number|no)?|contact(number)?|first_?name|last_?name|middle_?name|full_?name|given_?name|family_?name|sur_?name|salutation|gender|dob|date_?of_?birth|birth_?date|password|pass_?code|otp|pin|token|access_?token|refresh_?token|id_?token|auth(orization)?|bearer|session(id)?|cookie|set-cookie|passport\w*|address\w*|street|postal_?code|zip(code)?|membership(id|number|no)?|member_?(id|number|no)|ffp_?(id|number|no)|ff_?number|frequent_?flyer\w*|loyalty_?(id|number|no)|customer_?(id|number)|profile_?id|user_?(id|name)|username|pan(number)?|aadhaar\w*|card_?number|cvv)$/i

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const JWT = /\beyJ[\w-]+\.[\w-]+\.[\w-]+\b/g
const LONG_SECRET = /\b[A-Za-z0-9_-]{40,}\b/g

// Same input, same placeholder: long IDs that link parts of a response
// (offer and fare keys) still match each other after redaction.
function fingerprint(value) {
  let hash = 0x811c9dc5
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export function redactString(value) {
  return value
    .replace(EMAIL, '[email]')
    .replace(JWT, (token) => `[token:${fingerprint(token)}]`)
    .replace(LONG_SECRET, (secret) => `[id:${fingerprint(secret)}]`)
}

export function redactValue(value, depth = 0) {
  if (depth > 60) return '[too deep]'
  if (typeof value === 'string') return redactString(value)
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1))
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, inner] of Object.entries(value)) {
      out[key] = PERSONAL_KEY.test(key) && inner !== null && typeof inner !== 'object' ? '[redacted]' : redactValue(inner, depth + 1)
    }
    return out
  }
  return value
}

/** Redact a raw JSON text; non-JSON text only gets the string rules. */
export function redactJsonText(text) {
  try {
    return redactValue(JSON.parse(text))
  } catch {
    return redactString(text)
  }
}

/** Strip the query string's personal parameters and any token-like values from a URL. */
export function redactUrl(url) {
  try {
    const parsed = new URL(url, 'https://www.airindia.com')
    for (const key of [...parsed.searchParams.keys()]) {
      if (PERSONAL_KEY.test(key)) parsed.searchParams.set(key, '[redacted]')
    }
    return redactString(parsed.toString())
  } catch {
    return redactString(String(url))
  }
}

export function redactEntry(entry) {
  return {
    at: entry.at,
    page: entry.page,
    method: entry.method,
    url: redactUrl(entry.url),
    status: entry.status,
    request: entry.request_body ? redactJsonText(entry.request_body) : null,
    response: redactJsonText(entry.body),
    truncated: Boolean(entry.truncated),
  }
}
