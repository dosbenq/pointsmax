// Plain constants (no 'use client'), so server components such as the
// prepaint scripts get the real values: importing them from a client module
// on the server yields a client reference, not the string.

export const STORAGE_KEY = 'pm.wallet'
export const WALLET_EVENT = 'pm-wallet-change'
