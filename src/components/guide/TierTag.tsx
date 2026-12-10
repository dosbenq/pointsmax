import { TIER_TAG, type RateTier } from '@/lib/guide/model'
import { Tag } from './ui'

/** The small tier tag after a "best rate" line, so "confirmed" is never read into a partly confirmed or reported rate. */
export function TierTag({ tier, className }: { tier: RateTier; className?: string }) {
  const t = TIER_TAG[tier]
  return <Tag tone={t.tone} className={className ?? 'ml-1.5 px-2 py-0.5 align-[0.1em] text-[0.5625rem]'}>{t.text}</Tag>
}
