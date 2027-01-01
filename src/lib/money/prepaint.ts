import { REGIONS, type RegionId } from './region'

/**
 * The script body the money page runs before first paint. First, Google's
 * or Microsoft's answer to a sign-in arrives in the address after "#": it is taken out of the
 * address at once and handed to the page (mailboxes.ts), so nothing that loads
 * later (analytics, error reports, the browser's history) ever holds it. Then
 * it marks <html data-money="own"> when this browser holds statements, or when
 * a sign-in or the example is about to show, so the start screen never flashes.
 */
export function moneyPrepaintScript(region: RegionId = 'in'): string {
  return `try{var d=document.documentElement,l=location,h=l.hash,m='none';if(/[#&](access_token|code|error)=/.test(h)){window.__pmSignIn=h;history.replaceState(null,'',l.pathname+l.search);m='own'}if(/[?&]example=/.test(l.search))m='own';if(m==='none'){var s=JSON.parse(localStorage.getItem(${JSON.stringify(REGIONS[region].storageKey)})||'null');if(s&&((s.txns&&s.txns.length)||(s.holdings&&s.holdings.length)||(s.own&&s.own.length)||(s.trades&&s.trades.length)||(s.typed&&s.typed.length)||s.plan||(s.travel&&(s.travel.been.length||s.travel.trips.length))))m='own'}d.dataset.money=m}catch(e){document.documentElement.dataset.money='none'}`
}
