'use client'

// What every moving chart on the money pages shares: colours read from the
// tokens, curves that never overshoot, the size of a box, one clock.

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { AssetId } from '@/lib/money/portfolio'

export type Rgb = [number, number, number]

export const clamp = (n: number, low: number, high: number): number => Math.min(high, Math.max(low, n))
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
export const css = (c: Rgb, alpha = 1): string => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])} / ${alpha})`
/** Quick to leave, slow to arrive. */
export const settle = (t: number): number => 1 - (1 - t) ** 4

export interface Paint {
  up: Rgb
  down: Rgb
  flat: Rgb
  ink: Rgb
  muted: Rgb
  rule: Rgb
  page: Rgb
  raised: Rgb
  kind: Record<AssetId, Rgb>
}

const KINDS: AssetId[] = ['shares', 'equity', 'mixed', 'gold', 'debt', 'other', 'cash']

/** The tokens, for a canvas, which cannot read them itself. */
export function readPaint(el: Element): Paint {
  const style = getComputedStyle(el)
  const get = (name: string): Rgb => {
    const v = style.getPropertyValue(name).trim().split(/\s+/).map(Number)
    return v.length === 3 && v.every(Number.isFinite) ? (v as Rgb) : [120, 120, 120]
  }
  return {
    up: get('--pm-up'), down: get('--pm-down'), flat: get('--pm-flat'), ink: get('--pm-fg'), muted: get('--pm-fg-muted'), rule: get('--pm-rule'), page: get('--pm-bg'), raised: get('--pm-raised'),
    kind: Object.fromEntries(KINDS.map((k) => [k, get(`--pm-k-${k}`)])) as Record<AssetId, Rgb>,
  }
}

/** The colour of a kind of holding, for a style attribute. */
export const kindColour = (id: AssetId): string => `rgb(var(--pm-k-${id}))`

/** A rise towards jade, a fall towards clay, nothing much stays the colour of the page. `full` is the move that gets the whole colour. */
export function moveRgb(p: Pick<Paint, 'up' | 'down' | 'flat'>, rate: number, full: number): Rgb {
  const t = clamp(Math.abs(rate) / full, 0, 1) ** 0.75
  return mixRgb(p.flat, rate < 0 ? p.down : p.up, t)
}

/** The slope at each point of a smooth line that goes through every point and never past one (Fritsch and Carlson). */
export function slopes(xs: ArrayLike<number>, ys: ArrayLike<number>): number[] {
  const n = xs.length
  if (n < 2) return [0]
  const d = Array.from({ length: n - 1 }, (_, i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1))
  const m = Array.from({ length: n }, (_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])))
  return m
}

/** That line as an SVG path. */
export function curve(xs: number[], ys: number[]): string {
  if (!xs.length) return ''
  const m = slopes(xs, ys)
  return xs.map((x, i) => {
    if (!i) return `M${x.toFixed(2)},${ys[0].toFixed(2)}`
    const h = (x - xs[i - 1]) / 3
    return `C${(xs[i - 1] + h).toFixed(2)},${(ys[i - 1] + m[i - 1] * h).toFixed(2)} ${(x - h).toFixed(2)},${(ys[i] - m[i] * h).toFixed(2)} ${x.toFixed(2)},${ys[i].toFixed(2)}`
  }).join('')
}

/** A click made with a mouse. A finger has nothing to hover with, so its first tap reads and its second opens. */
export const byMouse = (e: { nativeEvent: Event }): boolean => (e.nativeEvent as PointerEvent).pointerType === 'mouse'

export const calm = (): boolean => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** An element's own size, kept up to date. Zero until it is laid out. */
export function useSize<T extends HTMLElement>(): [RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize((s) => (Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5 ? s : { w: width, h: height }))
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, size]
}

/** True once the element has been on screen: a chart draws itself when it is first seen, not before. */
export function useSeen(ref: RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setSeen(true)
    }, { rootMargin: '0px 0px -12% 0px' })
    watch.observe(el)
    return () => watch.disconnect()
  }, [ref, seen])
  return seen
}

/** Runs `frame` with a number from 0 to 1 over `ms`. A new run replaces the one before; with reduced motion it lands at once. */
export function useClock(): (frame: (t: number) => void, ms?: number) => void {
  const id = useRef(0)
  useEffect(() => () => cancelAnimationFrame(id.current), [])
  return useCallback((frame, ms = 650) => {
    cancelAnimationFrame(id.current)
    if (calm()) return frame(1)
    let start = 0
    const tick = (now: number) => {
      start ||= now
      const t = Math.min(1, (now - start) / ms)
      frame(t)
      if (t < 1) id.current = requestAnimationFrame(tick)
    }
    id.current = requestAnimationFrame(tick)
  }, [])
}

/** Sizes a canvas for the screen's own pixels and hands back a context measured in CSS pixels. */
export function sharp(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  const ratio = Math.min(3, window.devicePixelRatio || 1)
  const [pw, ph] = [Math.round(w * ratio), Math.round(h * ratio)]
  if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph]
  const c = canvas.getContext('2d')
  c?.setTransform(ratio, 0, 0, ratio, 0, 0)
  return c
}
