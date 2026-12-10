import Image from 'next/image'
import { cn } from './cn'
import type { GuideImage } from '@/lib/guide/images'

/** A cropped photograph that fills its frame. The frame sets the aspect ratio. */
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
  return (
    <div className={cn('relative overflow-hidden bg-g-paper-deep', className)}>
      <Image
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
