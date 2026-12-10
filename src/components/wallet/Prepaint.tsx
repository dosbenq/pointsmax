// Server-rendered pieces that keep /wallet still on load for every reader.
//
// The page is static: it prerenders the example wallet. Before first paint a
// tiny script (placed before the wallet in the HTML) reads which wallet will
// replace it after hydration: a share link (?w=) or the reader's saved
// wallet. It marks <html data-wallet-view="shared|own|none"> and
// data-wallet-cards="<n>", so that:
//  - the wallet's frame takes the height that wallet will need (no shift);
//  - the example's cards and words stay hidden for those readers until their
//    own arrive (no flash of someone else's cards).

import { walletLayouts, WALLET_MAX_CARDS, WALLET_WIDE_MIN } from '@/components/guide/art/wallet/geometry'
import { SHARE_PARAM } from '@/lib/guide/store/wallet-state'
import { STORAGE_KEY } from '@/lib/guide/store/wallet-keys'

/** The frame is a little taller than the scene (a margin of desk around the wallet). */
export const FRAME_FACTOR = { wide: 0.78, narrow: 0.86 }

export function frameAspects(n: number): { wide: number; narrow: number } {
  const l = walletLayouts(Math.max(1, Math.min(WALLET_MAX_CARDS, n)))
  return { wide: +(l.wide.aspect * FRAME_FACTOR.wide).toFixed(4), narrow: +(l.narrow.aspect * FRAME_FACTOR.narrow).toFixed(4) }
}

export function frameCss(): string {
  const rules: string[] = []
  const wide: string[] = []
  for (let n = 0; n <= WALLET_MAX_CARDS; n++) {
    const a = frameAspects(n)
    rules.push(`.wl-frame[data-n='${n}'] .pma-wallet{--pma-frame:${a.narrow}}`)
    rules.push(`html[data-wallet-cards='${n}'] .wl-frame:not([data-hydrated]) .pma-wallet{--pma-frame:${a.narrow}}`)
    wide.push(`.wl-frame[data-n='${n}'] .pma-wallet{--pma-frame:${a.wide}}`)
    wide.push(`html[data-wallet-cards='${n}'] .wl-frame:not([data-hydrated]) .pma-wallet{--pma-frame:${a.wide}}`)
  }
  return `${rules.join('')}@container wlframe (min-width:${WALLET_WIDE_MIN}px){${wide.join('')}}`
}

export function walletViewScript(): string {
  return `try{var d=document.documentElement,q=new URLSearchParams(location.search).get(${JSON.stringify(SHARE_PARAM)}),n=null,v='none';if(q!==null){v='shared';n=((q.split('~')[1])||'').split('_').filter(Boolean).length}else{var w=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null');if(w&&((w.cards&&w.cards.length)||(w.goals&&w.goals.length))){v='own';n=(w.cards||[]).length}}d.dataset.walletView=v;if(n!==null)d.dataset.walletCards=String(Math.min(${WALLET_MAX_CARDS},n))}catch(e){}`
}

export function WalletPagePrepaint() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: walletViewScript() }} />
      <style dangerouslySetInnerHTML={{ __html: frameCss() }} />
    </>
  )
}
