'use client'

import Image from 'next/image'
import { useEffect, useRef } from 'react'
import { cn } from './cn'
import type { GuideImage } from '@/lib/guide/images'
import './styles/interactions.css'

/**
 * A cropped photograph that fills its frame. The frame sets the aspect ratio.
 * Pictures still loading after hydration fade in when they arrive; anything
 * already loaded, marked priority, or seen without JavaScript shows at once.
 */
export function Photo({
  image,
  sizes,
  priority = false,
  className,
  imgClassName,
}: {
  image: GuideImage
  sizes: string
  priority?: boolean
  className?: string
  imgClassName?: string
}) {
  const frame = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const el = img.current
    const box = frame.current
    if (priority || !el || !box || el.complete) return
    box.dataset.state = 'loading'
    const done = () => {
      box.dataset.state = 'loaded'
    }
    el.addEventListener('load', done, { once: true })
    el.addEventListener('error', done, { once: true })
    return () => {
      el.removeEventListener('load', done)
      el.removeEventListener('error', done)
    }
  }, [priority])

  return (
    <div ref={frame} className={cn('pm-photo relative overflow-hidden bg-g-paper-deep', className)}>
      <Image
        ref={img}
        src={image.src}
        alt={image.alt}
        fill
        sizes={sizes}
        priority={priority}
        quality={78}
        className={cn('object-cover', imgClassName)}
        style={{ objectPosition: image.focus ?? '50% 50%' }}
      />
    </div>
  )
}
