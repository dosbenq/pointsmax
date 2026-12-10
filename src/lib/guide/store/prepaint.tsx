import { STORAGE_KEY } from './wallet-count'

/**
 * A tiny inline script for <head>: before first paint it marks
 * <html data-wallet="own"> when the reader has a saved wallet, or "none".
 * Pages that server-render an example wallet use it to hide the example's
 * content (keeping its space: visibility, not display) for readers whose own
 * wallet will replace it on hydration, so they never see someone else's
 * cards flash. See .pm-example-only in src/styles/base.css.
 */
export function WalletPrepaint() {
  const code = `try{var w=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null');document.documentElement.dataset.wallet=w&&w.cards&&w.cards.length?'own':'none'}catch(e){document.documentElement.dataset.wallet='none'}`
  return <script dangerouslySetInnerHTML={{ __html: code }} />
}
