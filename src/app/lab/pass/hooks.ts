'use client'

import { useEffect, useState, type RefObject } from 'react'

/**
 * Paper grain and stamp-ink speckle, drawn once on a canvas and exposed as
 * CSS variables (--pmx-noise, --pmx-noise-mask) on the given element.
 * Generated in the browser so no image files or remote assets are needed.
 */
export function usePaperNoise(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const size = 180

    const grain = document.createElement('canvas')
    grain.width = size
    grain.height = size
    const g = grain.getContext('2d')
    if (!g) return
    const image = g.createImageData(size, size)
    for (let i = 0; i < image.data.length; i += 4) {
      const v = Math.random()
      image.data[i] = 92
      image.data[i + 1] = 70
      image.data[i + 2] = 40
      image.data[i + 3] = v > 0.5 ? Math.floor(v * 16) : 0
    }
    g.putImageData(image, 0, 0)
    // A few paper fibres.
    g.lineCap = 'round'
    for (let i = 0; i < 26; i += 1) {
      g.strokeStyle = `rgba(110, 84, 46, ${0.05 + Math.random() * 0.07})`
      g.lineWidth = 0.6 + Math.random() * 0.6
      const x = Math.random() * size
      const y = Math.random() * size
      const a = Math.random() * Math.PI
      const len = 6 + Math.random() * 18
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + 3, y + Math.sin(a) * len * 0.5 - 2, x + Math.cos(a) * len, y + Math.sin(a) * len)
      g.stroke()
    }

    const ink = document.createElement('canvas')
    ink.width = 120
    ink.height = 120
    const k = ink.getContext('2d')
    if (!k) return
    const speckle = k.createImageData(120, 120)
    for (let i = 0; i < speckle.data.length; i += 4) {
      const v = Math.random()
      speckle.data[i] = 0
      speckle.data[i + 1] = 0
      speckle.data[i + 2] = 0
      // Mostly solid ink with worn-out specks.
      speckle.data[i + 3] = v < 0.16 ? Math.floor(v * 900) : 235 + Math.floor(Math.random() * 20)
    }
    k.putImageData(speckle, 0, 0)

    el.style.setProperty('--pmx-noise', `url(${grain.toDataURL('image/png')})`)
    el.style.setProperty('--pmx-noise-mask', `url(${ink.toDataURL('image/png')})`)
  }, [ref])
}

/** Count from 0 up to `value` (ease-out), or show it straight away when motion is reduced. */
export function useCountUp(value: number, reduce: boolean, delayMs = 0): number {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (reduce) return
    let frame = 0
    let start = 0
    const duration = 950
    const tick = (time: number) => {
      if (!start) start = time
      const progress = Math.min(1, Math.max(0, (time - start - delayMs) / duration))
      const eased = 1 - Math.pow(1 - progress, 3)
      setShown(Math.round(value * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, reduce, delayMs])
  return reduce ? value : shown
}

/** The current time, refreshed every `intervalMs`; null until mounted (keeps render pure). */
export function useNow(intervalMs = 30_000): number | null {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, intervalMs)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [intervalMs])
  return now
}
