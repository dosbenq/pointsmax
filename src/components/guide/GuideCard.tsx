import Link from 'next/link'
import { formatDate } from '@/lib/guide/model'
import { guideImage } from '@/lib/guide/images'
import type { Guide } from '@/lib/guide/types'
import { cn } from './cn'
import { Photo } from './Photo'
import { Eyebrow } from './ui'

function Meta({ guide }: { guide: Guide }) {
  return (
    <p className="font-text text-[0.8125rem] text-g-ink-muted">
      {guide.picks.length} {guide.picks.length === 1 ? 'pick' : 'picks'}
      {guide.checkedOn ? (
        <>
          <span aria-hidden className="mx-2">·</span>
          Checked <time dateTime={guide.checkedOn}>{formatDate(guide.checkedOn)}</time>
        </>
      ) : null}
    </p>
  )
}

/** A guide teaser. `feature` is the large lead story; `row` is a compact list item. */
export function GuideCard({ guide, variant = 'grid', priority = false }: { guide: Guide; variant?: 'feature' | 'grid' | 'row'; priority?: boolean }) {
  const image = guideImage(guide.image)

  if (variant === 'feature') {
    return (
      <Link href={`/guides/${guide.slug}`} className="pm-teaser group grid gap-6 md:grid-cols-[1.25fr_1fr] md:gap-12 lg:gap-16">
        <Photo image={image} priority={priority} sizes="(min-width: 768px) 58vw, 100vw" className="aspect-[4/3] md:aspect-[5/4]" />
        <div className="flex flex-col justify-center">
          <Eyebrow className="text-g-accent">{guide.category}</Eyebrow>
          <h3 className="mt-4 font-display text-g-h1 font-normal text-g-ink [font-variation-settings:'opsz'_120] transition-colors duration-300 group-hover:text-g-accent-deep">
            <span className="pm-title-line">{guide.title}</span>
          </h3>
          <p className="mt-5 max-w-[34rem] font-text text-g-lead text-g-ink-soft">{guide.dek}</p>
          <div className="mt-6"><Meta guide={guide} /></div>
          <span className="mt-6 inline-flex min-h-11 items-center gap-2 font-text text-[0.9375rem] font-semibold text-g-ink underline decoration-g-rule-strong underline-offset-[6px] transition-colors duration-300 group-hover:text-g-accent group-hover:decoration-g-accent">
            Read the guide <span aria-hidden className="pm-nudge">→</span>
          </span>
        </div>
      </Link>
    )
  }

  if (variant === 'row') {
    return (
      <Link href={`/guides/${guide.slug}`} className="pm-teaser group grid grid-cols-[7.5rem_1fr] items-start gap-5 py-6 sm:grid-cols-[12rem_1fr] sm:gap-8">
        <Photo image={image} sizes="(min-width: 640px) 192px, 120px" className="aspect-[4/3]" />
        <div>
          <Eyebrow className="text-g-accent">{guide.category}</Eyebrow>
          <h3 className="mt-2 font-display text-g-h3 font-normal text-g-ink transition-colors duration-300 group-hover:text-g-accent-deep"><span className="pm-title-line">{guide.title}</span></h3>
          <p className="mt-2 hidden font-text text-g-small text-g-ink-soft sm:block">{guide.dek}</p>
          <div className="mt-3"><Meta guide={guide} /></div>
        </div>
      </Link>
    )
  }

  return (
    <Link href={`/guides/${guide.slug}`} className={cn('pm-teaser group flex flex-col')}>
      <Photo image={image} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="aspect-[3/2]" />
      <Eyebrow className="mt-5 text-g-accent">{guide.category}</Eyebrow>
      <h3 className="mt-3 font-display text-g-h3 font-normal text-g-ink transition-colors duration-300 group-hover:text-g-accent-deep"><span className="pm-title-line">{guide.title}</span></h3>
      <p className="mt-3 font-text text-g-small text-g-ink-soft">{guide.dek}</p>
      <div className="mt-4"><Meta guide={guide} /></div>
    </Link>
  )
}
