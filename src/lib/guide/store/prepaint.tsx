import { SHARE_PARAM } from './wallet-state'
import { MATERIAL_KEY, STORAGE_KEY } from './wallet-keys'

/**
 * The script body for <head>, run before first paint:
 * - A share link from before v5 (/?w=... or /?card=...) is forwarded to
 *   /wallet with its query intact (next.config.ts redirects it too; this
 *   covers hosts that serve the static page directly).
 * - <html data-wallet> is "shared" when /wallet opens a share link, "own"
 *   when the reader has a saved wallet with at least one card, or "none".
 *   Pages are prerendered for a new visitor; for "own" and "shared" readers
 *   they swap the parts that differ before paint (.pm-empty-only in
 *   src/styles/base.css, the home page's start panel), so nothing flashes.
 * - <html data-material> is the wallet object's saved material.
 */
export function walletPrepaintScript(): string {
  const w = JSON.stringify(SHARE_PARAM)
  return `try{var d=document.documentElement,l=location,q=new URLSearchParams(l.search),s=q.get(${w})||q.get('card'),v='none';if(l.pathname==='/'&&s){l.replace('/wallet'+l.search+l.hash)}if(l.pathname==='/wallet'&&s)v='shared';else{var x=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null');if(x&&x.cards&&x.cards.length)v='own'}d.dataset.wallet=v;var m=localStorage.getItem(${JSON.stringify(MATERIAL_KEY)});if(m&&/^[a-z-]{1,24}$/.test(m))d.dataset.material=m}catch(e){document.documentElement.dataset.wallet='none'}`
}

export function WalletPrepaint() {
  return <script dangerouslySetInnerHTML={{ __html: walletPrepaintScript() }} />
}
