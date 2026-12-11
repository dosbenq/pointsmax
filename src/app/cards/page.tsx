import Link from 'next/link'
import { SiteShell } from '@/components/shell/SiteShell'
import { CardsIndex, type IndexCard } from '@/components/cards/CardsIndex'
import { indexFacts, sortPrepaint } from '@/components/cards/CardReviewIndex'
import { bankShortName } from '@/lib/guide/calc'
import { formatNumber } from '@/lib/guide/calc/format'
import { data } from '@/lib/guide/client-data'
import { reachedProgrammes } from '@/lib/seo/og-content'
import { pageMetadata } from '@/lib/seo/meta'
import { siteOrigin } from '@/config/site'
import { itemList, JsonLd, lists } from '@/lib/seo/structured-data'
import '@/components/cards/cards.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Cards | PointsMax',
    description: 'Every Indian credit card we track whose points can move to airline and hotel programmes: its points currency, how many programmes it reaches, and where they are.',
    path: '/cards',
  })
}

/** Before paint: a ?bank= link shows only that bank's cards, so the grid never jumps when the filter applies after hydration. */
function bankFilterPrepaint(banks: string[]): { script: string; css: string } {
  return {
    script: `try{var b=new URLSearchParams(location.search).get('bank');if(${JSON.stringify(banks)}.indexOf(b)>-1)document.documentElement.dataset.bank=b}catch(e){}`,
    css: banks.map((b) => `html[data-bank="${b}"] .ci-grid:not([data-hydrated])>li:not([data-bank="${b}"]){display:none}`).join(''),
  }
}

export default function CardsIndexPage() {
  const cards: IndexCard[] = data.cards.map((card) => ({ card, bankName: data.bank(card.bank)?.name ?? card.bank, reach: reachedProgrammes(data, card.slug).length, facts: indexFacts(card.slug) }))
  const sortPre = sortPrepaint(cards)
  const banks = data.banks.map((b) => ({ slug: b.slug, name: bankShortName(b.name) }))
  const pre = bankFilterPrepaint(banks.map((b) => b.slug))
  return (
    <SiteShell current="/cards">
      <JsonLd data={itemList(siteOrigin(), 'Cards', lists.cards(data))} />
      <script dangerouslySetInnerHTML={{ __html: pre.script }} />
      <style dangerouslySetInnerHTML={{ __html: pre.css }} />
      <script dangerouslySetInnerHTML={{ __html: sortPre.script }} />
      <style dangerouslySetInnerHTML={{ __html: sortPre.css }} />
      <div className="pm-page">
        <div className="pm-pagehead">
          <h1 className="pm-display">Cards</h1>
          <p className="pm-lead">
            {formatNumber(data.cards.length)} Indian cards from {formatNumber(data.banks.length)} banks. Open one to see where its points go, or add the ones you hold to your wallet. <Link href="/banks" className="pm-link">How each bank’s transfers work</Link>.
          </p>
        </div>
        <CardsIndex cards={cards} banks={banks} />
      </div>
    </SiteShell>
  )
}
