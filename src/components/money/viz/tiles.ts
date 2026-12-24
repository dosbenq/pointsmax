// A box cut into tiles, each as large as its number, and as near square as it can be (Bruls, Huizing and van Wijk).

export interface Tile<T> { item: T; x: number; y: number; w: number; h: number }

export function tiles<T>(items: T[], size: (t: T) => number, box: { x: number; y: number; w: number; h: number }): Tile<T>[] {
  const list = items.filter((t) => size(t) > 0).sort((a, b) => size(b) - size(a))
  const total = list.reduce((n, t) => n + size(t), 0)
  if (!total || box.w <= 0 || box.h <= 0) return []
  const unit = (box.w * box.h) / total
  const out: Tile<T>[] = []
  let { x, y, w, h } = box
  let row: T[] = []
  const worst = (r: T[], side: number): number => {
    const areas = r.map((t) => size(t) * unit)
    const sum = areas.reduce((n, a) => n + a, 0)
    return Math.max((side * side * areas[0]) / (sum * sum), (sum * sum) / (side * side * areas.at(-1)!))
  }
  const lay = () => {
    const side = Math.min(w, h)
    const sum = row.reduce((n, t) => n + size(t) * unit, 0)
    const thick = sum / side
    let at = 0
    for (const item of row) {
      const long = (size(item) * unit) / thick
      out.push(w >= h ? { item, x, y: y + at, w: thick, h: long } : { item, x: x + at, y, w: long, h: thick })
      at += long
    }
    if (w >= h) [x, w] = [x + thick, w - thick]
    else [y, h] = [y + thick, h - thick]
    row = []
  }
  for (const item of list) {
    const side = Math.min(w, h)
    if (row.length && worst([...row, item], side) > worst(row, side)) lay()
    row.push(item)
  }
  if (row.length) lay()
  return out
}
