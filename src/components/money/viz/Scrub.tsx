'use client'

import { useId } from 'react'
import { clamp } from './kit'

/**
 * Lets a chart be read one step at a time: the mouse by pointing, a finger by
 * dragging, a keyboard with the arrow keys. A real slider, laid over the picture.
 */
export function Scrub({ count, at, onAt, label, text, left = 0, right = 0 }: { /** How many steps there are to stand on. */ count: number; at: number; onAt(i: number | null): void; label: string; /** What the step being read says, in words. */ text: string; /** The picture's own margins, in pixels. */ left?: number; right?: number }) {
  const id = useId()
  return (
    <input
      id={id}
      type="range"
      className="mo-scrub"
      min={0}
      max={count - 1}
      step={1}
      value={at}
      aria-label={label}
      aria-valuetext={text}
      onChange={(e) => onAt(Number(e.target.value))}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        onAt(Math.round(clamp((e.clientX - box.left - left) / Math.max(1, box.width - left - right), 0, 1) * (count - 1)))
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') onAt(null)
      }}
    />
  )
}
