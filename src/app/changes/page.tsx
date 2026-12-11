import { SiteShell } from '@/components/shell/SiteShell'
import { ChangesList } from '@/components/changes/ChangesList'
import { announcedChanges } from '@/components/changes/model'
import { formatNumber, numberWord } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { STORAGE_KEY } from '@/lib/guide/store/wallet-keys'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/changes/changes.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Announced changes to card transfer rates, limits and fees | PointsMax',
    description: 'Every change Indian banks have announced to transfer rates, limits and fees, soonest first, with what a balance becomes before and after each date.',
    path: '/changes',
  })
}

/**
 * Every announced change, soonest first: the date, the cards, the bank's
 * words and a before-and-after table. Built from the data's notices and
 * dated rates, so a new announcement needs no new code.
 */
export default function ChangesPage() {
  const events = announcedChanges(data)
  const cards = [...new Set(events.flatMap((e) => e.cards))]
  // Before paint: a reader whose saved wallet holds an affected card gets the list in their order after hydration; hide it until then so nothing jumps.
  const prepaint = `try{var w=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null'),h=${JSON.stringify(cards)};if(w&&w.cards&&w.cards.some(function(c){return h.indexOf(c.card)>-1}))document.documentElement.dataset.heldChange=''}catch(e){}`
  return (
    <SiteShell current="/changes">
      <div className="pm-page">
        <div className="pm-pagehead">
          <h1 className="pm-display">Changes</h1>
          <p className="pm-lead">
            {events.length
              ? <>{numberWord(events.length).replace(/^./, (c) => c.toUpperCase())} {events.length === 1 ? 'change' : 'changes'} that banks have announced to transfer rates, limits and fees, across {formatNumber(cards.length)} {cards.length === 1 ? 'card' : 'cards'}. Soonest first; cards in your wallet come first.</>
              : <>No bank we track has announced a change to its transfer rates, limits or fees.</>}
          </p>
        </div>
        <script dangerouslySetInnerHTML={{ __html: prepaint }} />
        {events.length ? <ChangesList events={events} /> : null}
      </div>
    </SiteShell>
  )
}
