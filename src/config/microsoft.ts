/**
 * Microsoft sign-in for reading statement emails (/money). Read-only access to
 * a personal mailbox (Outlook.com, Hotmail, Live), asked for by the visitor,
 * used in their browser only: the token never reaches a server of ours because
 * there is none.
 *
 * NEXT_PUBLIC_MICROSOFT_CLIENT_ID is the "Application (client) ID" of an app
 * registered in the Microsoft Entra admin center for personal accounts, with
 * <origin>/money as a "Single-page application" redirect. It is public by
 * design. Without it the page does not offer Outlook. Setup: docs/MONEY.md.
 */
export const MICROSOFT_CLIENT_ID = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID?.trim() ?? ''

export const MICROSOFT_LOGIN_ORIGIN = 'https://login.microsoftonline.com'
/** "consumers": personal accounts only. Work mailboxes refuse apps whose publisher is not verified. */
export const MICROSOFT_AUTH_URL = `${MICROSOFT_LOGIN_ORIGIN}/consumers/oauth2/v2.0/authorize`
export const MICROSOFT_TOKEN_URL = `${MICROSOFT_LOGIN_ORIGIN}/consumers/oauth2/v2.0/token`
export const GRAPH_API_ORIGIN = 'https://graph.microsoft.com'
export const GRAPH_MESSAGES_URL = `${GRAPH_API_ORIGIN}/v1.0/me/messages`
export const OUTLOOK_SCOPE = `${GRAPH_API_ORIGIN}/Mail.Read`
/** Where a visitor takes the access back. */
export const MICROSOFT_PERMISSIONS_URL = 'https://account.microsoft.com/privacy/app-access'
