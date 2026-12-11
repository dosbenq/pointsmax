// The wallet object's materials: a plain module, so the server, the prepaint
// script and the client agree on the ids. Each is drawn in shelf.css over a
// wall baked by scripts/art/wallet-walls.mjs.

export type MaterialId = 'oak' | 'walnut' | 'marble'

export interface Material {
  id: MaterialId
  /** Short name for the switch. */
  name: string
  /** One line for screen readers and the switch's title. */
  description: string
}

export const MATERIALS: Material[] = [
  { id: 'oak', name: 'Oak', description: 'Pale oak ledges on a chalk wall' },
  { id: 'walnut', name: 'Walnut', description: 'Walnut ledges with a brass edge, on linen' },
  { id: 'marble', name: 'Marble', description: 'Brass rails on white marble' },
]

export const DEFAULT_MATERIAL: MaterialId = 'oak'

export function isMaterial(value: unknown): value is MaterialId {
  return typeof value === 'string' && MATERIALS.some((m) => m.id === value)
}

/**
 * Empty places on the shelf, for each number of columns it uses: the rest of
 * the last row (the first of them is "Add a card"), or a whole empty row when
 * the wallet is empty. Zero when the cards fill their rows exactly; the shelf
 * then offers "Add a card" under the last row instead of starting a new one.
 */
export function rowFill(cards: number): { 2: number; 3: number; 4: number } {
  const fill = (cols: number) => (cards === 0 ? cols : (cols - (cards % cols)) % cols)
  return { 2: fill(2), 3: fill(3), 4: fill(4) }
}
