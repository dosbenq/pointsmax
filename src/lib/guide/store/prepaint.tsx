import { SHARE_PARAM } from './wallet-state'
import { STORAGE_KEY } from './wallet-keys'

/**
 * The script body for <head>: before first paint it marks <html data-wallet>
 * as "shared" when the home page opens a share link (?w=), "own" when the
 * reader has a saved wallet with at least one card, or "none". The home page
 * is prerendered empty; for "own" and "shared" readers it hides the empty
 * state's picker before paint (see .pm-empty-only in src/styles/base.css), so
 * nobody sees it flash before their own cards arrive.
 */
export function walletPrepaintScript(): string {
  return `try{var d=document.documentElement,v='none';if(location.pathname==='/'&&new URLSearchParams(location.search).get(${JSON.stringify(SHARE_PARAM)}))v='shared';else{var w=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null');if(w&&w.cards&&w.cards.length)v='own'}d.dataset.wallet=v}catch(e){document.documentElement.dataset.wallet='none'}`
}

export function WalletPrepaint() {
  return <script dangerouslySetInnerHTML={{ __html: walletPrepaintScript() }} />
}
