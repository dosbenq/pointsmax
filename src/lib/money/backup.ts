// A copy of the money page in one file, locked with a password the visitor
// chooses, so clearing a browser does not lose years of statements. Locked and
// opened in the browser; the password is never kept.

import { sanitizeMoney, type MoneyState } from './money-state'
import type { RegionId } from './region'

const ROUNDS = 600_000
const FORMAT = 'pointsmax-money'

const toText = (b: Uint8Array): string => {
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
const toBytes = (t: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))

async function keyFrom(password: string, salt: Uint8Array<ArrayBuffer>, rounds: number, use: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, [use])
}

export async function lockBackup(state: MoneyState, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await keyFrom(password, salt, ROUNDS, 'encrypt')
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(state)))
  return JSON.stringify({ format: FORMAT, v: 1, rounds: ROUNDS, salt: toText(salt), iv: toText(iv), data: toText(new Uint8Array(data)) })
}

export type Opened = { ok: true; state: MoneyState } | { ok: false; why: 'password' | 'file' | 'elsewhere' }

export async function openBackup(text: string, password: string, region: RegionId = 'in'): Promise<Opened> {
  let file: { format?: string; rounds?: number; salt?: string; iv?: string; data?: string }
  try {
    file = JSON.parse(text)
    if (file?.format !== FORMAT || !file.salt || !file.iv || !file.data || !(Number(file.rounds) > 0 && Number(file.rounds) <= 5_000_000)) return { ok: false, why: 'file' }
  } catch {
    return { ok: false, why: 'file' }
  }
  try {
    const key = await keyFrom(password, toBytes(file.salt), file.rounds!, 'decrypt')
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(file.iv) }, key, toBytes(file.data))
    const state = sanitizeMoney(JSON.parse(new TextDecoder().decode(plain)))
    // Rupees opened as dollars would be wrong in every figure.
    return state.region === region ? { ok: true, state } : { ok: false, why: 'elsewhere' }
  } catch {
    return { ok: false, why: 'password' }
  }
}
