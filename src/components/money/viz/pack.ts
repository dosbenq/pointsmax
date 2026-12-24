// Bubbles that gather with the ones they behave like, keep off everyone else,
// and settle again whenever their sizes change.

export interface Bubble {
  key: string
  group: string
  /** Its size now, and the size it is on its way to. */
  r: number
  to: number
  x: number
  y: number
  vx: number
  vy: number
}

export interface Yard {
  w: number
  h: number
  /** The corner kept clear for words. */
  clear: { w: number; h: number }
}

const [WITHIN, BETWEEN] = [3, 30]

/** Where they start: each group in its own place on a slow spiral, so that the first settling is short and always the same. */
export function scatter(list: { key: string; group: string; r: number }[], yard: Yard): Bubble[] {
  const groups = [...new Set(list.map((b) => b.group))]
  const [cx, cy] = middle(yard)
  return list.map((b, i) => {
    const g = groups.indexOf(b.group)
    const [turn, far] = [g * 2.4, Math.sqrt(g) * Math.min(yard.w, yard.h) * 0.3]
    return { key: b.key, group: b.group, r: b.r, to: b.r, x: cx + Math.cos(turn) * far * 1.5 + Math.cos(i * 2.4) * 12, y: cy + Math.sin(turn) * far * 0.7 + Math.sin(i * 2.4) * 12, vx: 0, vy: 0 }
  })
}

const middle = (yard: Yard): [number, number] => [(yard.clear.w + yard.w) / 2, yard.clear.w ? yard.h / 2 : (yard.clear.h + yard.h) / 2]

/** One small step. Returns how far the busiest bubble moved. */
export function step(list: Bubble[], yard: Yard, held: string | null): number {
  const [cx, cy] = middle(yard)
  const homes = new Map<string, { x: number; y: number; m: number }>()
  for (const b of list) {
    b.r += (b.to - b.r) * 0.14
    const m = b.r * b.r
    const h = homes.get(b.group) ?? { x: 0, y: 0, m: 0 }
    homes.set(b.group, { x: h.x + b.x * m, y: h.y + b.y * m, m: h.m + m })
  }
  const was = list.map((b) => [b.x, b.y])
  for (const b of list) {
    const h = homes.get(b.group)!
    b.vx = (b.vx + (h.x / h.m - b.x) * 0.012 + (cx - b.x) * 0.0016) * 0.86
    b.vy = (b.vy + (h.y / h.m - b.y) * 0.012 + (cy - b.y) * 0.005) * 0.86
    if (b.key === held) continue
    b.x += b.vx
    b.y += b.vy
  }
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]]
      const need = a.r + b.r + (a.group === b.group ? WITHIN : BETWEEN)
      const [dx, dy] = [b.x - a.x || 0.01, b.y - a.y || 0.01]
      const far = Math.hypot(dx, dy)
      if (far >= need) continue
      const push = (need - far) / far
      const [ma, mb] = [a.key === held ? 1e9 : a.r * a.r, b.key === held ? 1e9 : b.r * b.r]
      const part = mb / (ma + mb)
      a.x -= dx * push * part
      a.y -= dy * push * part
      b.x += dx * push * (1 - part)
      b.y += dy * push * (1 - part)
    }
    for (const b of list) {
      // Out of the words' corner by the nearer side, and never past the edge.
      const [over, under] = [yard.clear.w + b.r + 10 - b.x, yard.clear.h + b.r + 10 - b.y]
      if (over > 0 && under > 0) {
        if (over < under && yard.clear.w) b.x += over
        else b.y += under
      }
      b.x = Math.min(yard.w - b.r - 12, Math.max(b.r + 12, b.x))
      b.y = Math.min(yard.h - b.r - 12, Math.max(b.r + 28, b.y))
    }
  }
  return list.reduce((m, b, i) => Math.max(m, Math.hypot(b.x - was[i][0], b.y - was[i][1]), Math.abs(b.to - b.r)), 0)
}
