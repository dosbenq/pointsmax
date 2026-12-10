import type { ReactNode } from 'react'
import type { GuideImage } from '@/lib/guide/images'
import { Photo } from './Photo'
import { Eyebrow, Wrap } from './ui'

/** The opening of an index page: eyebrow, headline, one line of intro, and an optional wide photo. */
export function PageIntro({ eyebrow, title, intro, image }: { eyebrow: string; title: string; intro: ReactNode; image?: GuideImage }) {
  return (
    <>
      <Wrap className="pt-12 md:pt-20">
        <div className="grid gap-6 md:grid-cols-[1.2fr_1fr] md:items-end md:gap-16">
          <div>
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1 className="mt-5 font-display text-g-h1 font-light text-g-ink [font-variation-settings:'opsz'_144]">{title}</h1>
          </div>
          <p className="font-text text-g-lead text-g-ink-soft md:pb-2">{intro}</p>
        </div>
      </Wrap>
      {image ? (
        <Wrap className="mt-10 md:mt-14">
          <Photo image={image} priority sizes="(min-width: 1280px) 1200px, 100vw" className="aspect-[16/9] md:aspect-[3/1]" />
        </Wrap>
      ) : null}
    </>
  )
}
