import { preload } from 'react-dom'
import { SiteShell } from '@/components/shell/SiteShell'
import { MapApp } from '@/components/map/MapApp'
import { mapPrepaintScript } from '@/lib/guide/store/map-prepaint'
import { DEFAULT_HOME } from '@/lib/geo/places'
import { siteOrigin } from '@/config/site'
import { breadcrumbList, JsonLd } from '@/lib/seo/structured-data'
import { pageMetadata } from '@/lib/seo/meta'
import '@/components/map/map.css'

export const dynamic = 'force-static'

export function generateMetadata() {
  return pageMetadata({
    title: 'Your travel map: where you have been, where you want to go | PointsMax',
    description: 'A world map with your home city on it. Mark the places you have been and the places you want to go, see how far each is from home, and share your map by link.',
    path: '/map',
  })
}

/**
 * The travel map. Prerendered with the default home (Delhi) and no marks: the
 * list of places is real HTML for crawlers and screen readers; the drawn map
 * and the visitor's own marks arrive after hydration.
 */
export default function MapPage() {
  // The country shapes start downloading with the page, not after the renderer.
  preload('/geo/countries.json', { as: 'fetch', crossOrigin: 'anonymous' })
  return (
    <SiteShell current="/map">
      <JsonLd data={breadcrumbList(siteOrigin(), [{ name: 'Map', path: '/map' }])} />
      {/* Before paint: a shared link or saved marks, so the right head shows at once (map.css). */}
      <script dangerouslySetInnerHTML={{ __html: mapPrepaintScript(DEFAULT_HOME) }} />
      <div className="pm-page mp-page">
        <MapApp />
      </div>
    </SiteShell>
  )
}
