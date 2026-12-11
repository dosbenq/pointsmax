import { SiteShell } from '@/components/shell/SiteShell'
import { NEWS } from '@/components/news/data'
import { buildFeed, feedCards } from '@/components/news/model'
import { NewsFeed } from '@/components/news/NewsFeed'
import { todayISO } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { STORAGE_KEY } from '@/lib/guide/store/wallet-keys'
import { pageMetadata } from '@/lib/seo/meta'
import { JsonLd, newsArticle } from '@/lib/seo/structured-data'
import { siteOrigin } from '@/config/site'
import '@/components/news/news.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'News: what is new and what is changing for Indian card points | PointsMax',
    description: 'Announced changes to transfer rates, limits and fees on Indian credit cards, with what a balance becomes before and after, and other dated card news. Newest first.',
    path: '/news',
  })
}

/**
 * News: announced changes from the data and dated news from
 * research/evidence/news.json (without its sources). Built on the server;
 * the island orders it for the reader's wallet.
 */
export default function NewsPage() {
  const feed = buildFeed(data, NEWS)
  const cards = feedCards(feed)
  // Before paint: a reader whose saved wallet holds a card in the news gets the list in their order after hydration; hide it until then so nothing jumps.
  const prepaint = `try{var w=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||'null'),h=${JSON.stringify(cards)};if(w&&w.cards&&w.cards.some(function(c){return h.indexOf(c.card)>-1}))document.documentElement.dataset.heldNews=''}catch(e){}`
  return (
    <SiteShell current="/news">
      <div className="pm-page nw">
        <div className="pm-pagehead">
          <h1 className="pm-display">News</h1>
          <p className="pm-lead">What is new and what is changing for Indian card points: announced changes to transfer rates, limits and fees, and other dated news about the cards. Items about cards in your wallet come first.</p>
        </div>
        <script dangerouslySetInnerHTML={{ __html: prepaint }} />
        <JsonLd data={feed.map((f) => newsArticle(siteOrigin(), { title: f.headline, description: f.text || f.headline, path: `/news#${f.id}`, date: f.date }))} />
        <NewsFeed news={NEWS} builtOn={todayISO()} />
      </div>
    </SiteShell>
  )
}
