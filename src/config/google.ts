/**
 * Google sign-in for reading statement emails (/money). Read-only access to
 * Gmail, asked for by the visitor, used in their browser only: the token never
 * reaches a server of ours because there is none.
 *
 * NEXT_PUBLIC_GOOGLE_CLIENT_ID is the OAuth client id of a "Web application"
 * client (Google Cloud console → APIs & Services → Credentials). It is public
 * by design. Without it the page offers PDF upload only. Setup: docs/MONEY.md.
 */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? ''

export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
export const GMAIL_API_ORIGIN = 'https://gmail.googleapis.com'
export const GMAIL_MESSAGES_URL = `${GMAIL_API_ORIGIN}/gmail/v1/users/me/messages`
export const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly'
/** Where a visitor takes the access back. */
export const GOOGLE_PERMISSIONS_URL = 'https://myaccount.google.com/permissions'

/** The rules for apps that read a Google account; the privacy page says we follow them. */
export const GOOGLE_USER_DATA_POLICY_URL = 'https://developers.google.com/terms/api-services-user-data-policy'

/** News of one month about one company. A visitor follows the link by choice; nothing else about them is in it. */
export const GOOGLE_NEWS_SEARCH_URL = 'https://news.google.com/search'
