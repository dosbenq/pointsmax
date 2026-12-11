import { HomeStart } from './HomeStart'

/**
 * The home page's top block: the headline, one sentence and the start panel.
 * Self-contained on purpose: the trip finder planned for the next round
 * replaces this component, and the sections under it stay as they are.
 * Words: lead with the trip; points are how you pay for it. Promise only
 * what is built (the wallet and the programme figures).
 */
export function HomeHero() {
  return (
    <div className="hm-hero">
      <div className="hm-hero__text">
        <h1 className="pm-display">See how far your card points can take you.</h1>
        <p className="pm-lead">The points on your Indian credit cards can pay for flights and hotel stays. PointsMax shows what they become in airline miles and hotel points, within each bank’s limits, so you know where to send them for your next trip.</p>
      </div>
      <HomeStart />
    </div>
  )
}
